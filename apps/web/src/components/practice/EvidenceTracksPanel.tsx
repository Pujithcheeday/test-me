"use client";

import React, { useState } from "react";
import { AlertCircle, Check, Edit3, Eye, RotateCw, Table2 } from "lucide-react";
import { formatClockMs } from "@/lib/clock";
import type { AnalysisResult, FramingSummary, TranscriptSegment } from "@/lib/types";

interface EvidenceTracksPanelProps {
  analysis: AnalysisResult | null;
  framing: FramingSummary | null;
  onJumpToMs: (ms: number) => void;
  onUpdateAnalysis: (updated: AnalysisResult) => void;
  onReanalyzeTranscript: (segments: TranscriptSegment[]) => Promise<void>;
  analysisError?: string | null;
}

export function EvidenceTracksPanel({
  analysis,
  framing,
  onJumpToMs,
  onUpdateAnalysis,
  onReanalyzeTranscript,
  analysisError,
}: EvidenceTracksPanelProps) {
  const [editingTranscript, setEditingTranscript] = useState(false);
  const [draftSegments, setDraftSegments] = useState<TranscriptSegment[]>([]);
  const [reanalyzing, setReanalyzing] = useState(false);
  const [showTextAlternative, setShowTextAlternative] = useState(false);

  if (!analysis) {
    return (
      <div className="rounded-xl border border-[#100F1C]/12 bg-white p-4 text-sm text-[#100F1C]/75">
        <p className="font-semibold text-[#100F1C]">
          Acoustic & transcript evidence unavailable
        </p>
        <p className="mt-1 text-xs text-[#100F1C]/65">
          {analysisError ||
            "Run the local Python companion API to transcribe locally and extract loudness, pitch, pause, and pacing tracks."}
        </p>
      </div>
    );
  }

  const { acoustics, disfluencies, segments } = analysis;
  const activeDisfluencies = disfluencies.filter((d) => !d.dismissed);

  const startEditing = () => {
    setDraftSegments(segments.map((s) => ({ ...s })));
    setEditingTranscript(true);
  };

  const handleSaveTranscriptEdits = async () => {
    setReanalyzing(true);
    try {
      await onReanalyzeTranscript(draftSegments);
      setEditingTranscript(false);
    } finally {
      setReanalyzing(false);
    }
  };

  const toggleDismissDisfluency = (id: string) => {
    onUpdateAnalysis({
      ...analysis,
      disfluencies: disfluencies.map((d) =>
        d.id === id ? { ...d, dismissed: !d.dismissed } : d
      ),
    });
  };

  // Build SVG polyline points for loudness track
  const loudnessPoints = acoustics.loudness_track;
  const maxTime = Math.max(1, acoustics.duration_ms);
  const polylinePts = loudnessPoints
    .map((pt) => {
      const x = (pt.time_ms / maxTime) * 600;
      const clampedDb = Math.max(-60, Math.min(0, pt.relative_dbfs));
      const y = 78 - ((clampedDb + 60) / 60) * 68;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div className="space-y-5">
      {analysis.transcription_notice && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{analysis.transcription_notice}</span>
        </div>
      )}

      {/* Measured Acoustic Metrics Strip */}
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#100F1C]/12 bg-white p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#100F1C]/55">
            Speaking pace (measured)
          </p>
          <p className="tabular-counter mt-1 text-xl font-semibold text-[#100F1C]">
            {acoustics.speaking_wpm != null ? `${acoustics.speaking_wpm} WPM` : "Unavailable"}
          </p>
          <p className="mt-0.5 text-[11px] text-[#100F1C]/60">
            {acoustics.articulation_wpm != null
              ? `Articulation: ${acoustics.articulation_wpm} WPM`
              : acoustics.wpm_unstable_reason || "Words / elapsed min"}
          </p>
        </div>

        <div className="rounded-xl border border-[#100F1C]/12 bg-white p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#100F1C]/55">
            Pitch (voiced Hz)
          </p>
          <p className="tabular-counter mt-1 text-xl font-semibold text-[#100F1C]">
            {acoustics.pitch.median_hz != null
              ? `${acoustics.pitch.median_hz} Hz`
              : "Unavailable"}
          </p>
          <p className="mt-0.5 text-[11px] text-[#100F1C]/60">
            {acoustics.pitch.p10_hz != null && acoustics.pitch.p90_hz != null
              ? `10th–90th: ${acoustics.pitch.p10_hz}–${acoustics.pitch.p90_hz} Hz`
              : "Insufficient voiced frames"}
          </p>
        </div>

        <div className="rounded-xl border border-[#100F1C]/12 bg-white p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#100F1C]/55">
            Internal pauses
          </p>
          <p className="tabular-counter mt-1 text-xl font-semibold text-[#100F1C]">
            {acoustics.pauses.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#100F1C]/60">
            Excludes opening & trailing silence
          </p>
        </div>

        <div className="rounded-xl border border-[#100F1C]/12 bg-white p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#100F1C]/55">
            Framing (local)
          </p>
          <p className="mt-1 text-sm font-semibold text-[#100F1C]">
            {framing ? framing.gestureActivityLabel : "Camera off"}
          </p>
          <p className="mt-0.5 text-[11px] text-[#100F1C]/60">
            {framing && framing.sampleCount > 0
              ? `Centered ${framing.centeredPct}% · Coverage ${framing.coveragePct}%`
              : framing?.unavailableReason || "Missing data never lowers score"}
          </p>
        </div>
      </div>

      {/* Loudness Track & Estimated Thirds */}
      <div className="rounded-xl border border-[#100F1C]/12 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-sm font-semibold text-[#100F1C]">
              Relative loudness (dBFS) & section thirds (estimated)
            </h3>
            <p className="text-[11px] text-[#100F1C]/60">
              Click a point or section to hear it. Relative dBFS only (depends on mic distance).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowTextAlternative((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#100F1C]/15 px-2.5 py-1 text-xs font-medium hover:bg-[#100F1C]/5"
          >
            <Table2 className="h-3.5 w-3.5" />
            {showTextAlternative ? "Chart view" : "Text table"}
          </button>
        </div>

        {!showTextAlternative && loudnessPoints.length > 1 ? (
          <svg
            viewBox="0 0 600 90"
            className="w-full h-24 rounded-lg bg-[#100F1C]"
            role="img"
            aria-label="Relative loudness in dBFS over rehearsal duration"
          >
            <line x1="0" y1="45" x2="600" y2="45" stroke="#EADFFF" strokeOpacity="0.15" />
            <polyline
              fill="none"
              stroke="#D5FA73"
              strokeWidth="2.2"
              points={polylinePts}
            />
            {acoustics.pauses.map((p) => {
              const x = (p.start_ms / maxTime) * 600;
              const w = Math.max(4, ((p.end_ms - p.start_ms) / maxTime) * 600);
              return (
                <rect
                  key={p.id}
                  x={x}
                  y={6}
                  width={w}
                  height={78}
                  fill="#FF867F"
                  fillOpacity="0.28"
                  className="cursor-pointer"
                  tabIndex={0}
                  role="button"
                  aria-label={`Jump to pause at ${formatClockMs(p.start_ms)}`}
                  onClick={() => onJumpToMs(p.start_ms)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onJumpToMs(p.start_ms);
                    }
                  }}
                />
              );
            })}
          </svg>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#100F1C]/10 text-[#100F1C]/60">
                  <th className="py-1.5">Time</th>
                  <th className="py-1.5">Relative dBFS</th>
                  <th className="py-1.5">Action</th>
                </tr>
              </thead>
              <tbody>
                {loudnessPoints.slice(0, 12).map((pt) => (
                  <tr key={pt.time_ms} className="border-b border-[#100F1C]/5">
                    <td className="py-1 tabular-counter">{formatClockMs(pt.time_ms)}</td>
                    <td className="py-1 tabular-counter">{pt.relative_dbfs} dBFS</td>
                    <td className="py-1">
                      <button
                        type="button"
                        onClick={() => onJumpToMs(pt.time_ms)}
                        className="text-[#592CE5] font-semibold hover:underline"
                      >
                        Play context
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Section comparison cards */}
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {acoustics.sections.map((sec) => (
            <button
              key={sec.label}
              type="button"
              onClick={() => onJumpToMs(sec.start_ms)}
              className="rounded-lg border border-[#100F1C]/12 bg-[#FBF9FF] p-2.5 text-left hover:border-[#592CE5]"
            >
              <div className="flex items-center justify-between text-xs font-semibold capitalize">
                <span>{sec.label} (est.)</span>
                <span className="tabular-counter text-[#592CE5]">
                  {formatClockMs(sec.start_ms)}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#100F1C]/75 tabular-counter">
                Median:{" "}
                {sec.voiced_median_dbfs != null ? `${sec.voiced_median_dbfs} dBFS` : "—"} ·
                Pauses: {sec.pause_count}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Candidate Disfluencies & Pauses */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-[#100F1C]/12 bg-white p-4">
          <h3 className="text-sm font-semibold text-[#100F1C]">
            Filler & repetition candidates ({activeDisfluencies.length} active)
          </h3>
          <p className="mt-0.5 text-[11px] text-[#100F1C]/60">
            Speech models may omit disfluencies; zero detections does not guarantee zero fillers.
            Dismiss meaningful uses of &ldquo;like&rdquo; or &ldquo;so&rdquo;.
          </p>
          <ul className="mt-3 space-y-2 max-h-48 overflow-y-auto">
            {disfluencies.length === 0 ? (
              <li className="text-xs text-[#100F1C]/55">No candidate markers detected.</li>
            ) : (
              disfluencies.map((d) => (
                <li
                  key={d.id}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                    d.dismissed
                      ? "border-[#100F1C]/10 bg-[#100F1C]/5 opacity-60"
                      : "border-[#100F1C]/12 bg-[#FBF9FF]"
                  }`}
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => onJumpToMs(d.start_ms)}
                      className="tabular-counter font-semibold text-[#592CE5] hover:underline mr-2"
                    >
                      {formatClockMs(d.start_ms)}
                    </button>
                    <span className="font-semibold">&ldquo;{d.phrase}&rdquo;</span>{" "}
                    <span className="text-[#100F1C]/65">({d.category.replace("_", " ")})</span>
                    <p className="text-[11px] text-[#100F1C]/65">{d.context}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleDismissDisfluency(d.id)}
                    className="shrink-0 rounded border border-[#100F1C]/20 px-2 py-1 text-[11px] font-medium hover:bg-white"
                  >
                    {d.dismissed ? "Restore" : "Dismiss"}
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>

        <div className="rounded-xl border border-[#100F1C]/12 bg-white p-4">
          <h3 className="text-sm font-semibold text-[#100F1C]">
            Internal pauses ({acoustics.pauses.length})
          </h3>
          <p className="mt-0.5 text-[11px] text-[#100F1C]/60">
            Pauses can be powerful and intentional. Click any pause to hear the beat around it.
          </p>
          <ul className="mt-3 space-y-2 max-h-48 overflow-y-auto">
            {acoustics.pauses.length === 0 ? (
              <li className="text-xs text-[#100F1C]/55">No pauses ≥ 450 ms detected.</li>
            ) : (
              acoustics.pauses.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between rounded-lg border border-[#100F1C]/12 bg-[#FBF9FF] px-3 py-2 text-xs"
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => onJumpToMs(p.start_ms)}
                      className="tabular-counter font-semibold text-[#592CE5] hover:underline mr-2"
                    >
                      {formatClockMs(p.start_ms)}
                    </button>
                    <span className="tabular-counter font-medium">
                      {(p.duration_ms / 1000).toFixed(1)}s
                    </span>
                    <span className="ml-2 text-[#100F1C]/65">
                      {p.classification === "extended_pause"
                        ? "Extended pause"
                        : "Rhetorical candidate"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onJumpToMs(p.start_ms)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#592CE5]"
                  >
                    <Eye className="h-3 w-3" />
                    Hear
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      </div>

      {/* Synchronized Editable Transcript */}
      <div className="rounded-xl border border-[#100F1C]/12 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-sm font-semibold text-[#100F1C]">
              Transcript (v{analysis.transcript_version})
            </h3>
            <p className="text-[11px] text-[#100F1C]/60">
              Click any timestamp to replay. Fix transcription mistakes before requesting AI
              rubric coaching.
            </p>
          </div>
          {!editingTranscript ? (
            <button
              type="button"
              onClick={startEditing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#100F1C]/20 px-3 py-1.5 text-xs font-semibold hover:bg-[#100F1C]/5"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit transcript
            </button>
          ) : (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditingTranscript(false)}
                className="rounded-lg border border-[#100F1C]/20 px-3 py-1.5 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={reanalyzing}
                onClick={handleSaveTranscriptEdits}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#592CE5] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
              >
                {reanalyzing ? (
                  <RotateCw className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                Re-analyze edited text
              </button>
            </div>
          )}
        </div>

        {segments.length === 0 ? (
          <p className="text-xs text-[#100F1C]/60">
            No transcript segments returned for this take.
          </p>
        ) : editingTranscript ? (
          <div className="space-y-2">
            {draftSegments.map((seg, idx) => (
              <div key={seg.id} className="flex items-start gap-2">
                <span className="tabular-counter mt-2 text-xs font-semibold text-[#592CE5]">
                  {formatClockMs(seg.start_ms)}
                </span>
                <textarea
                  rows={2}
                  value={seg.text}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraftSegments((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, text: val } : item
                      )
                    );
                  }}
                  className="flex-1 rounded-lg border border-[#100F1C]/20 px-3 py-1.5 text-xs"
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {segments.map((seg) => (
              <div
                key={seg.id}
                className="flex items-start gap-2.5 rounded-lg p-2 hover:bg-[#F6F3FF]"
              >
                <button
                  type="button"
                  onClick={() => onJumpToMs(seg.start_ms)}
                  className="tabular-counter shrink-0 rounded bg-[#592CE5]/12 px-2 py-0.5 text-xs font-semibold text-[#592CE5] hover:bg-[#592CE5]/20"
                >
                  {formatClockMs(seg.start_ms)}
                </button>
                <p className="text-sm leading-relaxed text-[#100F1C]">
                  {seg.text}
                  {seg.low_confidence && (
                    <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                      Low confidence — verify
                    </span>
                  )}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
