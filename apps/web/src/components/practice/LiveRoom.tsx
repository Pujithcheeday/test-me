"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  BookmarkPlus,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Square,
} from "lucide-react";
import {
  evaluateTimingBand,
  formatClockMs,
  MonotonicClock,
  type TimingBand,
} from "@/lib/clock";
import {
  computeAudioMeterSnapshot,
  detectSupportedAudioMimeType,
  playCountdownTone,
  stopAllMediaTracks,
} from "@/lib/media";
import type {
  FramingSummary,
  RehearsalConfig,
  RecordedTake,
  TimestampedNote,
} from "@/lib/types";
import { TheatreStageSvg } from "@/components/TheatreStageSvg";

interface LiveRoomProps {
  config: RehearsalConfig;
  isCountdown: boolean;
  countdownSec: number;
  isPaused: boolean;
  isRetry: boolean;
  notes: TimestampedNote[];
  retryFocusCue?: string;
  onTickCountdown: () => void;
  onPause: () => void;
  onResume: () => void;
  onAddNote: (note: TimestampedNote) => void;
  onFinish: (take: RecordedTake) => void;
  onCancelToSetup: () => void;
  stageRenderer?: (props: {
    timingBand: TimingBand;
    elapsedSec: number;
  }) => React.ReactNode;
}

const BAND_META: Record<
  TimingBand,
  { label: string; shape: string; bg: string; text: string }
> = {
  pre_green: {
    label: "Under time",
    shape: "●",
    bg: "bg-[#592CE5]/25 border-[#592CE5]",
    text: "text-[#EADFFF]",
  },
  green: {
    label: "Green — On pace",
    shape: "▲",
    bg: "bg-[#D5FA73]/20 border-[#D5FA73]",
    text: "text-[#D5FA73]",
  },
  amber: {
    label: "Amber — Wrap up soon",
    shape: "◆",
    bg: "bg-amber-500/20 border-amber-400",
    text: "text-amber-300",
  },
  red: {
    label: "Red — Overtime",
    shape: "■",
    bg: "bg-[#FF867F]/25 border-[#FF867F]",
    text: "text-[#FF867F]",
  },
};

