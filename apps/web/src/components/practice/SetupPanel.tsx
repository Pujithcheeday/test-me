"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Mic,
  Volume2,
} from "lucide-react";
import {
  SCENARIO_PRESETS,
  type AudiencePreset,
  type LanguageCode,
  type RehearsalConfig,
  type RoomMode,
  type ScenarioId,
  type TimerDisplayMode,
  type VenueType,
} from "@/lib/types";
import type { SetupStep } from "@/lib/session-machine";
import { formatClockSec } from "@/lib/clock";
import { computeAudioMeterSnapshot, stopAllMediaTracks } from "@/lib/media";

interface SetupPanelProps {
  step: SetupStep;
  config: RehearsalConfig;
  onStepChange: (step: SetupStep) => void;
  onConfigChange: (patch: Partial<RehearsalConfig>) => void;
  onStartRehearsal: () => void;
  onStartSample: () => void;
  extraPurposeSlot?: React.ReactNode;
}

const STEPS: Array<{ id: SetupStep; label: string }> = [
  { id: "purpose", label: "Purpose" },
  { id: "room", label: "Room" },
  { id: "sound_check", label: "Sound check" },
];

export function SetupPanel({
  step,
  config,
  onStepChange,
  onConfigChange,
  onStartRehearsal,
  onStartSample,
  extraPurposeSlot,
}: SetupPanelProps) {
  const [micState, setMicState] = useState<
    "idle" | "checking" | "ready" | "denied" | "error"
  >("idle");
  const [micError, setMicError] = useState<string>("");
  const [meterLevel, setMeterLevel] = useState<number>(0);
  const [meterDbfs, setMeterDbfs] = useState<number>(-90);
  const [clippingWarn, setClippingWarn] = useState(false);
  const [silenceWarn, setSilenceWarn] = useState(false);

  const previewStreamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  // Stop sound check preview devices cleanly whenever leaving sound_check or unmounting
  useEffect(() => {
    if (step !== "sound_check") {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      stopAllMediaTracks(previewStreamRef.current);
      previewStreamRef.current = null;
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      setMicState("idle");
      return;
    }

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      stopAllMediaTracks(previewStreamRef.current);
      previewStreamRef.current = null;
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, [step]);

  const runSoundCheck = async () => {
    setMicState("checking");
    setMicError("");
    stopAllMediaTracks(previewStreamRef.current);
    previewStreamRef.current = null;

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setMicState("error");
      setMicError(
        "Browser media capture is unavailable. Use Chrome or Edge on localhost or HTTPS."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: !config.audioOnly
          ? { width: { ideal: 640 }, height: { ideal: 360 }, facingMode: "user" }
          : false,
      });

      previewStreamRef.current = stream;
      if (videoRef.current && !config.audioOnly) {
        videoRef.current.srcObject = stream;
      }

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        source.connect(analyser);
        const buffer = new Float32Array(analyser.fftSize);
        let silentFrames = 0;

        const tick = () => {
          analyser.getFloatTimeDomainData(buffer);
          const snap = computeAudioMeterSnapshot(buffer);
          const pct = Math.min(100, Math.max(0, Math.round((snap.relativeDbfs + 60) * 1.66)));
          setMeterLevel(pct);
          setMeterDbfs(Math.round(snap.relativeDbfs));
          if (snap.clipping) setClippingWarn(true);
          if (snap.silent) {
            silentFrames += 1;
            if (silentFrames > 45) setSilenceWarn(true);
          } else {
            silentFrames = 0;
            setSilenceWarn(false);
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      }

      setMicState("ready");
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setMicState("denied");
        setMicError(
          "Microphone or camera permission was denied. Allow access in the browser address bar, or switch to Audio-only if camera is blocked."
        );
      } else {
        setMicState("error");
        setMicError(
          err instanceof Error
            ? err.message
            : "Could not access microphone. Check Windows Sound privacy settings."
        );
      }
    }
  };

  const applyScenarioPreset = (scenarioId: ScenarioId) => {
    const preset = SCENARIO_PRESETS.find((p) => p.id === scenarioId);
    if (!preset) return;
    onConfigChange({
      scenario: preset.id,
      thresholds: { ...preset.defaultThresholds },
      roomMode: preset.defaultRoom,
      venue: preset.defaultVenue,
      objective: config.objective || preset.sampleObjective,
    });
  };

  const handleStartClick = () => {
    // Release sound-check preview tracks before LiveRoom acquires fresh session stream
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    stopAllMediaTracks(previewStreamRef.current);
    previewStreamRef.current = null;
    onStartRehearsal();
  };

  return (
    <div
      data-surface="light"
      className="flex h-full flex-col rounded-2xl border border-[#EADFFF]/20 bg-[#FBF9FF] p-5 text-[#100F1C] shadow-lg"
    >
      {/* Stepper */}
      <div className="mb-5 flex items-center justify-between gap-2 border-b border-[#100F1C]/10 pb-3">
        <div className="flex items-center gap-1.5" role="tablist" aria-label="Setup steps">
          {STEPS.map((s, idx) => {
            const active = s.id === step;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onStepChange(s.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-[#592CE5] text-white"
                    : "text-[#100F1C]/70 hover:bg-[#100F1C]/5"
                }`}
              >
                {idx + 1}. {s.label}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={onStartSample}
          className="text-xs font-semibold text-[#592CE5] underline-offset-2 hover:underline"
        >
          Sample rehearsal
        </button>
      </div>

      {/* Step Content */}
      <div className="flex-1 space-y-4 overflow-y-auto pr-1">
        {step === "purpose" && (
          <>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#100F1C]/70">
                Scenario (editable practice presets)
              </label>
              <select
                aria-label="Scenario preset"
                value={config.scenario}
                onChange={(e) => applyScenarioPreset(e.target.value as ScenarioId)}
                className="mt-1.5 w-full rounded-lg border border-[#100F1C]/20 bg-white px-3 py-2 text-sm font-medium text-[#100F1C]"
              >
                {SCENARIO_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({formatClockSec(p.defaultThresholds.greenSec)} /{" "}
                    {formatClockSec(p.defaultThresholds.amberSec)} /{" "}
                    {formatClockSec(p.defaultThresholds.redSec)})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#100F1C]/80">
                  Speech or pitch title
                </label>
                <input
                  type="text"
                  value={config.title}
                  onChange={(e) => onConfigChange({ title: e.target.value })}
                  placeholder="e.g. Club Icebreaker / Seed Pitch"
                  className="mt-1 w-full rounded-lg border border-[#100F1C]/20 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#100F1C]/80">
                  Language
                </label>
                <select
                  aria-label="Language"
                  value={config.language}
                  onChange={(e) =>
                    onConfigChange({ language: e.target.value as LanguageCode })
                  }
                  className="mt-1 w-full rounded-lg border border-[#100F1C]/20 bg-white px-3 py-2 text-sm"
                >
                  <option value="en">English (General)</option>
                  <option value="en-IN">English (Indian English)</option>
                  <option value="hi">Hindi (Experimental)</option>
                  <option value="te">Telugu (Experimental)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#100F1C]/80">
                Single practice goal
              </label>
              <textarea
                rows={2}
                value={config.objective}
                onChange={(e) => onConfigChange({ objective: e.target.value })}
                placeholder="Keep the energy of my opening through the final story and finish with a clear request."
                className="mt-1 w-full rounded-lg border border-[#100F1C]/20 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#100F1C]/80">
                  Audience
                </label>
                <input
                  type="text"
                  value={config.audienceLabel}
                  onChange={(e) => onConfigChange({ audienceLabel: e.target.value })}
                  placeholder="e.g. Toastmasters club / Seed investors"
                  className="mt-1 w-full rounded-lg border border-[#100F1C]/20 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#100F1C]/80">
                  Personal focus cue
                </label>
                <input
                  type="text"
                  value={config.personalFocus}
                  onChange={(e) => onConfigChange({ personalFocus: e.target.value })}
                  placeholder="e.g. Hold 2s pause after hook"
                  className="mt-1 w-full rounded-lg border border-[#100F1C]/20 bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>

            {/* Editable timing signals */}
            <div className="rounded-xl border border-[#100F1C]/12 bg-white p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#100F1C]">
                  Timing cues (seconds)
                </span>
                <span className="text-[11px] text-[#100F1C]/60">
                  Practice cues only · not official contest judging
                </span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2">
                <label className="block text-xs">
                  <span className="font-medium text-emerald-700">Green (s)</span>
                  <input
                    type="number"
                    min={10}
                    max={3600}
                    value={config.thresholds.greenSec}
                    onChange={(e) =>
                      onConfigChange({
                        thresholds: {
                          ...config.thresholds,
                          greenSec: Math.max(10, Number(e.target.value) || 60),
                        },
                      })
                    }
                    className="mt-1 w-full rounded-md border border-[#100F1C]/20 px-2 py-1 text-sm tabular-counter"
                  />
                </label>
                <label className="block text-xs">
                  <span className="font-medium text-amber-700">Amber (s)</span>
                  <input
                    type="number"
                    min={15}
                    max={3600}
                    value={config.thresholds.amberSec}
                    onChange={(e) =>
                      onConfigChange({
                        thresholds: {
                          ...config.thresholds,
                          amberSec: Math.max(15, Number(e.target.value) || 90),
                        },
                      })
                    }
                    className="mt-1 w-full rounded-md border border-[#100F1C]/20 px-2 py-1 text-sm tabular-counter"
                  />
                </label>
                <label className="block text-xs">
                  <span className="font-medium text-rose-700">Red (s)</span>
                  <input
                    type="number"
                    min={20}
                    max={3600}
                    value={config.thresholds.redSec}
                    onChange={(e) =>
                      onConfigChange({
                        thresholds: {
                          ...config.thresholds,
                          redSec: Math.max(20, Number(e.target.value) || 120),
                        },
                      })
                    }
                    className="mt-1 w-full rounded-md border border-[#100F1C]/20 px-2 py-1 text-sm tabular-counter"
                  />
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#100F1C]/80">
                Optional script, outline, or pitch text
              </label>
              <textarea
                rows={3}
                value={config.scriptText}
                onChange={(e) => onConfigChange({ scriptText: e.target.value })}
                placeholder="Paste your outline, opening lines, or bullet cues (optional)..."
                className="mt-1 w-full rounded-lg border border-[#100F1C]/20 bg-white px-3 py-2 text-sm"
              />
            </div>

            {extraPurposeSlot}
          </>
        )}

        {step === "room" && (
          <>
            <div>
              <span className="block text-xs font-semibold uppercase tracking-wider text-[#100F1C]/70">
                Room perspective
              </span>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(["mirror", "audience", "jury"] as RoomMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onConfigChange({ roomMode: mode })}
                    className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold capitalize transition-colors ${
                      config.roomMode === mode
                        ? "border-[#592CE5] bg-[#592CE5] text-white"
                        : "border-[#100F1C]/15 bg-white text-[#100F1C] hover:bg-[#100F1C]/5"
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold uppercase tracking-wider text-[#100F1C]/70">
                Venue geometry
              </span>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "meeting_room", label: "Meeting (3)" },
                    { id: "boardroom", label: "Boardroom (12)" },
                    { id: "auditorium", label: "Auditorium (40)" },
                  ] as Array<{ id: VenueType; label: string }>
                ).map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onConfigChange({ venue: v.id })}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                      config.venue === v.id
                        ? "border-[#592CE5] bg-[#592CE5]/12 text-[#592CE5]"
                        : "border-[#100F1C]/15 bg-white text-[#100F1C]"
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#100F1C]/80">
                  Simulated audience preset
                </label>
                <select
                  aria-label="Audience simulation preset"
                  value={config.audiencePreset}
                  onChange={(e) =>
                    onConfigChange({ audiencePreset: e.target.value as AudiencePreset })
                  }
                  className="mt-1 w-full rounded-lg border border-[#100F1C]/20 bg-white px-3 py-2 text-sm"
                >
                  <option value="calm">Calm</option>
                  <option value="neutral">Neutral</option>
                  <option value="challenging">Challenging</option>
                </select>
                <p className="mt-1 text-[11px] text-[#100F1C]/60">
                  Simulated motion only; never measures real audience emotion.
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#100F1C]/80">
                  Timer display & size
                </label>
                <div className="mt-1 flex gap-2">
                  <select
                    aria-label="Timer display mode"
                    value={config.timerDisplayMode}
                    onChange={(e) =>
                      onConfigChange({
                        timerDisplayMode: e.target.value as TimerDisplayMode,
                      })
                    }
                    className="flex-1 rounded-lg border border-[#100F1C]/20 bg-white px-2.5 py-2 text-sm"
                  >
                    <option value="elapsed">Elapsed</option>
                    <option value="remaining">Remaining</option>
                    <option value="hidden">Hidden</option>
                  </select>
                  <select
                    aria-label="Timer font size"
                    value={config.timerFontPx}
                    onChange={(e) =>
                      onConfigChange({
                        timerFontPx: Number(e.target.value) as 64 | 80 | 96,
                      })
                    }
                    className="rounded-lg border border-[#100F1C]/20 bg-white px-2.5 py-2 text-sm"
                  >
                    <option value={64}>64px</option>
                    <option value={80}>80px</option>
                    <option value={96}>96px</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="space-y-2.5 rounded-xl border border-[#100F1C]/12 bg-white p-3.5 text-sm">
              <label className="flex items-center justify-between gap-2">
                <span>
                  <span className="font-medium">Audio-only mode (camera off)</span>
                  <span className="block text-xs text-[#100F1C]/60">
                    Rehearse without webcam capture.
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={config.audioOnly}
                  onChange={(e) => onConfigChange({ audioOnly: e.target.checked })}
                  className="h-4 w-4 accent-[#592CE5]"
                />
              </label>

              <label className="flex items-center justify-between gap-2">
                <span>
                  <span className="font-medium">Competition mode</span>
                  <span className="block text-xs text-[#100F1C]/60">
                    Hides all coaching hints until after you stop.
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={config.competitionMode}
                  onChange={(e) =>
                    onConfigChange({
                      competitionMode: e.target.checked,
                      liveCoachingEnabled: e.target.checked
                        ? false
                        : config.liveCoachingEnabled,
                    })
                  }
                  className="h-4 w-4 accent-[#592CE5]"
                />
              </label>

              <label className="flex items-center justify-between gap-2">
                <span>
                  <span className="font-medium">Simulated distractions</span>
                  <span className="block text-xs text-[#100F1C]/60">
                    Disabled by default; adds occasional hand-raise cues.
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={config.distractionsEnabled}
                  onChange={(e) =>
                    onConfigChange({ distractionsEnabled: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#592CE5]"
                />
              </label>
            </div>
          </>
        )}

        {step === "sound_check" && (
          <>
            <div className="rounded-xl border border-[#100F1C]/12 bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Mic className="h-4 w-4 text-[#592CE5]" />
                  <span className="text-sm font-semibold">Microphone & framing check</span>
                </div>
                <button
                  type="button"
                  onClick={runSoundCheck}
                  className="rounded-lg bg-[#592CE5] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4921C4]"
                >
                  {micState === "ready" ? "Re-check devices" : "Test microphone"}
                </button>
              </div>

              {/* Level meter */}
              <div className="mt-3">
                <div className="flex justify-between text-xs text-[#100F1C]/70 mb-1">
                  <span>Input level</span>
                  <span className="tabular-counter">
                    {micState === "ready" ? `${meterDbfs} dBFS (relative)` : "Not active"}
                  </span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-[#100F1C]/10">
                  <div
                    className={`h-full transition-all duration-75 ${
                      clippingWarn ? "bg-rose-500" : "bg-[#592CE5]"
                    }`}
                    style={{ width: `${meterLevel}%` }}
                  />
                </div>
              </div>

              {clippingWarn && (
                <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-rose-700">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Peak clipping detected. Step slightly back or lower Windows mic gain.
                </p>
              )}
              {silenceWarn && micState === "ready" && (
                <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-amber-700">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Input is very quiet. Speak a test sentence at rehearsal distance.
                </p>
              )}
              {micState === "ready" && !silenceWarn && !clippingWarn && (
                <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Microphone signal looks clean.
                </p>
              )}
              {micError && (
                <div className="mt-2 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
                  {micError}
                </div>
              )}
            </div>

            {/* Ephemeral camera framing preview */}
            <div className="rounded-xl border border-[#100F1C]/12 bg-white p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                  {config.audioOnly ? (
                    <CameraOff className="h-3.5 w-3.5 text-[#100F1C]/60" />
                  ) : (
                    <Camera className="h-3.5 w-3.5 text-[#592CE5]" />
                  )}
                  {config.audioOnly ? "Camera off (Audio-only mode)" : "Suggested standing frame"}
                </span>
                <button
                  type="button"
                  onClick={() => onConfigChange({ audioOnly: !config.audioOnly })}
                  className="text-xs font-medium text-[#592CE5] hover:underline"
                >
                  {config.audioOnly ? "Enable camera" : "Switch to audio-only"}
                </button>
              </div>
              {!config.audioOnly ? (
                <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-[#100F1C]">
                  <video
                    ref={videoRef}
                    autoPlay
                    muted
                    playsInline
                    className={`h-full w-full object-cover ${
                      config.roomMode === "mirror" ? "scale-x-[-1]" : ""
                    }`}
                  />
                  {/* Framing guide overlay */}
                  <div className="pointer-events-none absolute inset-4 rounded-lg border border-dashed border-[#EADFFF]/40" />
                </div>
              ) : (
                <p className="text-xs text-[#100F1C]/65">
                  No camera stream will be opened. You do not need to look at a lens.
                </p>
              )}
            </div>

            {/* Countdown options */}
            <div className="space-y-2 rounded-xl border border-[#100F1C]/12 bg-white p-3 text-sm">
              <label className="flex items-center justify-between">
                <span className="font-medium">10-second walk-back countdown</span>
                <input
                  type="checkbox"
                  checked={config.countdownEnabled}
                  onChange={(e) => onConfigChange({ countdownEnabled: e.target.checked })}
                  className="h-4 w-4 accent-[#592CE5]"
                />
              </label>
              {config.countdownEnabled && (
                <label className="flex items-center justify-between text-xs text-[#100F1C]/75">
                  <span className="inline-flex items-center gap-1.5">
                    <Volume2 className="h-3.5 w-3.5" />
                    Audible walk-back cues
                  </span>
                  <input
                    type="checkbox"
                    checked={config.countdownCuesAudible}
                    onChange={(e) =>
                      onConfigChange({ countdownCuesAudible: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#592CE5]"
                  />
                </label>
              )}
            </div>
          </>
        )}
      </div>

      {/* Footer navigation */}
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#100F1C]/10 pt-3">
        {step === "purpose" ? (
          <span className="text-xs text-[#100F1C]/60">Step 1 of 3</span>
        ) : (
          <button
            type="button"
            onClick={() =>
              onStepChange(step === "sound_check" ? "room" : "purpose")
            }
            className="inline-flex items-center gap-1 rounded-lg border border-[#100F1C]/20 px-3 py-2 text-xs font-semibold hover:bg-[#100F1C]/5"
          >
            <ChevronLeft className="h-4 w-4" />
            Back
          </button>
        )}

        {step !== "sound_check" ? (
          <button
            type="button"
            onClick={() =>
              onStepChange(step === "purpose" ? "room" : "sound_check")
            }
            className="inline-flex items-center gap-1 rounded-xl bg-[#592CE5] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#4921C4]"
          >
            Next: {step === "purpose" ? "Room" : "Sound check"}
            <ChevronRight className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleStartClick}
            className="inline-flex items-center gap-2 rounded-xl bg-[#D5FA73] px-5 py-2.5 text-sm font-semibold text-[#100F1C] hover:brightness-95"
          >
            Start rehearsal
          </button>
        )}
      </div>
    </div>
  );
}
