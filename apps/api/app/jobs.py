from __future__ import annotations

import asyncio
import contextlib
import time
import uuid
from dataclasses import dataclass, field
from pathlib import Path

from app.audio import analyze_acoustics, decode_audio_to_mono_pcm
from app.config import Settings
from app.disfluency import detect_disfluency_candidates
from app.schemas import AnalysisJobResponse, AnalysisResult, JobStage
from app.transcriber import LocalTranscriber


@dataclass
class JobRecord:
    job_id: str
    session_id: str
    language: str
    temp_file: Path
    skip_transcription: bool = False
    stage: JobStage = JobStage.QUEUED
    progress: int = 5
    error: str | None = None
    result: AnalysisResult | None = None
    cancelled: bool = False
    created_at: float = field(default_factory=time.monotonic)


class BoundedAnalysisQueue:
    """
    Bounded in-memory job manager with a single transcription/acoustic worker (concurrency=1).
    Cleans up temporary files on completion, failure, cancellation, and expiration.
    """

    def __init__(self, settings: Settings, max_queued: int = 8) -> None:
        self.settings = settings
        self.max_queued = max_queued
        self.jobs: dict[str, JobRecord] = {}
        self._queue: asyncio.Queue[str] = asyncio.Queue(maxsize=max_queued)
        self._worker_task: asyncio.Task[None] | None = None
        self.transcriber = LocalTranscriber(settings)

    def start(self) -> None:
        self.settings.temp_dir.mkdir(parents=True, exist_ok=True)
        if self._worker_task is None or self._worker_task.done():
            self._worker_task = asyncio.create_task(self._worker_loop())

    async def stop(self) -> None:
        if self._worker_task and not self._worker_task.done():
            self._worker_task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await self._worker_task
        for job in list(self.jobs.values()):
            job.temp_file.unlink(missing_ok=True)
        self.jobs.clear()

    def cleanup_expired(self, ttl_seconds: float = 1800.0) -> None:
        now = time.monotonic()
        expired_ids = [
            jid
            for jid, rec in self.jobs.items()
            if now - rec.created_at > ttl_seconds
            and rec.stage in {JobStage.COMPLETED, JobStage.FAILED, JobStage.CANCELLED}
        ]
        for jid in expired_ids:
            rec = self.jobs.pop(jid, None)
            if rec:
                rec.temp_file.unlink(missing_ok=True)

    def submit(
        self,
        session_id: str,
        temp_file: Path,
        language: str = "en",
        skip_transcription: bool = False,
    ) -> JobRecord:
        self.cleanup_expired()
        if self._queue.full():
            temp_file.unlink(missing_ok=True)
            raise RuntimeError("Analysis queue is full. Wait for the active job to finish.")

        job_id = uuid.uuid4().hex
        rec = JobRecord(
            job_id=job_id,
            session_id=session_id,
            language=language,
            temp_file=temp_file,
            skip_transcription=skip_transcription,
        )
        self.jobs[job_id] = rec
        self._queue.put_nowait(job_id)
        return rec

    def get(self, job_id: str) -> JobRecord | None:
        return self.jobs.get(job_id)

    def cancel_and_delete(self, job_id: str) -> bool:
        rec = self.jobs.get(job_id)
        if not rec:
            return False
        rec.cancelled = True
        rec.stage = JobStage.CANCELLED
        rec.temp_file.unlink(missing_ok=True)
        return True

    def to_response(self, rec: JobRecord) -> AnalysisJobResponse:
        return AnalysisJobResponse(
            job_id=rec.job_id,
            session_id=rec.session_id,
            stage=rec.stage,
            progress=rec.progress,
            error=rec.error,
            result=rec.result,
        )

    async def _worker_loop(self) -> None:
        while True:
            job_id = await self._queue.get()
            rec = self.jobs.get(job_id)
            if not rec or rec.cancelled:
                if rec:
                    rec.temp_file.unlink(missing_ok=True)
                self._queue.task_done()
                continue

            try:
                await asyncio.wait_for(
                    self._process_job(rec),
                    timeout=self.settings.analysis_timeout_seconds,
                )
            except TimeoutError:
                rec.stage = JobStage.FAILED
                rec.error = "Analysis timed out."
            except Exception as exc:
                rec.stage = JobStage.FAILED
                rec.error = str(exc)
            finally:
                rec.temp_file.unlink(missing_ok=True)
                self._queue.task_done()

    async def _process_job(self, rec: JobRecord) -> None:
        if rec.cancelled:
            return

        rec.stage = JobStage.DECODING
        rec.progress = 20
        samples, sr = await asyncio.to_thread(
            decode_audio_to_mono_pcm,
            rec.temp_file,
            self.settings.max_audio_seconds,
        )

        if rec.cancelled:
            return

        if rec.skip_transcription:
            tx_segments = []
            tx_status = "skipped"
            tx_verified = False
            tx_notice = "Transcription skipped by user setting."
            tx_lang = rec.language
        else:
            rec.stage = JobStage.TRANSCRIBING
            rec.progress = 50
            tx_out = await asyncio.to_thread(
                self.transcriber.transcribe,
                samples,
                rec.language,
            )
            tx_segments = tx_out.segments
            tx_status = tx_out.status
            tx_verified = tx_out.verified
            tx_notice = tx_out.notice
            tx_lang = tx_out.language

        if rec.cancelled:
            return

        rec.stage = JobStage.ACOUSTICS
        rec.progress = 80
        acoustics = await asyncio.to_thread(
            analyze_acoustics,
            samples,
            sr,
            tx_segments,
        )
        disfluencies = detect_disfluency_candidates(tx_segments)

        rec.result = AnalysisResult(
            session_id=rec.session_id,
            transcript_version=1,
            language=tx_lang,
            transcription_verified=tx_verified,
            transcription_status=tx_status,  # type: ignore[arg-type]
            transcription_notice=tx_notice,
            segments=tx_segments,
            disfluencies=disfluencies,
            acoustics=acoustics,
        )
        rec.stage = JobStage.COMPLETED
        rec.progress = 100
