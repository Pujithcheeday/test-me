import type {
  AnalysisResult,
  RubricCriterion,
  TranscriptSegment,
} from "./types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export interface AnalysisJobResponse {
  job_id: string;
  session_id: string;
  stage:
    | "queued"
    | "decoding"
    | "transcribing"
    | "acoustics"
    | "completed"
    | "failed"
    | "cancelled";
  progress: number;
  error: string | null;
  result: AnalysisResult | null;
}

export interface CoachCriterionFinding {
  criterion_id: string;
  finding: string;
  evidence_segment_ids: string[];
  resolved_timestamps_ms: Array<[number, number]>;
  exact_quote: string;
  suggested_drill: string;
  uncertainty: string;
  status:
    | "supported"
    | "partially_supported"
    | "needs_work"
    | "insufficient_evidence";
}

export interface CoachEvaluateResponse {
  source: "cloud_gemini" | "local_fallback";
  model_id: string | null;
  notice: string | null;
  findings: CoachCriterionFinding[];
  strengths: string[];
  priority_changes: string[];
  next_drill: string;
}

export interface JuryQuestionItem {
  id: string;
  perspective: "investor" | "technical_reviewer" | "customer";
  question: string;
  referenced_segment_id: string | null;
  referenced_quote: string | null;
  missing_detail_note: string | null;
}

export interface JuryQuestionResponse {
  source: "cloud_gemini" | "local_fallback";
  notice: string | null;
  questions: JuryQuestionItem[];
}

export async function submitAndPollAnalysis(params: {
  blob: Blob;
  sessionId: string;
  language: string;
  skipTranscription?: boolean;
  onProgress?: (stage: string, progress: number) => void;
  signal?: AbortSignal;
}): Promise<AnalysisResult> {
  const form = new FormData();
  const ext = params.blob.type.includes("wav") ? "wav" : "webm";
  form.append("file", params.blob, `rehearsal.${ext}`);
  form.append("session_id", params.sessionId);
  form.append("language", params.language);
  form.append("skip_transcription", String(Boolean(params.skipTranscription)));

  const startRes = await fetch(`${API_BASE}/api/analysis`, {
    method: "POST",
    body: form,
    signal: params.signal,
  });
  if (!startRes.ok) {
    throw new Error(`Analysis upload failed (${startRes.status})`);
  }

  const job = (await startRes.json()) as AnalysisJobResponse;
  const jobId = job.job_id;

  const cancelJob = async () => {
    try {
      await fetch(`${API_BASE}/api/analysis/${jobId}`, { method: "DELETE" });
    } catch {
      // Ignore cleanup error
    }
  };

  if (params.signal) {
    params.signal.addEventListener("abort", () => {
      void cancelJob();
    });
  }

  for (let attempt = 0; attempt < 300; attempt++) {
    if (params.signal?.aborted) {
      await cancelJob();
      throw new Error("Analysis cancelled by user.");
    }
    const pollRes = await fetch(`${API_BASE}/api/analysis/${jobId}`, {
      signal: params.signal,
    });
    if (!pollRes.ok) {
      throw new Error(`Failed polling analysis job (${pollRes.status})`);
    }
    const current = (await pollRes.json()) as AnalysisJobResponse;
    params.onProgress?.(current.stage, current.progress);

    if (current.stage === "completed" && current.result) {
      return current.result;
    }
    if (current.stage === "failed" || current.stage === "cancelled") {
      throw new Error(current.error || "Analysis did not complete.");
    }

    await new Promise((r) => setTimeout(r, 400));
  }

  await cancelJob();
  throw new Error("Analysis timed out waiting for local companion.");
}

export async function reanalyzeEditedTranscript(params: {
  sessionId: string;
  transcriptVersion: number;
  segments: TranscriptSegment[];
  durationMs: number;
  voicedDurationMs: number;
}): Promise<AnalysisResult> {
  const res = await fetch(`${API_BASE}/api/analysis/reanalyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      session_id: params.sessionId,
      transcript_version: params.transcriptVersion,
      segments: params.segments,
      duration_ms: params.durationMs,
      voiced_duration_ms: params.voicedDurationMs,
    }),
  });
  if (!res.ok) {
    throw new Error(`Transcript re-analysis failed (${res.status})`);
  }
  return (await res.json()) as AnalysisResult;
}

export async function extractRubricFile(file: File): Promise<{
  status: "ok" | "fallback_required";
  notice: string | null;
  criteria: RubricCriterion[];
}> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`${API_BASE}/api/rubrics/extract`, {
    method: "POST",
    body: form,
  });
  if (!res.ok) {
    throw new Error(`Rubric extraction failed (${res.status})`);
  }
  const data = (await res.json()) as {
    status: "ok" | "fallback_required";
    notice: string | null;
    criteria: Array<{
      id: string;
      title: string;
      description: string;
      weight: number;
      evidence_required: boolean;
      page_ref?: string;
    }>;
  };
  return {
    status: data.status,
    notice: data.notice,
    criteria: data.criteria.map((c) => ({
      id: c.id,
      title: c.title,
      description: c.description,
      weight: c.weight,
      evidenceRequired: c.evidence_required,
      pageRef: c.page_ref,
    })),
  };
}

export async function evaluateCoaching(params: {
  sessionId: string;
  consentGranted: boolean;
  mode: "speech" | "evaluation_contest" | "pitch";
  objective: string;
  segments: TranscriptSegment[];
  criteria: RubricCriterion[];
  traineeEvaluationText?: string;
}): Promise<CoachEvaluateResponse> {
  const res = await fetch(`${API_BASE}/api/coach/evaluate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      session_id: params.sessionId,
      consent_granted: params.consentGranted,
      mode: params.mode,
      objective: params.objective,
      segments: params.segments,
      criteria: params.criteria.map((c) => ({
        id: c.id,
        title: c.title,
        description: c.description,
        weight: c.weight,
        evidence_required: c.evidenceRequired,
        page_ref: c.pageRef ?? null,
      })),
      trainee_evaluation_text: params.traineeEvaluationText ?? null,
    }),
  });
  if (!res.ok) {
    throw new Error(`Coaching request failed (${res.status})`);
  }
  return (await res.json()) as CoachEvaluateResponse;
}

export async function fetchJuryQuestions(params: {
  sessionId: string;
  consentGranted: boolean;
  objective: string;
  segments: TranscriptSegment[];
  maxQuestions?: number;
}): Promise<JuryQuestionResponse> {
  const res = await fetch(`${API_BASE}/api/jury/question`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      session_id: params.sessionId,
      consent_granted: params.consentGranted,
      objective: params.objective,
      segments: params.segments,
      max_questions: params.maxQuestions ?? 3,
    }),
  });
  if (!res.ok) {
    throw new Error(`Jury question request failed (${res.status})`);
  }
  return (await res.json()) as JuryQuestionResponse;
}

export async function fetchJuryVoiceBlob(params: {
  sessionId: string;
  consentGranted: boolean;
  text: string;
}): Promise<Blob> {
  const res = await fetch(`${API_BASE}/api/jury/voice`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      session_id: params.sessionId,
      consent_granted: params.consentGranted,
      text: params.text,
    }),
  });
  if (!res.ok) {
    throw new Error(`Voice synthesis unavailable (${res.status})`);
  }
  return await res.blob();
}
