export function detectSupportedAudioMimeType(): string {
  if (typeof MediaRecorder === "undefined") {
    return "";
  }
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) {
        return mime;
      }
    } catch {
      // Ignore probe error
    }
  }
  return "";
}

export interface AudioMeterSnapshot {
  rms: number;
  peak: number;
  relativeDbfs: number;
  clipping: boolean;
  silent: boolean;
}

export function computeAudioMeterSnapshot(samples: Float32Array): AudioMeterSnapshot {
  if (samples.length === 0) {
    return {
      rms: 0,
      peak: 0,
      relativeDbfs: -90,
      clipping: false,
      silent: true,
    };
  }
  let sumSq = 0;
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = Math.abs(samples[i] ?? 0);
    sumSq += v * v;
    if (v > peak) peak = v;
  }
  const rms = Math.sqrt(sumSq / samples.length);
  const relativeDbfs = rms > 1e-6 ? 20 * Math.log10(rms) : -90;
  return {
    rms,
    peak,
    relativeDbfs,
    clipping: peak >= 0.98,
    silent: rms < 0.008,
  };
}

export function stopAllMediaTracks(stream: MediaStream | null): void {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    try {
      track.stop();
    } catch {
      // Best-effort cleanup
    }
  }
}

export function safeRevokeObjectUrl(url: string | null | undefined): void {
  if (!url) return;
  try {
    URL.revokeObjectURL(url);
  } catch {
    // Ignore revoke errors
  }
}

export function downloadAudioBlob(blob: Blob, filenameBase: string): void {
  const safeName = filenameBase.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 48) || "rehearsal";
  const ext = blob.type.includes("wav")
    ? "wav"
    : blob.type.includes("mp4")
      ? "m4a"
      : blob.type.includes("ogg")
        ? "ogg"
        : "webm";
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${safeName}.${ext}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => safeRevokeObjectUrl(url), 1500);
}

/**
 * Plays a gentle short audible cue for walk-back countdown without external audio assets.
 */
export function playCountdownTone(kind: "tick" | "start"): void {
  if (typeof window === "undefined") return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = kind === "start" ? 660 : 440;
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + (kind === "start" ? 0.25 : 0.1));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (kind === "start" ? 0.26 : 0.11));
    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 400);
  } catch {
    // Audio playback blocked or unavailable
  }
}
