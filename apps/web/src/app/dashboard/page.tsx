"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Clock, Flame, Mic, Play, Sparkles, Target } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAppSettings } from "@/components/SettingsProvider";
import { StageViewport } from "@/components/StageViewport";
import { AnimatedCounter, PageReveal } from "@/components/animations/MotionPrimitives";
import { SurfaceCard } from "@/components/ui/SurfaceCard";
import { ComparisonChart } from "@/visualizations/ComparisonChart";
import {
  computeDashboardStats,
  loadRealSessionSummaries,
  type RealSessionSummary,
} from "@/lib/academy-storage";

export default function DashboardPage() {
  const { prefs, savedFocus } = useAppSettings();
  const [sessions, setSessions] = useState<RealSessionSummary[]>([]);

  useEffect(() => {
    setSessions(loadRealSessionSummaries());
  }, []);

  const stats = useMemo(() => computeDashboardStats(sessions), [sessions]);
  const totalMinutes = Math.round(stats.totalDurationMs / 60000);

  return (
    <AppShell>
      <PageReveal className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6">
        {/* Personalized Hero + Live 3D Auditorium Preview */}
        <section className="grid gap-6 lg:grid-cols-12 lg:items-center">
          <SurfaceCard elevated className="lg:col-span-5 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#52D6FF]/30 bg-[#52D6FF]/10 px-3 py-1 text-xs font-medium text-[#52D6FF]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Virtual Speaking Academy</span>
            </div>

            <div>
              <h1 className="font-display text-3xl font-semibold tracking-tight text-white">
                Ready to own the stage?
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[#A6AABD]">
                Step back from your laptop, rehearse under stage lighting, and refine one
                concrete passage each session.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/practice"
                className="tm-btn-interactive inline-flex items-center gap-2 rounded-xl bg-[#7957FF] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#6A45F5]"
              >
                <Mic className="h-4 w-4" />
                Start Practice
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/practice?sample=1"
                className="tm-btn-interactive inline-flex items-center gap-2 rounded-xl border border-[#F8F9FC]/15 bg-[#171B27] px-4 py-2.5 text-sm font-medium text-[#F8F9FC] hover:bg-[#202536]"
              >
                <Play className="h-4 w-4 text-[#56E6AD]" />
                Explore Demo
              </Link>
            </div>

            {savedFocus && (
              <div className="rounded-xl border border-[#56E6AD]/30 bg-[#10131D] p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#56E6AD]">
                      Continue previous rehearsal
                    </p>
                    <p className="mt-1 text-sm font-medium text-white">
                      {savedFocus.lastTitle}
                    </p>
                    <p className="mt-0.5 text-xs text-[#A6AABD]">
                      {savedFocus.lastNextDrill || savedFocus.lastObjective}
                    </p>
                  </div>
                  <Link
                    href={`/practice?scenario=${savedFocus.lastScenario}`}
                    className="shrink-0 rounded-lg bg-[#56E6AD] px-3 py-1.5 text-xs font-semibold text-[#080A10]"
                  >
                    Resume
                  </Link>
                </div>
              </div>
            )}
          </SurfaceCard>

          <div className="lg:col-span-7 aspect-[16/9] w-full">
            <StageViewport
              venue="auditorium"
              roomMode="audience"
              audiencePreset="neutral"
              qualityTier={prefs.qualityTier}
              reducedMotion={prefs.reducedMotion}
              cursorParallax
            />
          </div>
        </section>

        {/* Real Stored Session Counters (never fabricated) */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SurfaceCard interactive>
            <div className="flex items-center justify-between text-xs text-[#A6AABD]">
              <span>Total practice time</span>
              <Clock className="h-4 w-4 text-[#52D6FF]" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-white">
              <AnimatedCounter value={totalMinutes} suffix=" min" />
            </p>
            <p className="mt-1 text-[11px] text-[#A6AABD]">
              Measured across completed local sessions
            </p>
          </SurfaceCard>

          <SurfaceCard interactive>
            <div className="flex items-center justify-between text-xs text-[#A6AABD]">
              <span>Completed rehearsals</span>
              <Mic className="h-4 w-4 text-[#7957FF]" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-white">
              <AnimatedCounter value={stats.completedCount} />
            </p>
            <p className="mt-1 text-[11px] text-[#A6AABD]">
              Samples excluded from personal metrics
            </p>
          </SurfaceCard>

          <SurfaceCard interactive>
            <div className="flex items-center justify-between text-xs text-[#A6AABD]">
              <span>Average speaking pace</span>
              <Target className="h-4 w-4 text-[#56E6AD]" />
            </div>
            <p className="tabular-counter mt-2 text-2xl font-semibold text-white">
              {stats.avgWpm != null ? `${stats.avgWpm} WPM` : "—"}
            </p>
            <p className="mt-1 text-[11px] text-[#A6AABD]">
              {stats.avgWpm != null
                ? "From transcribed local takes"
                : "Available after first analyzed speech"}
            </p>
          </SurfaceCard>

          <SurfaceCard interactive>
            <div className="flex items-center justify-between text-xs text-[#A6AABD]">
              <span>Practice streak</span>
              <Flame className="h-4 w-4 text-[#F5C879]" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-white">
              <AnimatedCounter value={stats.streakDays} suffix=" d" />
            </p>
            <p className="mt-1 text-[11px] text-[#A6AABD]">Consecutive days rehearsed</p>
          </SurfaceCard>
        </section>

        {/* Activity Heatmap + Real Trend Comparison */}
        <section className="grid gap-6 lg:grid-cols-12">
          <SurfaceCard className="lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">
                14-day practice activity
              </h2>
              <span className="text-[11px] text-[#A6AABD]">Local session log</span>
            </div>
            <div className="grid grid-cols-7 gap-2">
              {stats.dayCounts.map((day) => {
                const intensity =
                  day.count === 0
                    ? "bg-[#202536]"
                    : day.count === 1
                      ? "bg-[#7957FF]/55"
                      : "bg-[#56E6AD]";
                return (
                  <div
                    key={day.date}
                    title={`${day.date}: ${day.count} rehearsal(s), ${day.minutes} min`}
                    className={`aspect-square rounded-lg border border-[#F8F9FC]/10 ${intensity} flex items-center justify-center text-[10px] tabular-counter text-white/80`}
                  >
                    {day.count > 0 ? day.count : ""}
                  </div>
                );
              })}
            </div>
            {sessions.length === 0 && (
              <p className="text-xs leading-relaxed text-[#A6AABD]">
                No personal rehearsals recorded yet. Click{" "}
                <Link href="/practice" className="text-[#52D6FF] underline">
                  Start Practice
                </Link>{" "}
                to record your first speech, or inspect the{" "}
                <Link href="/stages" className="text-[#B59BFF] underline">
                  Virtual Stages
                </Link>
                .
              </p>
            )}
          </SurfaceCard>

          <SurfaceCard className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">
                Pace & pause trend across attempts
              </h2>
              <Link href="/analytics" className="text-xs font-medium text-[#52D6FF] hover:underline">
                Open analytics workspace
              </Link>
            </div>
            <ComparisonChart sessions={sessions} />
          </SurfaceCard>
        </section>
      </PageReveal>
    </AppShell>
  );
}
