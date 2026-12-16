import type { FramingSummary } from "./types";

export interface FramingSample {
  xCenter: number; // normalized [0, 1]
  yCenter: number;
  widthRatio: number;
}

/**
 * Computes framing coverage, centering, and lateral sway strictly from ephemeral
 * in-memory landmark summaries. Never infers emotion, honesty, confidence, or eye contact.
 */
export function summarizeFramingSamples(samples: FramingSample[]): FramingSummary {
  if (samples.length === 0) {
    return {
      sampleCount: 0,
      coveragePct: 0,
      centeredPct: 0,
      swayEvents: 0,
      gestureActivityLabel: "Outside frame",
      unavailableReason: "No framing landmarks sampled; missing data never reduces any score.",
    };
  }

  let centeredCount = 0;
  let totalWidth = 0;
  let swayEvents = 0;
  let prevX = samples[0]!.xCenter;

  for (const s of samples) {
    totalWidth += s.widthRatio;
    if (s.xCenter >= 0.3 && s.xCenter <= 0.7 && s.yCenter >= 0.15 && s.yCenter <= 0.8) {
      centeredCount += 1;
    }
    if (Math.abs(s.xCenter - prevX) > 0.12) {
      swayEvents += 1;
    }
    prevX = s.xCenter;
  }

  const coveragePct = Math.min(100, Math.round((totalWidth / samples.length) * 100));
  const centeredPct = Math.round((centeredCount / samples.length) * 100);
  const gestureActivityLabel =
    centeredPct >= 75
      ? "Steady framing"
      : swayEvents >= 3
        ? "Repeated lateral sway noted"
        : "Partial framing";

  return {
    sampleCount: samples.length,
    coveragePct,
    centeredPct,
    swayEvents,
    gestureActivityLabel,
  };
}
