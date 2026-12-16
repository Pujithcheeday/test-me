"use client";

import React from "react";
import Link from "next/link";
import { Flame, Mic, Presentation, Scale, Sparkles, Timer, Volume2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PageReveal } from "@/components/animations/MotionPrimitives";
import { SurfaceCard } from "@/components/ui/SurfaceCard";

const DRILLS = [
  {
    id: "filler_elimination",
    title: "Filler Elimination (60s)",
    scenario: "table_topics",
    icon: Flame,
    badge: "1 min",
    goal: "Speak for 60 seconds on a concrete topic and replace every 'um' or 'like' with a clean silent beat.",
  },
  {
    id: "vocal_variety",
    title: "Vocal Projection & Contrast",
    scenario: "storytelling",
    icon: Volume2,
    badge: "5–7 min",
    goal: "Keep your middle story at the same projected energy as your opening hook and pause 1.5s at turning points.",
  },
  {
    id: "impromptu_topics",
    title: "Impromptu Table Topics",
    scenario: "table_topics",
    icon: Sparkles,
    badge: "1–2 min",
    goal: "State a clear thesis in the first 10 seconds, give one specific story, and land a clean closing line.",
  },
  {
    id: "time_management",
    title: "Exact Timing Window",
    scenario: "prepared_speech",
    icon: Timer,
    badge: "5 / 6 / 7",
    goal: "Finish cleanly between Green and Red without rushing your final call to action.",
  },
  {
    id: "pitch_challenge",
    title: "Investor Pitch & Jury Q&A",
    scenario: "pitch",
    icon: Presentation,
    badge: "3–5 min",
    goal: "State the pain, cite real traction numbers, and handle up to 3 grounded follow-up questions.",
  },
  {
    id: "evaluation_challenge",
    title: "Evaluation Contest Drill",
    scenario: "evaluation",
    icon: Scale,
    badge: "2–3 min",
    goal: "Deliver two specific commendations, two concrete recommendations, and explain why each matters to the audience.",
  },
];

export default function ArenaPage() {
  return (
    <AppShell>
      <PageReveal className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6">
        <div>
          <h1 className="font-display text-2xl font-semibold text-white">
            Personalized Practice Arena
          </h1>
          <p className="mt-1 text-sm text-[#A6AABD]">
            Targeted drills designed around common stage habits. Pick one skill to sharpen
            today.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {DRILLS.map((drill) => {
            const Icon = drill.icon;
            return (
              <SurfaceCard key={drill.id} interactive className="flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#7957FF]/20 text-[#B59BFF]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="rounded-full border border-[#56E6AD]/30 bg-[#56E6AD]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#56E6AD]">
                      {drill.badge}
                    </span>
                  </div>
                  <h2 className="text-base font-semibold text-white">{drill.title}</h2>
                  <p className="text-xs leading-relaxed text-[#A6AABD]">{drill.goal}</p>
                </div>

                <Link
                  href={`/practice?scenario=${drill.scenario}&goal=${encodeURIComponent(drill.goal)}`}
                  className="tm-btn-interactive inline-flex items-center justify-center gap-2 rounded-xl bg-[#202536] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7957FF]"
                >
                  <Mic className="h-3.5 w-3.5" />
                  Launch drill
                </Link>
              </SurfaceCard>
            );
          })}
        </div>
      </PageReveal>
    </AppShell>
  );
}