export function LiveRoom({
  config,
  isCountdown,
  countdownSec,
  isPaused,
  isRetry,
  notes,
  retryFocusCue,
  onTickCountdown,
  onPause,
  onResume,
  onAddNote,
  onFinish,
  onCancelToSetup,
  stageRenderer,
}: LiveRoomProps) {
  const clockRef = useRef<MonotonicClock>(new MonotonicClock());
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const mimeTypeRef = useRef<string>("");
  const audioCtxRef = useRef<AudioContext | null>(null);
  const mirrorVideoRef = useRef<HTMLVideoElement | null>(null);
  const meterBarRef = useRef<HTMLDivElement | null>(null);
  const roomContainerRef = useRef<HTMLDivElement | null>(null);

  const [displayMs, setDisplayMs] = useState(0);
  const [showNotes, setShowNotes] = useState(false);
  const [hideSelf, setHideSelf] = useState(config.audioOnly);
  const [noteInput, setNoteInput] = useState("");
  const [mediaWarning, setMediaWarning] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Countdown timer effect
  useEffect(() => {
    if (!isCountdown) return;
    if (config.countdownCuesAudible) {
      playCountdownTone(countdownSec <= 1 ? "start" : "tick");
    }
    const timer = setTimeout(() => {
      onTickCountdown();
    }, 1000);
    return () => clearTimeout(timer);
  }, [isCountdown, countdownSec, config.countdownCuesAudible, onTickCountdown]);

  const cleanupDevices = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      try {
        recorderRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
    recorderRef.current = null;
    stopAllMediaTracks(streamRef.current);
    streamRef.current = null;
    if (mirrorVideoRef.current) {
      mirrorVideoRef.current.srcObject = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  }, []);

  // Acquire recording stream once live session begins
  useEffect(() => {
    if (isCountdown) return;

    let cancelled = false;
    clockRef.current.reset();
    clockRef.current.start();
    chunksRef.current = [];

    async function startCapture() {
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        setMediaWarning(
          "Recording API unavailable in this browser context; running timer-only rehearsal."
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

        if (cancelled) {
          stopAllMediaTracks(stream);
          return;
        }

        streamRef.current = stream;
        if (mirrorVideoRef.current && !config.audioOnly) {
          mirrorVideoRef.current.srcObject = stream;
        }

        // Audio-only recorder (we never persist video)
        const audioOnlyStream = new MediaStream(stream.getAudioTracks());
        const mimeType = detectSupportedAudioMimeType();
        mimeTypeRef.current = mimeType;

        if (typeof MediaRecorder !== "undefined") {
          const recorder = mimeType
            ? new MediaRecorder(audioOnlyStream, { mimeType })
            : new MediaRecorder(audioOnlyStream);
          recorder.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) {
              chunksRef.current.push(ev.data);
            }
          };
          recorder.start(500);
          recorderRef.current = recorder;
        }

        // Meter updates via direct DOM style mutation (outside React render loop)
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(audioOnlyStream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 512;
          src.connect(analyser);
          const buf = new Float32Array(analyser.fftSize);
          const updateMeter = () => {
            if (cancelled || !audioCtxRef.current) return;
            analyser.getFloatTimeDomainData(buf);
            const snap = computeAudioMeterSnapshot(buf);
            const pct = Math.min(100, Math.max(2, Math.round((snap.relativeDbfs + 60) * 1.66)));
            if (meterBarRef.current) {
              meterBarRef.current.style.width = `${pct}%`;
            }
            requestAnimationFrame(updateMeter);
          };
          requestAnimationFrame(updateMeter);
        }
      } catch {
        setMediaWarning(
          "Microphone unavailable or denied; continuing with monotonic timer rehearsal."
        );
      }
    }

    void startCapture();

    return () => {
      cancelled = true;
      cleanupDevices();
    };
  }, [isCountdown, config.audioOnly, cleanupDevices]);

  // Pause / resume clock + MediaRecorder
  useEffect(() => {
    if (isCountdown) return;
    if (isPaused) {
      clockRef.current.pause();
      if (recorderRef.current?.state === "recording") {
        try {
          recorderRef.current.pause();
        } catch {
          // Ignore pause unsupported
        }
      }
    } else {
      clockRef.current.resume();
      if (recorderRef.current?.state === "paused") {
        try {
          recorderRef.current.resume();
        } catch {
          // Ignore resume unsupported
        }
      }
    }
  }, [isPaused, isCountdown]);

  // Display timer refresh at ~5Hz (clock itself stays exact via performance.now())
  useEffect(() => {
    if (isCountdown) return;
    const id = setInterval(() => {
      setDisplayMs(clockRef.current.elapsedMs());
    }, 200);
    return () => clearInterval(id);
  }, [isCountdown]);

  // Track fullscreen changes (Escape exits fullscreen without discarding attempt)
  useEffect(() => {
    const handleFs = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", handleFs);
    return () => document.removeEventListener("fullscreenchange", handleFs);
  }, []);

  const handleEndRehearsal = useCallback(async () => {
    const finalMs = clockRef.current.stop();

    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // Ignore fullscreen exit failure
      }
    }

    const recorder = recorderRef.current;
    let blob: Blob | null = null;
    if (recorder && recorder.state !== "inactive") {
      blob = await new Promise<Blob | null>((resolve) => {
        const timeout = setTimeout(() => {
          resolve(
            chunksRef.current.length > 0
              ? new Blob(chunksRef.current, {
                  type: mimeTypeRef.current || "audio/webm",
                })
              : null
          );
        }, 1200);
        recorder.onstop = () => {
          clearTimeout(timeout);
          resolve(
            chunksRef.current.length > 0
              ? new Blob(chunksRef.current, {
                  type: mimeTypeRef.current || recorder.mimeType || "audio/webm",
                })
              : null
          );
        };
        try {
          recorder.stop();
        } catch {
          clearTimeout(timeout);
          resolve(null);
        }
      });
    }

    cleanupDevices();

    const url = blob ? URL.createObjectURL(blob) : null;
    const framing: FramingSummary | null = config.audioOnly
      ? {
          sampleCount: 0,
          coveragePct: 0,
          centeredPct: 0,
          swayEvents: 0,
          gestureActivityLabel: "Camera off",
          unavailableReason: "Audio-only rehearsal",
        }
      : null;

    onFinish({
      id: isRetry ? `retry-${Date.now()}` : `take-${Date.now()}`,
      label: isRetry ? "Retry take" : "Take 1",
      isSample: false,
      audioBlob: blob,
      audioUrl: url,
      mimeType: blob?.type ?? "",
      durationMs: Math.max(1000, finalMs),
      createdAtIso: new Date().toISOString(),
      analysis: null,
      framing,
    });
  }, [cleanupDevices, config.audioOnly, isRetry, onFinish]);

  // Keyboard shortcuts: Space pauses/resumes outside inputs
  useEffect(() => {
    if (isCountdown) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if (isInput) return;
      if (e.code === "Space") {
        e.preventDefault();
        if (isPaused) onResume();
        else onPause();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isCountdown, isPaused, onPause, onResume]);

  const toggleFullscreen = async () => {
    if (!roomContainerRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await roomContainerRef.current.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen optional; rehearsal continues normally
    }
  };

  const handleQuickNote = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = noteInput.trim();
    if (!trimmed) return;
    onAddNote({
      id: `note-${Date.now()}`,
      timeMs: clockRef.current.elapsedMs(),
      text: trimmed,
    });
    setNoteInput("");
  };

  const elapsedSec = Math.floor(displayMs / 1000);
  const timingBand = evaluateTimingBand(
    elapsedSec,
    config.thresholds.greenSec,
    config.thresholds.amberSec,
    config.thresholds.redSec
  );
  const bandMeta = BAND_META[timingBand];

  const remainingMs = Math.max(0, config.thresholds.redSec * 1000 - displayMs);
  const shownClock =
    config.timerDisplayMode === "remaining"
      ? formatClockMs(remainingMs)
      : formatClockMs(displayMs);

  if (isCountdown) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#100F1C] p-6 text-center text-[#EADFFF]">
        <p className="text-sm uppercase tracking-widest text-[#EADFFF]/70">
          Step back to your speaking spot
        </p>
        <div className="tabular-counter mt-4 text-8xl font-semibold text-[#D5FA73]">
          {countdownSec}
        </div>
        <p className="mt-4 max-w-md text-sm text-[#EADFFF]/75">
          Goal: {config.objective || "Deliver clearly from your first sentence."}
        </p>
        <div className="mt-8 flex gap-3">
          <button
            type="button"
            onClick={() => {
              // Skip remaining countdown immediately
              for (let i = 0; i < countdownSec; i++) onTickCountdown();
            }}
            className="rounded-xl bg-[#592CE5] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#4921C4]"
          >
            Start now
          </button>
          <button
            type="button"
            onClick={onCancelToSetup}
            className="rounded-xl border border-[#EADFFF]/25 px-4 py-2.5 text-sm text-[#EADFFF] hover:bg-[#24182D]"
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={roomContainerRef}
      className="fixed inset-0 z-40 flex flex-col bg-[#100F1C] text-[#EADFFF]"
    >
      {/* Top control bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EADFFF]/12 bg-[#141122] px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#FF867F]/40 bg-[#FF867F]/15 px-3 py-1 text-xs font-medium text-[#FF867F]">
            <span className="h-2 w-2 rounded-full bg-[#FF867F]" />
            {isPaused ? "Paused" : isRetry ? "Retry take" : "Recording audio"}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${bandMeta.bg} ${bandMeta.text}`}
          >
            <span aria-hidden="true">{bandMeta.shape}</span>
            <span>{bandMeta.label}</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Tiny mic meter */}
          <div className="hidden sm:flex items-center gap-2 rounded-lg border border-[#EADFFF]/15 bg-[#100F1C] px-2.5 py-1.5">
            <span className="text-[11px] text-[#EADFFF]/65">Mic</span>
            <div className="h-2 w-16 overflow-hidden rounded-full bg-[#EADFFF]/15">
              <div
                ref={meterBarRef}
                className="h-full bg-[#D5FA73] transition-all duration-75"
                style={{ width: "8%" }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setHideSelf((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#EADFFF]/20 px-3 py-1.5 text-xs font-medium hover:bg-[#24182D]"
          >
            {hideSelf ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            {hideSelf ? "Show self" : "Hide self"}
          </button>

          <button
            type="button"
            onClick={() => setShowNotes((v) => !v)}
            className="rounded-lg border border-[#EADFFF]/20 px-3 py-1.5 text-xs font-medium hover:bg-[#24182D]"
          >
            {showNotes ? "Hide notes" : "Notes"}
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            className="rounded-lg border border-[#EADFFF]/20 p-1.5 hover:bg-[#24182D]"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {mediaWarning && (
        <div className="bg-amber-950/70 px-4 py-1.5 text-center text-xs text-amber-200">
          {mediaWarning}
        </div>
      )}

      {/* Main stage + readable timer */}
      <div className="relative flex-1 grid gap-4 p-4 sm:p-6 lg:grid-cols-12 overflow-hidden">
        <div
          className={`relative flex flex-col justify-between ${
            showNotes ? "lg:col-span-8" : "lg:col-span-12"
          }`}
        >
          <div className="relative flex-1 min-h-[260px]">
            {stageRenderer ? (
              stageRenderer({ timingBand, elapsedSec })
            ) : (
              <TheatreStageSvg
                venue={config.venue}
                roomMode={config.roomMode}
                audiencePreset={config.audiencePreset}
                timingBand={timingBand}
                elapsedSec={elapsedSec}
              />
            )}

            {/* Distant readable timer overlay */}
            <div className="pointer-events-none absolute top-4 left-4 rounded-2xl border border-[#EADFFF]/20 bg-[#100F1C]/85 px-5 py-3 backdrop-blur-sm">
              {config.timerDisplayMode === "hidden" ? (
                <span className="text-sm font-medium text-[#EADFFF]/80">
                  Timer hidden · Signal: {bandMeta.label}
                </span>
              ) : (
                <div
                  className="tabular-counter font-semibold leading-none tracking-tight text-white"
                  style={{ fontSize: `${config.timerFontPx}px` }}
                >
                  {shownClock}
                </div>
              )}
              {retryFocusCue && (
                <p className="mt-2 max-w-md text-xs font-medium text-[#D5FA73]">
                  Focus: {retryFocusCue}
                </p>
              )}
            </div>

            {/* Ephemeral self preview */}
            {!config.audioOnly && !hideSelf && (
              <div className="absolute bottom-4 right-4 h-28 w-44 overflow-hidden rounded-xl border border-[#EADFFF]/30 bg-[#100F1C] shadow-lg">
                <video
                  ref={mirrorVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className={`h-full w-full object-cover ${
                    config.roomMode === "mirror" ? "scale-x-[-1]" : ""
                  }`}
                />
              </div>
            )}
          </div>
        </div>

        {/* Collapsible speaker notes & quick markers */}
        {showNotes && (
          <aside className="lg:col-span-4 flex flex-col rounded-xl border border-[#EADFFF]/15 bg-[#1B1427] p-4 overflow-hidden">
            <h2 className="text-sm font-semibold text-white">Speaker notes & markers</h2>
            {config.scriptText && (
              <div className="mt-2 max-h-44 overflow-y-auto rounded-lg bg-[#100F1C]/60 p-3 text-xs leading-relaxed text-[#EADFFF]/85 whitespace-pre-wrap">
                {config.scriptText}
              </div>
            )}

            <form onSubmit={handleQuickNote} className="mt-3 flex gap-2">
              <input
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Mark a moment..."
                className="flex-1 rounded-lg border border-[#EADFFF]/20 bg-[#100F1C] px-3 py-1.5 text-xs text-white"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-[#592CE5] px-3 py-1.5 text-xs font-semibold text-white"
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                Mark
              </button>
            </form>

            <ul className="mt-3 flex-1 space-y-2 overflow-y-auto text-xs">
              {notes.map((n) => (
                <li
                  key={n.id}
                  className="rounded-lg border border-[#EADFFF]/10 bg-[#100F1C]/50 px-2.5 py-2"
                >
                  <span className="tabular-counter font-semibold text-[#D5FA73]">
                    {formatClockMs(n.timeMs)}
                  </span>{" "}
                  <span className="text-[#EADFFF]/90">{n.text}</span>
                </li>
              ))}
            </ul>
          </aside>
        )}
      </div>

      {/* Bottom rehearsal transport bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EADFFF]/15 bg-[#141122] px-4 py-3 sm:px-6">
        <div className="text-xs text-[#EADFFF]/65">
          Press <kbd className="rounded bg-[#24182D] px-1.5 py-0.5 text-[#EADFFF]">Space</kbd>{" "}
          to pause/resume · <kbd className="rounded bg-[#24182D] px-1.5 py-0.5 text-[#EADFFF]">Esc</kbd>{" "}
          exits fullscreen safely
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={isPaused ? onResume : onPause}
            className="inline-flex items-center gap-2 rounded-xl border border-[#EADFFF]/25 bg-[#24182D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#31213D]"
          >
            {isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            {isPaused ? "Resume" : "Pause"}
          </button>

          <button
            type="button"
            onClick={handleEndRehearsal}
            className="inline-flex items-center gap-2 rounded-xl bg-[#D5FA73] px-5 py-2.5 text-sm font-semibold text-[#100F1C] hover:brightness-95"
          >
            <Square className="h-4 w-4 fill-current" />
            End rehearsal
          </button>
        </div>
      </div>
    </div>
  );
}
