"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  BookmarkPlus,
  Download,
  Printer,
  RefreshCw,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { formatClockMs } from "@/lib/clock";
import { downloadAudioBlob } from "@/lib/media";
import type {
  AnalysisResult,
  RehearsalConfig,
  RecordedTake,
  RetrySelection,
  TimestampedNote,
} from "@/lib/types";
import { WaveformPlayer } from "@/components/WaveformPlayer";
import { EvidenceTracksPanel } from "@/components/practice/EvidenceTracksPanel";
import { RubricAndCoachingPanel } from "@/components/practice/RubricAndCoachingPanel";
import { SpeechTimeline } from "@/visualizations/SpeechTimeline";
import { reanalyzeEditedTranscript } from "@/lib/api";
import type { TranscriptSegment } from "@/lib/types";

interface ReviewPanelProps {
  config: RehearsalConfig;
  primaryTake: RecordedTake;
  retryTake: RecordedTake | null;
  retrySelection: RetrySelection | null;
  notes: TimestampedNote[];
  onSeekRequest?: (ms: number) => void;
  onAddNote: (note: TimestampedNote) => void;
  onUpdateNote: (id: string, text: string) => void;
  onDeleteNote: (id: string) => void;
  onSelectRetryWindow: (selection: RetrySelection) => void;
  onStartRetry: (selection: RetrySelection) => void;
  onBackToSetup: () => void;
  onSaveFocusGoal: (nextDrill: string) => void;
  evidenceSlot?: React.ReactNode;
  coachingSlot?: React.ReactNode;
  analysisError?: string | null;
  onUpdateAnalysis?: (analysis: AnalysisResult) => void;
}

