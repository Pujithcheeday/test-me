from __future__ import annotations

import math
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

from app.audio import analyze_acoustics, decode_audio_to_mono_pcm
from app.disfluency import detect_disfluency_candidates
from app.schemas import TranscriptSegment, WordTimestamp


def _build_synthetic_speech_wav(path: Path, sr: int = 16000) -> None:
    """
    Create a 12s mono WAV:
    - 0.0-0.5s: leading silence
    - 0.5-3.8s: strong opening (amp=0.45, f0=175Hz)
    - 3.8-5.0s: internal pause (1.2s silence)
    - 5.0-8.5s: quieter middle (amp=0.14, f0=125Hz)
    - 8.5-11.4s: strong closing (amp=0.42, f0=180Hz)
    - 11.4-12.0s: trailing silence
    """
    total = 12 * sr
    t = np.arange(total) / sr
    signal = np.zeros(total, dtype=np.float32)

    def tone(mask: np.ndarray, amp: float, f0: float) -> None:
        tt = t[mask]
        signal[mask] = amp * (
            0.7 * np.sin(2 * math.pi * f0 * tt)
            + 0.2 * np.sin(2 * math.pi * 2 * f0 * tt)
        )

    tone((t >= 0.5) & (t < 3.8), 0.45, 175.0)
    tone((t >= 5.0) & (t < 8.5), 0.14, 125.0)
    tone((t >= 8.5) & (t < 11.4), 0.42, 180.0)

    sf.write(str(path), signal, sr, subtype="PCM_16")


def test_synthetic_acoustics_pauses_pitch_and_volume_drop():
    with tempfile.TemporaryDirectory() as tmp:
        wav_path = Path(tmp) / "synthetic.wav"
        _build_synthetic_speech_wav(wav_path)

        samples, sr = decode_audio_to_mono_pcm(wav_path, max_seconds=60)
        assert sr == 16000
        assert 11.9 <= len(samples) / sr <= 12.1

        segments = [
            TranscriptSegment(
                id="seg-1",
                start_ms=500,
                end_ms=3800,
                text="Welcome everyone to our robotics lab showcase today.",
                words=[
                    WordTimestamp(id="w1", word="Welcome", start_ms=500, end_ms=900, probability=0.98),
                    WordTimestamp(id="w2", word="everyone", start_ms=950, end_ms=1400, probability=0.97),
                    WordTimestamp(id="w3", word="to", start_ms=1450, end_ms=1650, probability=0.99),
                    WordTimestamp(id="w4", word="our", start_ms=1700, end_ms=1900, probability=0.98),
                    WordTimestamp(id="w5", word="robotics", start_ms=1950, end_ms=2500, probability=0.96),
                    WordTimestamp(id="w6", word="lab", start_ms=2550, end_ms=2900, probability=0.99),
                    WordTimestamp(id="w7", word="showcase", start_ms=2950, end_ms=3400, probability=0.97),
                    WordTimestamp(id="w8", word="today.", start_ms=3450, end_ms=3800, probability=0.98),
                ],
            ),
            TranscriptSegment(
                id="seg-2",
                start_ms=5000,
                end_ms=11400,
                text="Like other teams, we worked so hard to rebuild.",
                words=[
                    WordTimestamp(id="w9", word="Like", start_ms=5000, end_ms=5300, probability=0.95),
                    WordTimestamp(id="w10", word="other", start_ms=5350, end_ms=5700, probability=0.97),
                    WordTimestamp(id="w11", word="teams,", start_ms=5750, end_ms=6200, probability=0.98),
                    WordTimestamp(id="w12", word="we", start_ms=6250, end_ms=6450, probability=0.99),
                    WordTimestamp(id="w13", word="worked", start_ms=6500, end_ms=7000, probability=0.97),
                    WordTimestamp(id="w14", word="so", start_ms=7050, end_ms=7300, probability=0.96),
                    WordTimestamp(id="w15", word="hard", start_ms=7350, end_ms=7900, probability=0.98),
                    WordTimestamp(id="w16", word="to", start_ms=8600, end_ms=8900, probability=0.99),
                    WordTimestamp(id="w17", word="rebuild.", start_ms=9000, end_ms=11400, probability=0.97),
                ],
            ),
        ]

        metrics = analyze_acoustics(samples, sr, segments)
        assert 11900 <= metrics.duration_ms <= 12100
        assert metrics.word_count == 17
        assert metrics.speaking_wpm is not None and metrics.speaking_wpm > 70
        assert metrics.articulation_wpm is not None
        assert metrics.articulation_wpm > metrics.speaking_wpm

        # Internal pause around 3.8s-5.0s should be detected; leading/trailing silence excluded
        assert len(metrics.pauses) == 1
        assert 3600 <= metrics.pauses[0].start_ms <= 4000
        assert 4800 <= metrics.pauses[0].end_ms <= 5200

        # Pitch percentiles on voiced frames should reflect ~125-180 Hz
        assert metrics.pitch.p10_hz is not None
        assert metrics.pitch.p90_hz is not None
        assert 115.0 <= metrics.pitch.p10_hz <= 145.0
        assert 165.0 <= metrics.pitch.p90_hz <= 195.0

        # Middle third must be noticeably quieter than opening third
        opening = next(s for s in metrics.sections if s.label == "opening")
        middle = next(s for s in metrics.sections if s.label == "middle")
        assert opening.voiced_median_dbfs is not None
        assert middle.voiced_median_dbfs is not None
        assert opening.voiced_median_dbfs - middle.voiced_median_dbfs >= 6.0


