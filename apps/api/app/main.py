from __future__ import annotations

import uuid
from contextlib import asynccontextmanager
from io import BytesIO
from pathlib import Path

from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pypdf import PdfReader

from app.audio import find_ffmpeg_executable
from app.auth import VerifiedUser, get_current_user
from app.coaching import (
    SlidingWindowLimiter,
    evaluate_with_gemini,
    generate_jury_questions,
    parse_rubric_text_lines,
    synthesize_elevenlabs_voice,
)
from app.config import get_settings
from app.disfluency import detect_disfluency_candidates
from app.jobs import BoundedAnalysisQueue
from app.schemas import (
    AcousticMetrics,
    AnalysisJobResponse,
    AnalysisResult,
    CoachEvaluateRequest,
    CoachEvaluateResponse,
    HealthResponse,
    JuryQuestionRequest,
    JuryQuestionResponse,
    JuryVoiceRequest,
    PitchSummary,
    ReanalyzeTranscriptRequest,
    RubricCriterionInput,
)
from app.transcriber import check_cuda_compatible, check_faster_whisper_available

settings = get_settings()
job_queue = BoundedAnalysisQueue(settings=settings)
coach_limiter = SlidingWindowLimiter(max_calls=8, window_seconds=60.0)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    job_queue.start()
    yield
    await job_queue.stop()


