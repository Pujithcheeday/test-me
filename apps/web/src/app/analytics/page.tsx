"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Printer, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PageReveal } from "@/components/animations/MotionPrimitives";
import { SurfaceCard } from "@/components/ui/SurfaceCard";
import { ComparisonChart } from "@/visualizations/ComparisonChart";
import { SpeechTimeline } from "@/visualizations/SpeechTimeline";
import { buildSampleAnalysis } from "@/lib/sample-rehearsal";
import { formatClockMs } from "@/lib/clock";
import {
  clearRealSessionSummaries,
  loadRealSessionSummaries,
  type RealSessionSummary,
} from "@/lib/academy-storage";

export default function AnalyticsPage() {
  const [sessions, setSessions] = useState<RealSessionSummary[]>([]);
  const sampleAnalysis = buildSampleAnalysis();

  useEffect(() => {
    setSessions(loadRealSessionSummaries());
  }, []);

  return (
    <AppShell>
      <PageReveal className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-semibold text-white">
              Speech Analytics Workspace
            </h1>
            <p className="mt-1 text-sm text-[#A6AABD]">
              Real recorded session comparisons and interactive acoustic timeline inspection.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#F8F9FC]/15 bg-[#171B27] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#202536]"
            >
              <Printer className="h-3.5 w-3.5" />
              Export PDF / Print
            </button>
            {sessions.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  clearRealSessionSummaries();
                  setSessions([]);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#FF647C]/30 px-3 py-2 text-xs font-semibold text-[#FF647C] hover:bg-[#FF647C]/10"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear local log
              </button>
            )}
          </div>
        </div>

        <SurfaceCard className="space-y-3">
          <h2 className="text-sm font-semibold text-white">
            Your recorded attempts ({sessions.length})
          </h2>
          <ComparisonChart sessions={sessions} />

          {sessions.length > 0 && (
            <div className="overflow-x-auto pt-2">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#F8F9FC]/10 text-[#A6AABD]">
                    <th className="py-2">Session</th>
                    <th className="py-2">Duration</th>
                    <th className="py-2">WPM</th>
                    <th className="py-2">Pauses</th>
                    <th className="py-2">Fillers</th>
                    <th className="py-2">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((s) => (
                    <tr key={s.id} className="border-b border-[#F8F9FC]/5">
                      <td className="py-2 font-medium text-white">{s.title}</td>
                      <td className="py-2 tabular-counter">{formatClockMs(s.durationMs)}</td>
                      <td className="py-2 tabular-counter">
                        {s.speakingWpm != null ? `${s.speakingWpm}` : "—"}
                      </td>
                      <td className="py-2 tabular-counter">{s.pauseCount ?? "—"}</td>
                      <td className="py-2 tabular-counter">{s.fillerCount ?? "—"}</td>
                      <td className="py-2 text-[#A6AABD]">
                        {s.createdAtIso.slice(0, 10)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SurfaceCard>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#F5C879]">
              Explicitly labelled synthetic sample timeline (reference walkthrough)
            </span>
            <Link href="/practice?sample=1" className="text-xs text-[#52D6FF] hover:underline">
              Open interactive sample audio
            </Link>
          </div>
          <SpeechTimeline analysis={sampleAnalysis} />
        </div>
      </PageReveal>
    </AppShell>
  );
}