export function ReviewPanel({
  config,
  primaryTake,
  retryTake,
  retrySelection,
  notes,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
  onSelectRetryWindow,
  onStartRetry,
  onBackToSetup,
  onSaveFocusGoal,
  evidenceSlot,
  coachingSlot,
  analysisError,
  onUpdateAnalysis,
}: ReviewPanelProps) {
  const durationMs = Math.max(1000, primaryTake.durationMs);
  const defaultEndMs = Math.min(durationMs, 30000);

  const [windowStartMs, setWindowStartMs] = useState<number>(
    retrySelection?.startMs ?? 0
  );
  const [windowEndMs, setWindowEndMs] = useState<number>(
    retrySelection?.endMs ?? defaultEndMs
  );
  const [focusCueInput, setFocusCueInput] = useState<string>(
    retrySelection?.focusCue ??
      config.personalFocus ??
      "Repeat with steady projection and deliberate pauses."
  );
  const [seekMs, setSeekMs] = useState<number | null>(null);
  const [currentPlayMs, setCurrentPlayMs] = useState<number>(0);
  const [newNoteText, setNewNoteText] = useState("");
  const [nextDrillSaved, setNextDrillSaved] = useState(false);

  const clampedRange = useMemo<[number, number]>(() => {
    const minWindow = Math.min(15000, durationMs);
    const maxWindow = Math.min(60000, durationMs);
    const start = Math.max(0, Math.min(durationMs - minWindow, windowStartMs));
    let end = Math.max(start + minWindow, Math.min(durationMs, windowEndMs));
    if (end - start > maxWindow) {
      end = start + maxWindow;
    }
    return [start, end];
  }, [durationMs, windowStartMs, windowEndMs]);

  const selectedPassageText = useMemo(() => {
    const segs = primaryTake.analysis?.segments ?? [];
    const matching = segs.filter(
      (s) => s.end_ms >= clampedRange[0] && s.start_ms <= clampedRange[1]
    );
    if (matching.length > 0) {
      return matching.map((s) => s.text).join(" ");
    }
    if (config.scriptText.trim()) {
      return config.scriptText.slice(0, 260);
    }
    return "Selected rehearsal passage (add transcript or notes for text alignment).";
  }, [primaryTake.analysis?.segments, clampedRange, config.scriptText]);

  const primaryObservation = useMemo(() => {
    const acoustics = primaryTake.analysis?.acoustics;
    if (!acoustics) {
      return "Playback ready. Add timestamped notes below or mark a 15–60s section to retry.";
    }
    const open = acoustics.sections.find((s) => s.label === "opening");
    const mid = acoustics.sections.find((s) => s.label === "middle");
    if (
      open?.voiced_median_dbfs != null &&
      mid?.voiced_median_dbfs != null &&
      open.voiced_median_dbfs - mid.voiced_median_dbfs >= 5
    ) {
      return `Middle section averaged ${(open.voiced_median_dbfs - mid.voiced_median_dbfs).toFixed(1)} dB quieter than your opening. Replay the transition and retry.`;
    }
    if (acoustics.speaking_wpm != null) {
      return `Measured ${acoustics.speaking_wpm.toFixed(0)} WPM overall across ${formatClockMs(durationMs)}. Click any marker or segment to hear the evidence.`;
    }
    return `Completed ${formatClockMs(durationMs)} rehearsal. Review markers below and select one section to retry.`;
  }, [primaryTake.analysis, durationMs]);

  const handleJumpToMarker = (ms: number) => {
    // Jump ~2 seconds before marker for listening context
    const contextMs = Math.max(0, ms - 2000);
    setSeekMs(contextMs);
  };

  const handleAddTimestampNote = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newNoteText.trim();
    if (!trimmed) return;
    onAddNote({
      id: `note-${Date.now()}`,
      timeMs: currentPlayMs,
      text: trimmed,
    });
    setNewNoteText("");
  };

  const applyQuickSection = (part: "opening" | "middle" | "closing") => {
    const span = Math.min(30000, Math.max(15000, Math.round(durationMs / 3)));
    if (part === "opening") {
      setWindowStartMs(0);
      setWindowEndMs(Math.min(durationMs, span));
    } else if (part === "middle") {
      const start = Math.max(0, Math.round(durationMs / 2 - span / 2));
      setWindowStartMs(start);
      setWindowEndMs(Math.min(durationMs, start + span));
    } else {
      const start = Math.max(0, durationMs - span);
      setWindowStartMs(start);
      setWindowEndMs(durationMs);
    }
  };

  const handleLaunchRetry = () => {
    const selection: RetrySelection = {
      startMs: clampedRange[0],
      endMs: clampedRange[1],
      passageText: selectedPassageText,
      focusCue: focusCueInput.trim() || "Keep steady projection.",
    };
    onSelectRetryWindow(selection);
    onStartRetry(selection);
  };

  // Side-by-side normalized comparison metrics when retryTake exists
  const comparison = useMemo(() => {
    if (!retryTake) return null;
    const origWindowMs = Math.max(1000, clampedRange[1] - clampedRange[0]);
    const retryMs = Math.max(1000, retryTake.durationMs);
    const origWords =
      primaryTake.analysis?.segments
        .filter((s) => s.end_ms >= clampedRange[0] && s.start_ms <= clampedRange[1])
        .reduce((acc, s) => acc + s.text.split(/\s+/).filter(Boolean).length, 0) ?? 0;
    const retryWords =
      retryTake.analysis?.segments.reduce(
        (acc, s) => acc + s.text.split(/\s+/).filter(Boolean).length,
        0
      ) ?? 0;

    const origWpm = origWords > 0 ? Math.round((origWords / origWindowMs) * 60000) : null;
    const retryWpm = retryWords > 0 ? Math.round((retryWords / retryMs) * 60000) : null;

    const origText = selectedPassageText.toLowerCase().trim();
    const retryText =
      retryTake.analysis?.segments.map((s) => s.text).join(" ").toLowerCase().trim() ?? "";

    let transcriptDiffNotice: string | null = null;
    if (origText && retryText) {
      const a = new Set(origText.split(/\s+/));
      const b = new Set(retryText.split(/\s+/));
      let overlap = 0;
      for (const w of a) if (b.has(w)) overlap++;
      const jaccard = overlap / Math.max(1, new Set([...a, ...b]).size);
      if (jaccard < 0.35) {
        transcriptDiffNotice =
          "Substantial transcript difference detected between original window and retry take.";
      }
    }

    return {
      origWindowMs,
      retryMs,
      origWpm,
      retryWpm,
      transcriptDiffNotice,
    };
  }, [retryTake, clampedRange, primaryTake.analysis, selectedPassageText]);

  return (
    <div
      data-surface="light"
      className="min-h-[calc(100vh-57px)] bg-[#F6F3FF] text-[#100F1C]"
    >
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6">
        {/* Session-only privacy notice & Top summary row */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#100F1C]/12 bg-white px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToSetup}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#100F1C]/15 px-3 py-1.5 text-xs font-semibold hover:bg-[#100F1C]/5"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              New setup
            </button>
            {primaryTake.isSample && (
              <span className="rounded-full bg-[#592CE5]/12 px-2.5 py-1 text-xs font-semibold text-[#592CE5]">
                Sample rehearsal (synthetic)
              </span>
            )}
            <span className="text-xs text-[#100F1C]/70">
              Audio is session-only in memory — reloading clears unsaved audio.
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#100F1C]/20 px-3 py-1.5 text-xs font-semibold text-[#100F1C] hover:bg-[#100F1C]/5"
            >
              <Printer className="h-3.5 w-3.5" />
              Export PDF
            </button>
            {primaryTake.audioBlob && (
              <button
                type="button"
                onClick={() =>
                  downloadAudioBlob(primaryTake.audioBlob!, config.title || "test-me-take-1")
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#100F1C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#24182D]"
              >
                <Download className="h-3.5 w-3.5" />
                Download audio
              </button>
            )}
          </div>
        </div>

        {/* Top Row: Objective, Duration, One Observation */}
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-[#100F1C]/12 bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#100F1C]/55">
              Objective
            </p>
            <p className="mt-1 text-sm font-medium text-[#100F1C]">
              {config.objective || config.title || "Practice rehearsal"}
            </p>
          </div>
          <div className="rounded-xl border border-[#100F1C]/12 bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#100F1C]/55">
              Actual duration
            </p>
            <p className="tabular-counter mt-1 text-2xl font-semibold text-[#592CE5]">
              {formatClockMs(durationMs)}
            </p>
          </div>
          <div className="rounded-xl border border-[#100F1C]/12 bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#100F1C]/55">
              Key observation
            </p>
            <p className="mt-1 text-sm text-[#100F1C]/85">{primaryObservation}</p>
          </div>
        </div>

        {/* Main Workspace: Waveform + Timestamped Draft Notes */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8 space-y-5">
            <WaveformPlayer
              audioUrl={primaryTake.audioUrl}
              durationMs={durationMs}
              seekRequestMs={seekMs}
              selectionRangeMs={clampedRange}
              onTimeUpdateMs={setCurrentPlayMs}
              title={primaryTake.label}
            />

            {primaryTake.analysis && (
              <SpeechTimeline
                analysis={primaryTake.analysis}
                currentPlayMs={currentPlayMs}
                onSeekMs={handleJumpToMarker}
              />
            )}

            {/* Evidence tracks & transcript (Milestone B) */}
            {evidenceSlot ?? (
              <EvidenceTracksPanel
                analysis={primaryTake.analysis}
                framing={primaryTake.framing}
                onJumpToMs={handleJumpToMarker}
                onUpdateAnalysis={(updated) => onUpdateAnalysis?.(updated)}
                onReanalyzeTranscript={async (editedSegments: TranscriptSegment[]) => {
                  if (!primaryTake.analysis) return;
                  try {
                    const updated = await reanalyzeEditedTranscript({
                      sessionId: config.sessionId,
                      transcriptVersion: primaryTake.analysis.transcript_version,
                      segments: editedSegments,
                      durationMs: primaryTake.analysis.acoustics.duration_ms,
                      voicedDurationMs:
                        primaryTake.analysis.acoustics.voiced_duration_ms,
                    });
                    onUpdateAnalysis?.({
                      ...primaryTake.analysis,
                      transcript_version: updated.transcript_version,
                      segments: updated.segments,
                      disfluencies: updated.disfluencies,
                      transcription_notice: updated.transcription_notice,
                      acoustics: {
                        ...primaryTake.analysis.acoustics,
                        word_count: updated.acoustics.word_count,
                        speaking_wpm: updated.acoustics.speaking_wpm,
                        articulation_wpm: updated.acoustics.articulation_wpm,
                      },
                    });
                  } catch {
                    // Fallback local update when API offline
                    onUpdateAnalysis?.({
                      ...primaryTake.analysis,
                      transcript_version:
                        primaryTake.analysis.transcript_version + 1,
                      segments: editedSegments,
                    });
                  }
                }}
                analysisError={analysisError}
              />
            )}

            {/* Coaching & rubric feedback (Milestone C) */}
            {coachingSlot ?? (
              <RubricAndCoachingPanel
                config={config}
                analysis={primaryTake.analysis}
                onJumpToMs={handleJumpToMarker}
              />
            )}
          </div>

          {/* Right Column: Editable Timestamped Draft Notes + Focused Section Retry */}
          <div className="lg:col-span-4 space-y-5">
            <div className="rounded-xl border border-[#100F1C]/12 bg-white p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#100F1C]">
                  Timestamped notes
                </h2>
                <span className="tabular-counter text-xs text-[#100F1C]/60">
                  At {formatClockMs(currentPlayMs)}
                </span>
              </div>

              <form onSubmit={handleAddTimestampNote} className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={newNoteText}
                  onChange={(e) => setNewNoteText(e.target.value)}
                  placeholder="Note at current time..."
                  className="flex-1 rounded-lg border border-[#100F1C]/20 px-3 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#592CE5] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  Add
                </button>
              </form>

              <ul className="mt-3 max-h-60 space-y-2 overflow-y-auto">
                {notes.length === 0 ? (
                  <li className="text-xs text-[#100F1C]/55">
                    No notes yet. Click Play and add a timestamped observation.
                  </li>
                ) : (
                  notes.map((note) => (
                    <li
                      key={note.id}
                      className="flex items-start gap-2 rounded-lg border border-[#100F1C]/10 bg-[#FBF9FF] p-2"
                    >
                      <button
                        type="button"
                        onClick={() => handleJumpToMarker(note.timeMs)}
                        className="tabular-counter shrink-0 rounded bg-[#592CE5]/12 px-1.5 py-0.5 text-xs font-semibold text-[#592CE5] hover:bg-[#592CE5]/20"
                      >
                        {formatClockMs(note.timeMs)}
                      </button>
                      <input
                        type="text"
                        aria-label={`Edit note at ${formatClockMs(note.timeMs)}`}
                        value={note.text}
                        onChange={(e) => onUpdateNote(note.id, e.target.value)}
                        className="flex-1 bg-transparent text-xs text-[#100F1C] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => onDeleteNote(note.id)}
                        aria-label="Delete note"
                        className="text-[#100F1C]/45 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))
                )}
              </ul>
            </div>

            {/* Section Retry Control */}
            <div className="rounded-xl border border-[#592CE5]/30 bg-white p-4 shadow-xs">
              <h2 className="text-sm font-semibold text-[#100F1C]">
                Focused section retry (15–60s)
              </h2>
              <p className="mt-1 text-xs text-[#100F1C]/65">
                Pick a passage, set one focus cue, record a fresh take, and compare side by side.
              </p>

              <div className="mt-3 flex gap-1.5">
                {(["opening", "middle", "closing"] as const).map((part) => (
                  <button
                    key={part}
                    type="button"
                    onClick={() => applyQuickSection(part)}
                    className="flex-1 rounded-lg border border-[#100F1C]/15 py-1 text-xs font-medium capitalize hover:bg-[#592CE5]/10"
                  >
                    {part}
                  </button>
                ))}
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <label className="text-xs">
                  <span className="font-medium text-[#100F1C]/75">Start (sec)</span>
                  <input
                    type="number"
                    min={0}
                    max={Math.floor(durationMs / 1000)}
                    value={Math.floor(clampedRange[0] / 1000)}
                    onChange={(e) => setWindowStartMs(Number(e.target.value) * 1000)}
                    className="mt-1 w-full rounded-md border border-[#100F1C]/20 px-2 py-1 text-xs tabular-counter"
                  />
                </label>
                <label className="text-xs">
                  <span className="font-medium text-[#100F1C]/75">End (sec)</span>
                  <input
                    type="number"
                    min={1}
                    max={Math.ceil(durationMs / 1000)}
                    value={Math.ceil(clampedRange[1] / 1000)}
                    onChange={(e) => setWindowEndMs(Number(e.target.value) * 1000)}
                    className="mt-1 w-full rounded-md border border-[#100F1C]/20 px-2 py-1 text-xs tabular-counter"
                  />
                </label>
              </div>

              <div className="mt-3 rounded-lg bg-[#F6F3FF] p-2.5 text-xs text-[#100F1C]/80">
                <span className="font-semibold text-[#592CE5]">Passage: </span>
                {selectedPassageText}
              </div>

              <label className="mt-3 block text-xs">
                <span className="font-semibold text-[#100F1C]/80">Single drill cue</span>
                <input
                  type="text"
                  value={focusCueInput}
                  onChange={(e) => setFocusCueInput(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#100F1C]/20 px-2.5 py-1.5 text-xs"
                />
              </label>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleLaunchRetry}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#592CE5] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#4921C4]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry this passage
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSaveFocusGoal(focusCueInput);
                    setNextDrillSaved(true);
                  }}
                  className="rounded-xl border border-[#100F1C]/20 px-3 py-2 text-xs font-semibold hover:bg-[#100F1C]/5"
                >
                  {nextDrillSaved ? "Drill saved" : "Save next drill"}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Side-by-side comparison once a retry take has been recorded */}
        {retryTake && comparison && (
          <section
            aria-labelledby="retry-comparison-heading"
            className="rounded-2xl border border-[#592CE5]/35 bg-white p-5 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 id="retry-comparison-heading" className="text-base font-semibold text-[#100F1C]">
                  Side-by-side passage comparison
                </h2>
                <p className="text-xs text-[#100F1C]/65">
                  Normalized per-minute comparison · Both takes stay in memory until exit
                </p>
              </div>
              {retryTake.audioBlob && (
                <button
                  type="button"
                  onClick={() =>
                    downloadAudioBlob(retryTake.audioBlob!, `${config.title || "retry"}-take-2`)
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#100F1C]/20 px-3 py-1.5 text-xs font-semibold hover:bg-[#100F1C]/5"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download retry take
                </button>
              )}
            </div>

            {comparison.transcriptDiffNotice && (
              <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                {comparison.transcriptDiffNotice}
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2 rounded-xl border border-[#100F1C]/12 bg-[#FBF9FF] p-3.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>
                    Take 1 window ({formatClockMs(clampedRange[0])} –{" "}
                    {formatClockMs(clampedRange[1])})
                  </span>
                  <span className="tabular-counter text-[#592CE5]">
                    {formatClockMs(comparison.origWindowMs)}
                    {comparison.origWpm ? ` · ~${comparison.origWpm} WPM` : ""}
                  </span>
                </div>
                <WaveformPlayer
                  audioUrl={primaryTake.audioUrl}
                  durationMs={durationMs}
                  seekRequestMs={clampedRange[0]}
                  selectionRangeMs={clampedRange}
                  title="Original window"
                />
              </div>

              <div className="space-y-2 rounded-xl border border-[#592CE5]/30 bg-[#FBF9FF] p-3.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>Retry take</span>
                  <span className="tabular-counter text-[#592CE5]">
                    {formatClockMs(comparison.retryMs)}
                    {comparison.retryWpm ? ` · ~${comparison.retryWpm} WPM` : ""}
                  </span>
                </div>
                <WaveformPlayer
                  audioUrl={retryTake.audioUrl}
                  durationMs={retryTake.durationMs}
                  title="Retry take"
                />
              </div>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={handleLaunchRetry}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#D5FA73] px-4 py-2 text-xs font-semibold text-[#100F1C] hover:brightness-95"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Record another retry
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