app = FastAPI(
    title="test-me Local Companion API",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


@app.get("/api/auth/verify")
def verify_auth(user: VerifiedUser = Depends(get_current_user)) -> dict[str, str | None]:
    return {"user_id": user.user_id, "email": user.email}


@app.get("/api/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(
        status="ok",
        ffmpeg_available=find_ffmpeg_executable() is not None,
        faster_whisper_available=check_faster_whisper_available(),
        cuda_available=check_cuda_compatible(),
        transcribe_device=settings.transcribe_device,
        transcribe_model=settings.transcribe_model,
        cloud_coaching_ready=settings.cloud_coaching_ready,
        cloud_voice_ready=settings.cloud_voice_ready,
        history_enabled=settings.enable_history,
    )


@app.post("/api/analysis", response_model=AnalysisJobResponse)
async def create_analysis(
    file: UploadFile = File(...),
    session_id: str = Form(...),
    language: str = Form("en"),
    skip_transcription: bool = Form(False),
) -> AnalysisJobResponse:
    if not session_id.strip():
        raise HTTPException(status_code=400, detail="session_id is required.")

    raw_bytes = await file.read(settings.max_upload_bytes + 1)
    if len(raw_bytes) == 0:
        raise HTTPException(status_code=400, detail="Uploaded audio file is empty.")
    if len(raw_bytes) > settings.max_upload_bytes:
        raise HTTPException(status_code=413, detail="Uploaded audio exceeds size limit.")

    # Safe random filename (never trust user-supplied paths)
    safe_suffix = ".wav" if (file.filename or "").lower().endswith(".wav") else ".webm"
    settings.temp_dir.mkdir(parents=True, exist_ok=True)
    temp_path = Path(settings.temp_dir) / f"{uuid.uuid4().hex}{safe_suffix}"
    temp_path.write_bytes(raw_bytes)

    try:
        rec = job_queue.submit(
            session_id=session_id.strip(),
            temp_file=temp_path,
            language=language.strip() or "en",
            skip_transcription=skip_transcription,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=429, detail=str(exc)) from exc

    return job_queue.to_response(rec)


@app.get("/api/analysis/{job_id}", response_model=AnalysisJobResponse)
def get_analysis(job_id: str) -> AnalysisJobResponse:
    rec = job_queue.get(job_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Analysis job not found.")
    return job_queue.to_response(rec)


@app.delete("/api/analysis/{job_id}")
def delete_analysis(job_id: str) -> dict[str, str]:
    removed = job_queue.cancel_and_delete(job_id)
    if not removed:
        raise HTTPException(status_code=404, detail="Analysis job not found.")
    return {"status": "cancelled_and_cleaned"}


@app.post("/api/analysis/reanalyze", response_model=AnalysisResult)
def reanalyze_edited_transcript(req: ReanalyzeTranscriptRequest) -> AnalysisResult:
    """Versioned re-analysis after user edits transcript errors."""
    disfluencies = detect_disfluency_candidates(req.segments)
    word_count = sum(
        len(s.words) if s.words else len(s.text.split()) for s in req.segments
    )
    speaking_wpm = (
        round(word_count / (req.duration_ms / 60000.0), 1)
        if req.duration_ms >= 8000 and word_count >= 5
        else None
    )
    articulation_wpm = (
        round(word_count / (req.voiced_duration_ms / 60000.0), 1)
        if req.voiced_duration_ms >= 4000 and word_count >= 5
        else None
    )
    # Recompute text-only metrics cleanly without requiring audio re-upload
    acoustics = AcousticMetrics(
        duration_ms=req.duration_ms,
        voiced_duration_ms=req.voiced_duration_ms,
        word_count=word_count,
        speaking_wpm=speaking_wpm,
        articulation_wpm=articulation_wpm,
        wpm_unstable_reason=(
            None
            if speaking_wpm is not None
            else "Sample too short for stable WPM after transcript edit."
        ),
        pitch=PitchSummary(voiced_frame_ratio=0.0),
    )
    return AnalysisResult(
        session_id=req.session_id,
        transcript_version=req.transcript_version + 1,
        language="en",
        transcription_verified=True,
        transcription_status="ok",
        transcription_notice="Re-analyzed from user-edited transcript.",
        segments=req.segments,
        disfluencies=disfluencies,
        acoustics=acoustics,
    )


@app.post("/api/rubrics/extract")
async def extract_rubric(file: UploadFile = File(...)) -> dict[str, object]:
    """
    Extract rubric criteria locally from TXT or text-based PDF without executing scripts.
    Returns structured criteria with page references or a manual-paste fallback notice.
    """
    raw = await file.read(5 * 1024 * 1024 + 1)
    if len(raw) == 0:
        raise HTTPException(status_code=400, detail="Uploaded rubric file is empty.")
    if len(raw) > 5 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Rubric file exceeds 5 MB limit.")

    filename = (file.filename or "").lower()
    criteria: list[RubricCriterionInput] = []

    if filename.endswith(".txt") or filename.endswith(".md"):
        try:
            text = raw.decode("utf-8", errors="replace")
            criteria = parse_rubric_text_lines(text, page_ref="TXT")
        except Exception as exc:
            return {
                "status": "fallback_required",
                "notice": f"Could not decode text file ({exc}). Paste rubric criteria manually.",
                "criteria": [],
            }
    elif filename.endswith(".pdf"):
        try:
            reader = PdfReader(BytesIO(raw))
            if reader.is_encrypted:
                return {
                    "status": "fallback_required",
                    "notice": "PDF is encrypted. Paste rubric criteria manually.",
                    "criteria": [],
                }
            for page_idx, page in enumerate(reader.pages[:20], start=1):
                page_text = page.extract_text() or ""
                criteria.extend(
                    parse_rubric_text_lines(page_text, page_ref=f"Page {page_idx}")
                )
            if not criteria:
                return {
                    "status": "fallback_required",
                    "notice": "No selectable text found (possibly scanned PDF). Paste criteria manually.",
                    "criteria": [],
                }
        except Exception as exc:
            return {
                "status": "fallback_required",
                "notice": f"Could not read PDF ({exc}). Paste rubric criteria manually.",
                "criteria": [],
            }
    else:
        raise HTTPException(
            status_code=400,
            detail="Unsupported rubric format. Upload a .txt or text-based .pdf file.",
        )

    return {
        "status": "ok",
        "notice": None,
        "criteria": [c.model_dump() for c in criteria],
    }


@app.post("/api/coach/evaluate", response_model=CoachEvaluateResponse)
def coach_evaluate(
    req: CoachEvaluateRequest,
    request: Request,
) -> CoachEvaluateResponse:
    client_key = f"coach:{request.client.host if request.client else 'local'}:{req.session_id}"
    if not coach_limiter.allow(client_key):
        raise HTTPException(
            status_code=429,
            detail="Rate limit reached for coaching requests. Wait a minute before retrying.",
        )
    return evaluate_with_gemini(req, settings)


@app.post("/api/jury/question", response_model=JuryQuestionResponse)
def jury_question(
    req: JuryQuestionRequest,
    request: Request,
) -> JuryQuestionResponse:
    client_key = f"jury:{request.client.host if request.client else 'local'}:{req.session_id}"
    if not coach_limiter.allow(client_key):
        raise HTTPException(
            status_code=429,
            detail="Rate limit reached for jury requests.",
        )
    return generate_jury_questions(req, settings)


@app.post("/api/jury/voice")
async def jury_voice(req: JuryVoiceRequest) -> Response:
    if not req.consent_granted:
        raise HTTPException(
            status_code=403,
            detail="Explicit consent required before sending jury text to cloud voice.",
        )
    try:
        audio_bytes = await synthesize_elevenlabs_voice(req.text, settings)
        return Response(content=audio_bytes, media_type="audio/mpeg")
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
