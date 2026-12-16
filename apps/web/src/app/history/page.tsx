"use client";

import React from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { useAppSettings } from "@/components/SettingsProvider";

export default function HistoryPage() {
  const { savedFocus, clearSavedFocus } = useAppSettings();
  const cloudHistoryEnabled = process.env.NEXT_PUBLIC_ENABLE_HISTORY === "true";

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-white">Practice history</h1>
          <p className="mt-1 text-sm text-[#EADFFF]/75">
            Audio and video stay ephemeral by default. Only your last non-audio focus note is
            kept locally unless you opt in to cloud history.
          </p>
        </div>

        <section className="rounded-2xl border border-[#EADFFF]/15 bg-[#24182D]/70 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Local focus memory</h2>
            {savedFocus && (
              <button
                type="button"
                onClick={clearSavedFocus}
                className="text-xs font-medium text-[#FF867F] hover:underline"
              >
                Clear saved focus
              </button>
            )}
          </div>
          {savedFocus ? (
            <div className="rounded-xl border border-[#EADFFF]/12 bg-[#100F1C]/60 p-4 text-sm">
              <p className="font-semibold text-white">{savedFocus.lastTitle}</p>
              <p className="mt-1 text-[#EADFFF]/80">
                Goal: {savedFocus.lastObjective || "None specified"}
              </p>
              {savedFocus.lastNextDrill && (
                <p className="mt-1 text-[#D5FA73]">
                  Next drill: {savedFocus.lastNextDrill}
                </p>
              )}
              <div className="mt-3">
                <Link
                  href={`/practice?scenario=${savedFocus.lastScenario}`}
                  className="inline-flex rounded-lg bg-[#592CE5] px-3.5 py-1.5 text-xs font-semibold text-white"
                >
                  Resume drill
                </Link>
              </div>
            </div>
          ) : (
            <p className="text-sm text-[#EADFFF]/65">
              No local rehearsal focus saved yet. Complete a practice session or try the{" "}
              <Link href="/practice?sample=1" className="text-[#D5FA73] underline">
                synthetic sample rehearsal
              </Link>
              .
            </p>
          )}
        </section>

        <section className="rounded-2xl border border-[#EADFFF]/15 bg-[#24182D]/50 p-5 space-y-2">
          <h2 className="text-base font-semibold text-white">
            Optional cloud history (Supabase)
          </h2>
          <p className="text-sm text-[#EADFFF]/75">
            Status:{" "}
            <span className="font-semibold text-[#D5FA73]">
              {cloudHistoryEnabled ? "Enabled (opt-in)" : "Disabled (local-only mode)"}
            </span>
          </p>
          <p className="text-xs text-[#EADFFF]/65">
            When enabled with your own Supabase project, only consented metric summaries and
            selected text are stored under owner-scoped Row Level Security. Camera frames and
            raw recordings are never uploaded to public buckets.
          </p>
        </section>
      </div>
    </AppShell>
  );
}
