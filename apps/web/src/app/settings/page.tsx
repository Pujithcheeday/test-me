"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useAppSettings } from "@/components/SettingsProvider";
import type { AppPreferences } from "@/lib/types";

interface ApiHealth {
  status: string;
  ffmpeg_available: boolean;
  faster_whisper_available: boolean;
  cuda_available: boolean;
  transcribe_device: string;
  transcribe_model: string;
  cloud_coaching_ready: boolean;
  cloud_voice_ready: boolean;
  history_enabled: boolean;
}

export default function SettingsPage() {
  const { prefs, updatePrefs } = useAppSettings();
  const [apiHealth, setApiHealth] = useState<ApiHealth | null>(null);
  const [apiOffline, setApiOffline] = useState(false);

  const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

  useEffect(() => {
    let cancelled = false;
    fetch(`${apiBase}/api/health`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("unhealthy"))))
      .then((data: ApiHealth) => {
        if (!cancelled) {
          setApiHealth(data);
          setApiOffline(false);
        }
      })
      .catch(() => {
        if (!cancelled) setApiOffline(true);
      });
    return () => {
      cancelled = true;
    };
  }, [apiBase]);

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-white">Studio settings</h1>
          <p className="mt-1 text-sm text-[#EADFFF]/75">
            Accessibility, privacy defaults, and local Windows capture guidance.
          </p>
        </div>

        <section className="rounded-2xl border border-[#EADFFF]/15 bg-[#24182D]/70 p-5 space-y-4">
          <h2 className="text-base font-semibold text-white">Accessibility & devices</h2>

          <label className="flex items-center justify-between gap-4 text-sm">
            <span>
              <span className="font-medium text-white">Audio-only default</span>
              <span className="block text-xs text-[#EADFFF]/65">
                Start new sessions with camera off.
              </span>
            </span>
            <input
              type="checkbox"
              checked={prefs.audioOnlyDefault}
              onChange={(e) => updatePrefs({ audioOnlyDefault: e.target.checked })}
              className="h-4 w-4 accent-[#D5FA73]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 text-sm">
            <span>
              <span className="font-medium text-white">Reduced motion</span>
              <span className="block text-xs text-[#EADFFF]/65">
                Disables stage transitions and audience movement.
              </span>
            </span>
            <input
              type="checkbox"
              checked={prefs.reducedMotion}
              onChange={(e) => updatePrefs({ reducedMotion: e.target.checked })}
              className="h-4 w-4 accent-[#D5FA73]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 text-sm">
            <span>
              <span className="font-medium text-white">High contrast borders</span>
              <span className="block text-xs text-[#EADFFF]/65">
                Increases contrast on buttons, panels, and focus outlines.
              </span>
            </span>
            <input
              type="checkbox"
              checked={prefs.highContrast}
              onChange={(e) => updatePrefs({ highContrast: e.target.checked })}
              className="h-4 w-4 accent-[#D5FA73]"
            />
          </label>

          <div className="flex items-center justify-between gap-4 text-sm">
            <span>
              <span className="font-medium text-white">Stage graphics quality</span>
              <span className="block text-xs text-[#EADFFF]/65">
                Use SVG-only if your laptop lacks WebGL or is on battery saver.
              </span>
            </span>
            <select
              aria-label="Stage graphics quality"
              value={prefs.qualityTier}
              onChange={(e) =>
                updatePrefs({
                  qualityTier: e.target.value as AppPreferences["qualityTier"],
                })
              }
              className="rounded-lg border border-[#EADFFF]/20 bg-[#100F1C] px-3 py-1.5 text-xs text-white"
            >
              <option value="auto">Auto (adaptive)</option>
              <option value="60fps">60 fps target</option>
              <option value="30fps">30 fps battery saver</option>
              <option value="svg_only">SVG theatre only</option>
            </select>
          </div>
        </section>

        <section className="rounded-2xl border border-[#EADFFF]/15 bg-[#24182D]/70 p-5 space-y-2">
          <h2 className="text-base font-semibold text-white">
            Local Python companion status
          </h2>
          {apiHealth ? (
            <dl className="grid gap-2 text-xs sm:grid-cols-2">
              <div className="rounded-lg bg-[#100F1C]/60 p-3">
                <dt className="text-[#EADFFF]/60">API status</dt>
                <dd className="mt-0.5 font-semibold text-[#D5FA73]">Connected ({apiBase})</dd>
              </div>
              <div className="rounded-lg bg-[#100F1C]/60 p-3">
                <dt className="text-[#EADFFF]/60">Transcription engine</dt>
                <dd className="mt-0.5 font-semibold text-white">
                  {apiHealth.faster_whisper_available
                    ? `faster-whisper (${apiHealth.transcribe_model} · ${apiHealth.transcribe_device})`
                    : "Unavailable (check API setup)"}
                </dd>
              </div>
              <div className="rounded-lg bg-[#100F1C]/60 p-3">
                <dt className="text-[#EADFFF]/60">FFmpeg decoder</dt>
                <dd className="mt-0.5 font-semibold text-white">
                  {apiHealth.ffmpeg_available ? "Available" : "Missing"}
                </dd>
              </div>
              <div className="rounded-lg bg-[#100F1C]/60 p-3">
                <dt className="text-[#EADFFF]/60">Optional cloud providers</dt>
                <dd className="mt-0.5 font-semibold text-white">
                  Coaching: {apiHealth.cloud_coaching_ready ? "Ready" : "Off"} · Voice:{" "}
                  {apiHealth.cloud_voice_ready ? "Ready" : "Off"}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="text-xs text-[#EADFFF]/70">
              {apiOffline
                ? `Local companion API not reachable at ${apiBase}. Rehearsal recording, playback, notes, and section retry still work offline in your browser.`
                : "Checking local companion API..."}
            </p>
          )}
        </section>

        <section className="rounded-2xl border border-[#EADFFF]/15 bg-[#24182D]/50 p-5 space-y-2 text-xs text-[#EADFFF]/80">
          <h2 className="text-base font-semibold text-white">
            Windows Chrome & Edge setup tips
          </h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>
              Access the app on <code>http://localhost:3000</code> or <code>https://</code> so
              microphone permissions are allowed.
            </li>
            <li>
              In Windows Settings → Privacy & security → Microphone, verify desktop apps and
              Chrome/Edge are permitted.
            </li>
            <li>
              If voice clips when standing close, turn down Windows Input Volume to 75–85% or
              step back to speaking distance before Sound Check.
            </li>
          </ul>
        </section>
      </div>
    </AppShell>
  );
}
