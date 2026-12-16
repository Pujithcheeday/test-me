from __future__ import annotations

import shutil
import subprocess
import tempfile
from pathlib import Path

import librosa
import numpy as np
import soundfile as sf

from app.schemas import (
    AcousticMetrics,
    LoudnessPoint,
    PaceWindow,
    PauseEvent,
    PitchSummary,
    SectionAcousticSummary,
    TranscriptSegment,
)

TARGET_SR = 16000


def find_ffmpeg_executable() -> str | None:
    system_ffmpeg = shutil.which("ffmpeg")
    if system_ffmpeg:
        return system_ffmpeg
    try:
        import imageio_ffmpeg

        exe = imageio_ffmpeg.get_ffmpeg_exe()
        if exe and Path(exe).exists():
            return exe
    except Exception:
        return None
    return None


def decode_audio_to_mono_pcm(
    input_path: Path,
    max_seconds: int = 600,
) -> tuple[np.ndarray, int]:
    """Decode uploaded media to mono 16kHz float32 PCM without altering relative level."""
    if not input_path.exists() or input_path.stat().st_size == 0:
        raise ValueError("Uploaded audio file is empty.")

    ffmpeg_exe = find_ffmpeg_executable()
    if not ffmpeg_exe:
        # Try direct WAV/FLAC/OGG read via soundfile as fallback
        data, sr = sf.read(str(input_path), dtype="float32", always_2d=True)
        mono = np.mean(data, axis=1)
        if sr != TARGET_SR:
            mono = librosa.resample(mono, orig_sr=sr, target_sr=TARGET_SR)
            sr = TARGET_SR
        duration_sec = len(mono) / sr
        if duration_sec <= 0.1:
            raise ValueError("Decoded audio is too short.")
        if duration_sec > max_seconds:
            raise ValueError(f"Audio exceeds {max_seconds}s maximum duration limit.")
        return mono.astype(np.float32), sr

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp_wav:
        wav_path = Path(tmp_wav.name)

    try:
        cmd = [
            ffmpeg_exe,
            "-y",
            "-v",
            "error",
            "-i",
            str(input_path),
            "-vn",
            "-ac",
            "1",
            "-ar",
            str(TARGET_SR),
            "-t",
            str(max_seconds + 1),
            "-f",
            "wav",
            "-acodec",
            "pcm_s16le",
            str(wav_path),
        ]
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
        if proc.returncode != 0 or not wav_path.exists() or wav_path.stat().st_size <= 44:
            raise ValueError("Could not decode audio format. Recording may be corrupted.")

        data, sr = sf.read(str(wav_path), dtype="float32", always_2d=False)
        if data.ndim > 1:
            data = np.mean(data, axis=1)
        duration_sec = len(data) / sr
        if duration_sec <= 0.1:
            raise ValueError("Decoded audio is too short.")
        if duration_sec > max_seconds:
            raise ValueError(f"Audio exceeds {max_seconds}s maximum duration limit.")
        return data.astype(np.float32), int(sr)
    finally:
        wav_path.unlink(missing_ok=True)


