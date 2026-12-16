from __future__ import annotations

from enum import StrEnum
from typing import Literal

from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    status: Literal["ok"] = "ok"
    ffmpeg_available: bool
    faster_whisper_available: bool
    cuda_available: bool
    transcribe_device: str
    transcribe_model: str
    cloud_coaching_ready: bool
    cloud_voice_ready: bool
    history_enabled: bool


class JobStage(StrEnum):
    QUEUED = "queued"
    DECODING = "decoding"
    TRANSCRIBING = "transcribing"
    ACOUSTICS = "acoustics"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


class WordTimestamp(BaseModel):
    id: str
    word: str
    start_ms: int = Field(ge=0)
    end_ms: int = Field(ge=0)
    probability: float = Field(ge=0.0, le=1.0)
    low_confidence: bool = False


class TranscriptSegment(BaseModel):
    id: str
    start_ms: int = Field(ge=0)
    end_ms: int = Field(ge=0)
    text: str
    words: list[WordTimestamp] = Field(default_factory=list)
    low_confidence: bool = False


class PauseEvent(BaseModel):
    id: str
    start_ms: int = Field(ge=0)
    end_ms: int = Field(ge=0)
    duration_ms: int = Field(ge=0)
    classification: Literal["rhetorical_candidate", "extended_pause"]


class DisfluencyCandidate(BaseModel):
    id: str
    phrase: str
    category: Literal["hesitation", "discourse_marker", "repetition"]
    start_ms: int = Field(ge=0)
    end_ms: int = Field(ge=0)
    needs_review: bool = True
    dismissed: bool = False
    context: str = ""


class PitchSummary(BaseModel):
    voiced_frame_ratio: float = Field(ge=0.0, le=1.0)
    p10_hz: float | None = None
    median_hz: float | None = None
    p90_hz: float | None = None
    range_hz: float | None = None
    method: str = "yin_voiced_frames"


class LoudnessPoint(BaseModel):
    time_ms: int = Field(ge=0)
    relative_dbfs: float


class PaceWindow(BaseModel):
    start_ms: int = Field(ge=0)
    end_ms: int = Field(ge=0)
    wpm: float = Field(ge=0.0)


class SectionAcousticSummary(BaseModel):
    label: Literal["opening", "middle", "closing"]
    is_estimated_third: bool = True
    start_ms: int = Field(ge=0)
    end_ms: int = Field(ge=0)
    voiced_median_dbfs: float | None = None
    wpm: float | None = None
    pause_count: int = 0


class AcousticMetrics(BaseModel):
    duration_ms: int = Field(ge=0)
    voiced_duration_ms: int = Field(ge=0)
    word_count: int = Field(ge=0)
    speaking_wpm: float | None = None
    articulation_wpm: float | None = None
    wpm_method: str = "total_words_over_elapsed_speaking_minutes"
    wpm_unstable_reason: str | None = None
    clipping_detected: bool = False
    clipping_ratio: float = Field(ge=0.0, le=1.0, default=0.0)
    silence_warning: bool = False
    confounder_notes: list[str] = Field(default_factory=list)
    pitch: PitchSummary
    loudness_track: list[LoudnessPoint] = Field(default_factory=list)
    pace_track: list[PaceWindow] = Field(default_factory=list)
    pauses: list[PauseEvent] = Field(default_factory=list)
    sections: list[SectionAcousticSummary] = Field(default_factory=list)


class AnalysisResult(BaseModel):
    session_id: str
    transcript_version: int = 1
    language: str = "en"
    transcription_verified: bool = False
    transcription_status: Literal["ok", "unavailable", "skipped"] = "ok"
    transcription_notice: str | None = None
    segments: list[TranscriptSegment] = Field(default_factory=list)
    disfluencies: list[DisfluencyCandidate] = Field(default_factory=list)
    acoustics: AcousticMetrics


class AnalysisJobResponse(BaseModel):
    job_id: str
    session_id: str
    stage: JobStage
    progress: int = Field(ge=0, le=100)
    error: str | None = None
    partial_acoustics: AcousticMetrics | None = None
    result: AnalysisResult | None = None


class ReanalyzeTranscriptRequest(BaseModel):
    session_id: str
    transcript_version: int = Field(ge=1)
    segments: list[TranscriptSegment]
    duration_ms: int = Field(ge=0)
    voiced_duration_ms: int = Field(ge=0)


class RubricCriterionInput(BaseModel):
    id: str = Field(min_length=1, max_length=64)
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=1000)
    weight: float = Field(default=1.0, ge=0.0, le=100.0)
    evidence_required: bool = True
    page_ref: str | None = None


class CoachEvaluateRequest(BaseModel):
    session_id: str
    consent_granted: bool = False
    mode: Literal["speech", "evaluation_contest", "pitch"] = "speech"
    objective: str = Field(default="", max_length=500)
    segments: list[TranscriptSegment]
    criteria: list[RubricCriterionInput] = Field(default_factory=list)
    trainee_evaluation_text: str | None = Field(default=None, max_length=6000)


AllowedCriterionStatus = Literal[
    "supported",
    "partially_supported",
    "needs_work",
    "insufficient_evidence",
]


class CoachCriterionFinding(BaseModel):
    criterion_id: str
    finding: str
    evidence_segment_ids: list[str] = Field(default_factory=list)
    resolved_timestamps_ms: list[tuple[int, int]] = Field(default_factory=list)
    exact_quote: str = ""
    suggested_drill: str = ""
    uncertainty: str = ""
    status: AllowedCriterionStatus


class CoachEvaluateResponse(BaseModel):
    source: Literal["cloud_gemini", "local_fallback"]
    model_id: str | None = None
    notice: str | None = None
    findings: list[CoachCriterionFinding] = Field(default_factory=list)
    strengths: list[str] = Field(default_factory=list)
    priority_changes: list[str] = Field(default_factory=list)
    next_drill: str = ""


class JuryQuestionRequest(BaseModel):
    session_id: str
    consent_granted: bool = False
    objective: str = Field(default="", max_length=500)
    segments: list[TranscriptSegment]
    previous_qa: list[dict[str, str]] = Field(default_factory=list)
    max_questions: int = Field(default=3, ge=1, le=3)


class JuryQuestionItem(BaseModel):
    id: str
    perspective: Literal["investor", "technical_reviewer", "customer"]
    question: str
    referenced_segment_id: str | None = None
    referenced_quote: str | None = None
    missing_detail_note: str | None = None


class JuryQuestionResponse(BaseModel):
    source: Literal["cloud_gemini", "local_fallback"]
    notice: str | None = None
    questions: list[JuryQuestionItem] = Field(default_factory=list)


class JuryVoiceRequest(BaseModel):
    session_id: str
    consent_granted: bool = False
    text: str = Field(min_length=1, max_length=600)
