"use client";

import React, { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { formatClockMs } from "@/lib/clock";

interface WaveformPlayerProps {
  audioUrl: string | null;
  durationMs: number;
  seekRequestMs?: number | null;
  selectionRangeMs?: [number, number] | null;
  onTimeUpdateMs?: (ms: number) => void;
  title?: string;
}

export function WaveformPlayer({
  audioUrl,
  durationMs,
  seekRequestMs,
  selectionRangeMs,
  onTimeUpdateMs,
  title = "Session waveform",
}: WaveformPlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const wsRef = useRef<{
    playPause: () => void;
    seekTo: (progress: number) => void;
    setPlaybackRate: (rate: number) => void;
    destroy: () => void;
    getDuration: () => number;
  } | null>(null);
  const fallbackAudioRef = useRef<HTMLAudioElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentMs, setCurrentMs] = useState(0);
  const [totalMs, setTotalMs] = useState(durationMs);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [useFallbackPlayer, setUseFallbackPlayer] = useState(false);

  useEffect(() => {
    setTotalMs(durationMs);
  }, [durationMs]);

  useEffect(() => {
    if (!audioUrl || !containerRef.current) return;

    let cancelled = false;
    setUseFallbackPlayer(false);

    async function initWaveSurfer() {
      try {
        const WaveSurfer = (await import("wavesurfer.js")).default;
        if (cancelled || !containerRef.current) return;

        const ws = WaveSurfer.create({
          container: containerRef.current,
          waveColor: "#9F87D9",
          progressColor: "#592CE5",
          cursorColor: "#D5FA73",
          barWidth: 2,
          barGap: 2,
          barRadius: 2,
          height: 84,
          normalize: true,
          url: audioUrl ?? undefined,
        });

        ws.on("ready", (durSec: number) => {
          if (cancelled) return;
          if (durSec > 0) setTotalMs(Math.round(durSec * 1000));
        });
        ws.on("audioprocess", (timeSec: number) => {
          if (cancelled) return;
          const ms = Math.round(timeSec * 1000);
          setCurrentMs(ms);
          onTimeUpdateMs?.(ms);
        });
        ws.on("seeking", (timeSec: number) => {
          if (cancelled) return;
          const ms = Math.round(timeSec * 1000);
          setCurrentMs(ms);
          onTimeUpdateMs?.(ms);
        });
        ws.on("play", () => !cancelled && setIsPlaying(true));
        ws.on("pause", () => !cancelled && setIsPlaying(false));
        ws.on("finish", () => !cancelled && setIsPlaying(false));
        ws.on("error", () => {
          if (!cancelled) setUseFallbackPlayer(true);
        });

        wsRef.current = ws;
      } catch {
        if (!cancelled) setUseFallbackPlayer(true);
      }
    }

    void initWaveSurfer();

    return () => {
      cancelled = true;
      try {
        wsRef.current?.destroy();
      } catch {
        // Ignore cleanup errors
      }
      wsRef.current = null;
    };
  }, [audioUrl, onTimeUpdateMs]);

  useEffect(() => {
    if (seekRequestMs == null || totalMs <= 0) return;
    const clamped = Math.max(0, Math.min(totalMs, seekRequestMs));
    if (wsRef.current && !useFallbackPlayer) {
      const dur = wsRef.current.getDuration() * 1000 || totalMs;
      if (dur > 0) {
        wsRef.current.seekTo(clamped / dur);
      }
    } else if (fallbackAudioRef.current) {
      fallbackAudioRef.current.currentTime = clamped / 1000;
    }
    setCurrentMs(clamped);
  }, [seekRequestMs, totalMs, useFallbackPlayer]);

  const handleTogglePlay = () => {
    if (wsRef.current && !useFallbackPlayer) {
      wsRef.current.playPause();
    } else if (fallbackAudioRef.current) {
      if (fallbackAudioRef.current.paused) {
        void fallbackAudioRef.current.play();
      } else {
        fallbackAudioRef.current.pause();
      }
    }
  };

  const handleRateChange = (rate: number) => {
    setPlaybackRate(rate);
    if (wsRef.current && !useFallbackPlayer) {
      wsRef.current.setPlaybackRate(rate);
    } else if (fallbackAudioRef.current) {
      fallbackAudioRef.current.playbackRate = rate;
    }
  };

  const handleRestart = () => {
    const targetMs = selectionRangeMs ? selectionRangeMs[0] : 0;
    if (wsRef.current && !useFallbackPlayer && totalMs > 0) {
      wsRef.current.seekTo(targetMs / totalMs);
    } else if (fallbackAudioRef.current) {
      fallbackAudioRef.current.currentTime = targetMs / 1000;
    }
    setCurrentMs(targetMs);
  };

  if (!audioUrl) {
    return (
      <div className="rounded-lg border border-[#100F1C]/15 bg-[#F6F3FF] p-4 text-sm text-[#100F1C]/70">
        No audio recording is attached to this take.
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[#100F1C]/12 bg-white p-4 text-[#100F1C] shadow-xs">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#100F1C]/65">
          {title}
        </span>
        <span className="tabular-counter text-sm font-medium text-[#100F1C]">
          {formatClockMs(currentMs)} / {formatClockMs(totalMs)}
        </span>
      </div>

      {!useFallbackPlayer ? (
        <div
          ref={containerRef}
          className="relative w-full overflow-hidden rounded-lg bg-[#100F1C]/5 p-2"
          aria-label="Interactive audio waveform"
        />
      ) : (
        <audio
          ref={fallbackAudioRef}
          src={audioUrl}
          controls
          className="w-full"
          onTimeUpdate={(e) => {
            const ms = Math.round(e.currentTarget.currentTime * 1000);
            setCurrentMs(ms);
            onTimeUpdateMs?.(ms);
          }}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
        />
      )}

      {selectionRangeMs && totalMs > 0 && (
        <div className="mt-2 flex items-center gap-2 text-xs text-[#592CE5] font-medium">
          <span>
            Selected retry window: {formatClockMs(selectionRangeMs[0])} –{" "}
            {formatClockMs(selectionRangeMs[1])}
          </span>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleTogglePlay}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#592CE5] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#4921C4]"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {isPlaying ? "Pause" : "Play"}
          </button>
          <button
            type="button"
            onClick={handleRestart}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#100F1C]/20 px-3 py-2 text-sm font-medium text-[#100F1C] hover:bg-[#100F1C]/5"
          >
            <RotateCcw className="h-4 w-4" />
            {selectionRangeMs ? "Jump to window" : "Restart"}
          </button>
        </div>

        <div className="flex items-center gap-1.5" role="group" aria-label="Playback speed">
          {[0.75, 1, 1.25, 1.5].map((rate) => (
            <button
              key={rate}
              type="button"
              onClick={() => handleRateChange(rate)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                playbackRate === rate
                  ? "bg-[#100F1C] text-white"
                  : "border border-[#100F1C]/15 text-[#100F1C]/80 hover:bg-[#100F1C]/5"
              }`}
            >
              {rate}x
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
