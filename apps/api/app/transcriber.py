from __future__ import annotations

import sys
import types
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import ctranslate2
import numpy as np

from app.config import Settings
from app.schemas import TranscriptSegment, WordTimestamp


def check_cuda_compatible() -> bool:
    try:
        return ctranslate2.get_cuda_device_count() > 0
    except Exception:
        return False


def check_faster_whisper_available() -> bool:
    try:
        # Provide minimal shim only if PyAV is absent (we decode PCM via FFmpeg directly)
        if "av" not in sys.modules:
            try:
                import av  # type: ignore  # noqa: F401
            except ImportError:
                sys.modules["av"] = types.ModuleType("av")
        from faster_whisper import WhisperModel  # noqa: F401

        return True
    except Exception:
        return False


@dataclass
class TranscriptionOutput:
    segments: list[TranscriptSegment]
    language: str
    verified: bool
    status: str  # "ok" | "unavailable" | "skipped"
    notice: str | None = None


class LocalTranscriber:
    """
    Lazy singleton wrapper around faster-whisper.
    Starts with compact 'small' multilingual model on CPU int8; uses GPU only after verifying CUDA.
    Never downloads large models automatically when offline or disabled.
    """

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._model: Any = None
        self._loaded_key: tuple[str, str, str] | None = None

    def _resolve_device_and_compute(self) -> tuple[str, str]:
        requested = self.settings.transcribe_device.lower().strip()
        if requested == "cuda" and check_cuda_compatible():
            return "cuda", "float16"
        return "cpu", self.settings.transcribe_compute_type or "int8"

    def _load_model(self) -> Any:
        device, compute_type = self._resolve_device_and_compute()
        key = (self.settings.transcribe_model, device, compute_type)
        if self._model is not None and self._loaded_key == key:
            return self._model

        if "av" not in sys.modules:
            try:
                import av  # type: ignore  # noqa: F401
            except ImportError:
                sys.modules["av"] = types.ModuleType("av")

        from faster_whisper import WhisperModel

        cache_dir = Path(self.settings.model_cache_dir)
        cache_dir.mkdir(parents=True, exist_ok=True)

        # Try local cache first so offline runs never hang or pull huge weights unexpectedly
        try:
            self._model = WhisperModel(
                self.settings.transcribe_model,
                device=device,
                compute_type=compute_type,
                download_root=str(cache_dir),
                local_files_only=True,
            )
            self._loaded_key = key
            return self._model
        except Exception as local_err:
            raise RuntimeError(
                f"Local faster-whisper model '{self.settings.transcribe_model}' is not cached in "
                f"{cache_dir}. Download it explicitly before offline transcription."
            ) from local_err

    def transcribe(
        self,
        samples: np.ndarray,
        language: str = "en",
    ) -> TranscriptionOutput:
        if len(samples) == 0:
            return TranscriptionOutput(
                segments=[],
                language=language,
                verified=False,
                status="unavailable",
                notice="Empty audio buffer; transcription skipped.",
            )

        lang_code = "en" if language == "en-IN" else language
        initial_prompt = (
            "Indian English speech rehearsal. Keep exact spoken words including filler hesitations."
            if language == "en-IN"
            else None
        )

        try:
            model = self._load_model()
            raw_segments, info = model.transcribe(
                samples,
                language=lang_code,
                word_timestamps=True,
                vad_filter=False,
                initial_prompt=initial_prompt,
            )
            segments: list[TranscriptSegment] = []
            word_counter = 1
            for idx, seg in enumerate(raw_segments, start=1):
                words: list[WordTimestamp] = []
                low_conf_words = 0
                for w in getattr(seg, "words", None) or []:
                    prob = float(getattr(w, "probability", 1.0))
                    is_low = prob < 0.65
                    if is_low:
                        low_conf_words += 1
                    words.append(
                        WordTimestamp(
                            id=f"w-{word_counter}",
                            word=str(w.word).strip(),
                            start_ms=max(0, int(round(w.start * 1000))),
                            end_ms=max(0, int(round(w.end * 1000))),
                            probability=round(prob, 3),
                            low_confidence=is_low,
                        )
                    )
                    word_counter += 1

                seg_low = bool(
                    words and (low_conf_words / max(1, len(words))) > 0.35
                )
                segments.append(
                    TranscriptSegment(
                        id=f"seg-{idx}",
                        start_ms=max(0, int(round(seg.start * 1000))),
                        end_ms=max(0, int(round(seg.end * 1000))),
                        text=str(seg.text).strip(),
                        words=words,
                        low_confidence=seg_low,
                    )
                )

            return TranscriptionOutput(
                segments=segments,
                language=getattr(info, "language", lang_code),
                verified=True,
                status="ok",
                notice=None,
            )
        except Exception as exc:
            return TranscriptionOutput(
                segments=[],
                language=language,
                verified=False,
                status="unavailable",
                notice=f"Transcription unavailable ({exc}); acoustic tracks remain valid.",
            )
