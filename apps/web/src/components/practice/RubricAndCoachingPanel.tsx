"use client";

import React, { useMemo, useRef, useState } from "react";
import { ShieldCheck, Sparkles, Volume2, VolumeX } from "lucide-react";
import {
  evaluateCoaching,
  fetchJuryQuestions,
  fetchJuryVoiceBlob,
  type CoachEvaluateResponse,
  type JuryQuestionResponse,
} from "@/lib/api";
import { formatClockMs } from "@/lib/clock";
import type { AnalysisResult, RehearsalConfig } from "@/lib/types";

interface RubricAndCoachingPanelProps {
  config: RehearsalConfig;
  analysis: AnalysisResult | null;
  onJumpToMs: (ms: number) => void;
}

export function RubricAndCoachingPanel({
  config,
  analysis,
  onJumpToMs,
}: RubricAndCoachingPanelProps) {
  const [consentPreviewOpen, setConsentPreviewOpen] = useState(false);
  const [loadingCoach, setLoadingCoach] = useState(false);
  const [coachResult, setCoachResult] = useState<CoachEvaluateResponse | null>(null);
  const [coachError, setCoachError] = useState<string | null>(null);

  const [loadingJury, setLoadingJury] = useState(false);
  const [juryResult, setJuryResult] = useState<JuryQuestionResponse | null>(null);
  const [speakingQuestionId, setSpeakingQuestionId] = useState<string | null>(null);
  const voiceAudioRef = useRef<HTMLAudioElement | null>(null);

  const [traineeEvalText, setTraineeEvalText] = useState("");

  const segments = useMemo(
    () => analysis?.segments ?? [],
    [analysis?.segments]
  );
  const redactedPreview = useMemo(() => {
    const joined = segments.map((s) => s.text).join(" ");
    return joined
      .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, "[REDACTED_EMAIL]")
      .replace(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4})/g, "[REDACTED_PHONE]")
      .slice(0, 600);
  }, [segments]);

  const runEvaluation = async (consentGranted: boolean) => {
    setLoadingCoach(true);
    setCoachError(null);
    setConsentPreviewOpen(false);
    try {
      const mode =
        config.scenario === "evaluation"
          ? "evaluation_contest"
          : config.scenario === "pitch"
            ? "pitch"
            : "speech";
      const res = await evaluateCoaching({
        sessionId: config.sessionId,
        consentGranted,
        mode,
        objective: config.objective,
        segments,
        criteria: config.rubricCriteria,
        traineeEvaluationText: traineeEvalText || undefined,
      });
      setCoachResult(res);
    } catch (err) {
      setCoachError(
        err instanceof Error
          ? err.message
          : "Local companion unreachable; use manual rubric review."
      );
    } finally {
      setLoadingCoach(false);
    }
  };

  const runJury = async (consentGranted: boolean) => {
    setLoadingJury(true);
    try {
      const res = await fetchJuryQuestions({
        sessionId: config.sessionId,
        consentGranted,
        objective: config.objective,
        segments,
        maxQuestions: 3,
      });
      setJuryResult(res);
    } finally {
      setLoadingJury(false);
    }
  };

  const stopNarration = () => {
    if (voiceAudioRef.current) {
      voiceAudioRef.current.pause();
      voiceAudioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingQuestionId(null);
  };

  const speakQuestion = async (id: string, text: string) => {
    stopNarration();
    setSpeakingQuestionId(id);
    try {
      const blob = await fetchJuryVoiceBlob({
        sessionId: config.sessionId,
        consentGranted: true,
        text,
      });
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      voiceAudioRef.current = audio;
      audio.onended = () => {
        URL.revokeObjectURL(url);
        setSpeakingQuestionId(null);
      };
      await audio.play();
    } catch {
      // Fallback to browser SpeechSynthesis (never blocks on cloud voice unavailability)
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        const utter = new SpeechSynthesisUtterance(text);
        utter.onend = () => setSpeakingQuestionId(null);
        window.speechSynthesis.speak(utter);
      } else {
        setSpeakingQuestionId(null);
      }
    }
  };

  return (
    <div className="space-y-5">
      {/* Evaluation Contest Two-Speech Scratchpad */}
      {config.scenario === "evaluation" && (
        <div className="rounded-xl border border-[#592CE5]/30 bg-white p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#100F1C]">
              Evaluation contest practice (independent practice)
            </h3>
            <span className="rounded bg-[#592CE5]/10 px-2 py-0.5 text-[11px] font-semibold text-[#592CE5]">
              Target vs trainee kept separate
            </span>
          </div>
          {config.evaluationContestTargetText && (
            <div className="rounded-lg bg-[#FBF9FF] p-3 text-xs text-[#100F1C]/80">
              <span className="font-semibold">Reference speech text: </span>
              {config.evaluationContestTargetText}
            </div>
          )}
          <label className="block text-xs">
            <span className="font-semibold text-[#100F1C]/80">
              Trainee evaluation notes / scratchpad (compare against target evidence)
            </span>
            <textarea
              rows={3}
              value={traineeEvalText}
              onChange={(e) => setTraineeEvalText(e.target.value)}
              placeholder="Write your commendations, recommendations, and why each point mattered to the audience..."
              className="mt-1 w-full rounded-lg border border-[#100F1C]/20 p-2.5 text-xs"
            />
          </label>
        </div>
      )}

      {/* Grounded Rubric & Coaching Card */}
      <div className="rounded-xl border border-[#100F1C]/12 bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#100F1C]">
              Grounded feedback & rubric check
            </h3>
            <p className="text-[11px] text-[#100F1C]/60">
              Local checklist by default. Cloud Gemini coaching requires explicit consent.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={loadingCoach}
              onClick={() => runEvaluation(false)}
              className="rounded-lg border border-[#100F1C]/20 px-3 py-1.5 text-xs font-semibold hover:bg-[#100F1C]/5"
            >
              Local checklist
            </button>
            <button
              type="button"
              disabled={loadingCoach || segments.length === 0}
              onClick={() => setConsentPreviewOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#592CE5] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {loadingCoach ? "Evaluating..." : "Cloud coaching (consent)"}
            </button>
          </div>
        </div>

        {/* Just-in-time Consent Preview Modal/Drawer */}
        {consentPreviewOpen && (
          <div className="rounded-xl border border-[#592CE5] bg-[#F6F3FF] p-4 space-y-3 text-xs">
            <div className="flex items-center gap-2 font-semibold text-[#592CE5]">
              <ShieldCheck className="h-4 w-4" />
              <span>Just-in-time cloud consent preview</span>
            </div>
            <p className="text-[#100F1C]/80">
              Only the redacted transcript excerpt and rubric titles below will be sent to the
              configured Gemini endpoint. Raw audio and camera data never leave your device.
            </p>
            <div className="max-h-28 overflow-y-auto rounded border border-[#100F1C]/15 bg-white p-2 text-[11px] text-[#100F1C]/75">
              {redactedPreview || "(Empty transcript)"}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConsentPreviewOpen(false)}
                className="rounded-lg border border-[#100F1C]/20 px-3 py-1.5 font-medium"
              >
                Keep local-only
              </button>
              <button
                type="button"
                onClick={() => runEvaluation(true)}
                className="rounded-lg bg-[#592CE5] px-3 py-1.5 font-semibold text-white"
              >
                Approve & evaluate
              </button>
            </div>
          </div>
        )}

        {coachError && (
          <p className="text-xs text-rose-700">{coachError}</p>
        )}

        {coachResult && (
          <div className="space-y-4">
            {coachResult.notice && (
              <p className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
                {coachResult.notice}
              </p>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
                <p className="text-xs font-semibold text-emerald-900">
                  Strengths (max 2)
                </p>
                <ul className="mt-1.5 list-disc pl-4 text-xs text-[#100F1C]/85 space-y-1">
                  {coachResult.strengths.slice(0, 2).map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3">
                <p className="text-xs font-semibold text-amber-900">
                  Priority changes (max 2)
                </p>
                <ul className="mt-1.5 list-disc pl-4 text-xs text-[#100F1C]/85 space-y-1">
                  {coachResult.priority_changes.slice(0, 2).map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              </div>
            </div>

            {coachResult.next_drill && (
              <div className="rounded-lg border border-[#592CE5]/25 bg-[#F6F3FF] p-3 text-xs">
                <span className="font-semibold text-[#592CE5]">Single next drill: </span>
                {coachResult.next_drill}
              </div>
            )}

            {coachResult.findings.map((f) => (
              <div
                key={f.criterion_id}
                className="rounded-lg border border-[#100F1C]/12 bg-[#FBF9FF] p-3 text-xs space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#100F1C]">
                    Criterion: {f.criterion_id}
                  </span>
                  <span className="rounded-full bg-[#100F1C]/10 px-2 py-0.5 text-[10px] font-semibold uppercase">
                    {f.status.replace("_", " ")}
                  </span>
                </div>
                <p>
                  <span className="font-semibold">What happened: </span>
                  {f.finding}
                </p>
                {f.resolved_timestamps_ms.length > 0 && (
                  <p className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold">Where: </span>
                    {f.resolved_timestamps_ms.map(([start], idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => onJumpToMs(start)}
                        className="tabular-counter rounded bg-[#592CE5]/12 px-1.5 py-0.5 font-semibold text-[#592CE5]"
                      >
                        {formatClockMs(start)}
                      </button>
                    ))}
                    {f.exact_quote && (
                      <span className="italic text-[#100F1C]/75">
                        &ldquo;{f.exact_quote}&rdquo;
                      </span>
                    )}
                  </p>
                )}
                {f.suggested_drill && (
                  <p>
                    <span className="font-semibold">Try this: </span>
                    {f.suggested_drill}
                  </p>
                )}
                {f.uncertainty && (
                  <p className="text-[11px] text-[#100F1C]/60">Note: {f.uncertainty}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pitch Jury Q&A Panel */}
      {(config.scenario === "pitch" || config.roomMode === "jury") && (
        <div className="rounded-xl border border-[#100F1C]/12 bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#100F1C]">
                Pitch jury Q&amp;A (up to 3 questions)
              </h3>
              <p className="text-[11px] text-[#100F1C]/60">
                Investor, technical reviewer, and customer perspectives grounded in your transcript.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={loadingJury}
                onClick={() => runJury(false)}
                className="rounded-lg border border-[#100F1C]/20 px-3 py-1.5 text-xs font-semibold"
              >
                Local Q&amp;A
              </button>
              <button
                type="button"
                disabled={loadingJury || segments.length === 0}
                onClick={() => runJury(true)}
                className="rounded-lg bg-[#592CE5] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
              >
                {loadingJury ? "Generating..." : "Ask jury (consented)"}
              </button>
            </div>
          </div>

          {juryResult && (
            <div className="space-y-2.5">
              {juryResult.notice && (
                <p className="text-[11px] text-[#100F1C]/65">{juryResult.notice}</p>
              )}
              {juryResult.questions.map((q) => (
                <div
                  key={q.id}
                  className="rounded-lg border border-[#100F1C]/12 bg-[#FBF9FF] p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold uppercase tracking-wider text-[#592CE5]">
                      {q.perspective.replace("_", " ")}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        speakingQuestionId === q.id
                          ? stopNarration()
                          : speakQuestion(q.id, q.question)
                      }
                      className="inline-flex items-center gap-1 rounded border border-[#100F1C]/15 px-2 py-0.5 text-[11px] font-medium hover:bg-white"
                    >
                      {speakingQuestionId === q.id ? (
                        <>
                          <VolumeX className="h-3 w-3" /> Stop
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3 w-3" /> Speak
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-sm font-medium text-[#100F1C]">{q.question}</p>
                  {q.referenced_quote && (
                    <p className="text-[11px] text-[#100F1C]/65">
                      Grounded in: &ldquo;{q.referenced_quote}&rdquo;
                    </p>
                  )}
                  {q.missing_detail_note && (
                    <p className="text-[11px] text-amber-800">{q.missing_detail_note}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