def test_disfluency_detection_with_meaningful_like_and_repetitions():
    segments = [
        TranscriptSegment(
            id="seg-1",
            start_ms=0,
            end_ms=5000,
            text="Like many students, you know, we we tried um to stay calm so it worked.",
            words=[
                WordTimestamp(id="w1", word="Like", start_ms=0, end_ms=300, probability=0.95),
                WordTimestamp(id="w2", word="many", start_ms=320, end_ms=600, probability=0.98),
                WordTimestamp(id="w3", word="students,", start_ms=620, end_ms=1050, probability=0.98),
                WordTimestamp(id="w4", word="you", start_ms=1100, end_ms=1250, probability=0.94),
                WordTimestamp(id="w5", word="know,", start_ms=1260, end_ms=1550, probability=0.93),
                WordTimestamp(id="w6", word="we", start_ms=1600, end_ms=1750, probability=0.96),
                WordTimestamp(id="w7", word="we", start_ms=1780, end_ms=1950, probability=0.95),
                WordTimestamp(id="w8", word="tried", start_ms=2000, end_ms=2300, probability=0.98),
                WordTimestamp(id="w9", word="um", start_ms=2350, end_ms=2650, probability=0.88),
                WordTimestamp(id="w10", word="to", start_ms=2700, end_ms=2850, probability=0.99),
                WordTimestamp(id="w11", word="stay", start_ms=2900, end_ms=3200, probability=0.98),
                WordTimestamp(id="w12", word="calm", start_ms=3250, end_ms=3600, probability=0.98),
                WordTimestamp(id="w13", word="so", start_ms=3650, end_ms=3850, probability=0.97),
                WordTimestamp(id="w14", word="it", start_ms=3900, end_ms=4050, probability=0.99),
                WordTimestamp(id="w15", word="worked.", start_ms=4100, end_ms=4600, probability=0.99),
            ],
        )
    ]

    found = detect_disfluency_candidates(segments)
    phrases = [c.phrase for c in found]
    assert "like" in phrases
    assert "you know" in phrases
    assert "we we" in phrases
    assert "um" in phrases
    assert "so" in phrases

    # Longest phrase match should not emit separate "you" or "know"
    assert "you" not in phrases
    like_item = next(c for c in found if c.phrase == "like")
    assert like_item.needs_review is True
    assert "verify" in like_item.context