def analyze_acoustics(
    samples: np.ndarray,
    sample_rate: int,
    segments: list[TranscriptSegment],
) -> AcousticMetrics:
    """Compute acoustic metrics (relative dBFS, pauses, voiced pitch percentiles, WPM, thirds)."""
    total_samples = len(samples)
    duration_ms = int(round((total_samples / sample_rate) * 1000))
    if total_samples == 0 or duration_ms <= 0:
        raise ValueError("Audio buffer is empty.")

    # Clipping & overall level checks
    clipping_ratio = float(np.mean(np.abs(samples) >= 0.99))
    clipping_detected = clipping_ratio > 0.001
    overall_rms = float(np.sqrt(np.mean(np.square(samples))))
    silence_warning = overall_rms < 0.005

    confounder_notes: list[str] = []
    if clipping_detected:
        confounder_notes.append(
            "Peak clipping detected; loud sections may be compressed by microphone hardware."
        )
    if silence_warning:
        confounder_notes.append(
            "Input signal is very quiet; background noise floor may affect pause detection."
        )
    confounder_notes.append(
        "Loudness is reported in relative dBFS (browser auto-gain or mic distance can shift levels)."
    )

    # Frame-level energy (100ms frames, 100ms hop for clear pause & loudness tracks)
    frame_len = max(1, int(0.1 * sample_rate))
    n_frames = max(1, total_samples // frame_len)
    trimmed = samples[: n_frames * frame_len].reshape(n_frames, frame_len)
    frame_rms = np.sqrt(np.mean(np.square(trimmed), axis=1))
    frame_dbfs = 20.0 * np.log10(np.maximum(frame_rms, 1e-6))

    # Calibrated energy threshold for speech vs silence
    p15_db = float(np.percentile(frame_dbfs, 15))
    p85_db = float(np.percentile(frame_dbfs, 85))
    speech_threshold_db = max(-52.0, min(-24.0, p15_db + 0.35 * max(0.0, p85_db - p15_db)))
    voiced_mask = frame_dbfs >= speech_threshold_db

    voiced_frames = int(np.sum(voiced_mask))
    voiced_duration_ms = voiced_frames * 100

    # Loudness track (sampled up to ~120 points for UI chart)
    step = max(1, n_frames // 120)
    loudness_track = [
        LoudnessPoint(
            time_ms=int(idx * 100 + 50),
            relative_dbfs=round(float(frame_dbfs[idx]), 2),
        )
        for idx in range(0, n_frames, step)
    ]

    # Internal pauses (exclude leading & trailing silence)
    pauses: list[PauseEvent] = []
    voiced_indices = np.where(voiced_mask)[0]
    if len(voiced_indices) >= 2:
        first_voiced = int(voiced_indices[0])
        last_voiced = int(voiced_indices[-1])
        run_start: int | None = None
        for idx in range(first_voiced, last_voiced + 1):
            if not voiced_mask[idx]:
                if run_start is None:
                    run_start = idx
            else:
                if run_start is not None:
                    gap_ms = (idx - run_start) * 100
                    if gap_ms >= 450:
                        pauses.append(
                            PauseEvent(
                                id=f"pause-{len(pauses) + 1}",
                                start_ms=run_start * 100,
                                end_ms=idx * 100,
                                duration_ms=gap_ms,
                                classification=(
                                    "extended_pause"
                                    if gap_ms >= 1500
                                    else "rhetorical_candidate"
                                ),
                            )
                        )
                    run_start = None

    # Pitch (Hz) on voiced frames only
    pitch_summary = compute_voiced_pitch(samples, sample_rate, voiced_mask, frame_len)

    # Word count & WPM calculations
    words = [w for seg in segments for w in seg.words] if segments else []
    word_count = (
        len(words)
        if words
        else sum(len(seg.text.split()) for seg in segments)
    )

    speaking_wpm: float | None = None
    articulation_wpm: float | None = None
    wpm_unstable_reason: str | None = None

    if duration_ms < 8000 or word_count < 5:
        wpm_unstable_reason = (
            "Sample too short for stable WPM (needs at least 8s and 5 words)."
        )
    else:
        speaking_wpm = round(word_count / (duration_ms / 60000.0), 1)
        if voiced_duration_ms >= 4000:
            articulation_wpm = round(word_count / (voiced_duration_ms / 60000.0), 1)

    # Rolling pace track (10s window, 5s step)
    pace_track: list[PaceWindow] = []
    if words and duration_ms >= 10000:
        win_ms = 10000
        hop_ms = 5000
        for start in range(0, max(1, duration_ms - win_ms + 1), hop_ms):
            end = min(duration_ms, start + win_ms)
            count = sum(1 for w in words if w.start_ms >= start and w.start_ms < end)
            wpm = round(count / ((end - start) / 60000.0), 1)
            pace_track.append(PaceWindow(start_ms=start, end_ms=end, wpm=wpm))

    # Opening / Middle / Closing thirds (explicitly marked as estimates)
    sections = compute_section_thirds(
        duration_ms=duration_ms,
        frame_dbfs=frame_dbfs,
        voiced_mask=voiced_mask,
        pauses=pauses,
        segments=segments,
    )

    return AcousticMetrics(
        duration_ms=duration_ms,
        voiced_duration_ms=voiced_duration_ms,
        word_count=word_count,
        speaking_wpm=speaking_wpm,
        articulation_wpm=articulation_wpm,
        wpm_method="total_words_over_elapsed_speaking_minutes",
        wpm_unstable_reason=wpm_unstable_reason,
        clipping_detected=clipping_detected,
        clipping_ratio=round(clipping_ratio, 5),
        silence_warning=silence_warning,
        confounder_notes=confounder_notes,
        pitch=pitch_summary,
        loudness_track=loudness_track,
        pace_track=pace_track,
        pauses=pauses,
        sections=sections,
    )


def compute_voiced_pitch(
    samples: np.ndarray,
    sample_rate: int,
    voiced_mask: np.ndarray,
    frame_len: int,
) -> PitchSummary:
    """Compute pitch (Hz) percentiles strictly on voiced frames."""
    voiced_ratio = float(np.mean(voiced_mask)) if len(voiced_mask) > 0 else 0.0
    if voiced_ratio < 0.05 or len(samples) < int(0.15 * sample_rate):
        return PitchSummary(voiced_frame_ratio=round(voiced_ratio, 3))

    try:
        hop = max(256, frame_len // 2)
        f0 = librosa.yin(
            samples,
            fmin=65.0,
            fmax=380.0,
            sr=sample_rate,
            frame_length=2048,
            hop_length=hop,
        )
        # Align each YIN frame to 100ms voiced mask
        times_sec = librosa.frames_to_time(np.arange(len(f0)), sr=sample_rate, hop_length=hop)
        mask_idx = np.clip((times_sec / 0.1).astype(int), 0, len(voiced_mask) - 1)
        valid = voiced_mask[mask_idx] & np.isfinite(f0) & (f0 >= 68.0) & (f0 <= 365.0)
        voiced_f0 = f0[valid]
        if len(voiced_f0) < 5:
            return PitchSummary(voiced_frame_ratio=round(voiced_ratio, 3))

        p10 = float(np.percentile(voiced_f0, 10))
        med = float(np.percentile(voiced_f0, 50))
        p90 = float(np.percentile(voiced_f0, 90))
        return PitchSummary(
            voiced_frame_ratio=round(voiced_ratio, 3),
            p10_hz=round(p10, 1),
            median_hz=round(med, 1),
            p90_hz=round(p90, 1),
            range_hz=round(max(0.0, p90 - p10), 1),
            method="yin_voiced_frames",
        )
    except Exception:
        return PitchSummary(voiced_frame_ratio=round(voiced_ratio, 3))


def compute_section_thirds(
    duration_ms: int,
    frame_dbfs: np.ndarray,
    voiced_mask: np.ndarray,
    pauses: list[PauseEvent],
    segments: list[TranscriptSegment],
) -> list[SectionAcousticSummary]:
    """Compare opening, middle, and closing estimated thirds."""
    labels: list[str] = ["opening", "middle", "closing"]
    third = duration_ms // 3
    bounds = [
        (0, third),
        (third, third * 2),
        (third * 2, duration_ms),
    ]
    words = [w for seg in segments for w in seg.words]
    summaries: list[SectionAcousticSummary] = []

    for label, (start_ms, end_ms) in zip(labels, bounds, strict=True):
        f_start = min(len(frame_dbfs), start_ms // 100)
        f_end = min(len(frame_dbfs), max(f_start + 1, end_ms // 100))
        sec_mask = voiced_mask[f_start:f_end]
        sec_db = frame_dbfs[f_start:f_end]
        voiced_db = sec_db[sec_mask] if len(sec_mask) == len(sec_db) else np.array([])
        median_db = round(float(np.median(voiced_db)), 2) if len(voiced_db) > 0 else None

        span_ms = max(1, end_ms - start_ms)
        sec_words = [w for w in words if w.start_ms >= start_ms and w.start_ms < end_ms]
        sec_wpm = (
            round(len(sec_words) / (span_ms / 60000.0), 1)
            if span_ms >= 4000 and len(sec_words) >= 2
            else None
        )
        sec_pauses = sum(
            1 for p in pauses if p.start_ms >= start_ms and p.start_ms < end_ms
        )

        summaries.append(
            SectionAcousticSummary(
                label=label,  # type: ignore[arg-type]
                is_estimated_third=True,
                start_ms=start_ms,
                end_ms=end_ms,
                voiced_median_dbfs=median_db,
                wpm=sec_wpm,
                pause_count=sec_pauses,
            )
        )
    return summaries
