export type QualityPreset = "low" | "medium" | "high";

export interface QualitySpec {
  preset: QualityPreset;
  maxAudience: number;
  shadows: boolean;
  particleCount: number;
  dpr: [number, number];
  antialias: boolean;
  targetFps: number;
}

export const QUALITY_SPECS: Record<QualityPreset, QualitySpec> = {
  low: {
    preset: "low",
    maxAudience: 12,
    shadows: false,
    particleCount: 0,
    dpr: [1, 1],
    antialias: false,
    targetFps: 30,
  },
  medium: {
    preset: "medium",
    maxAudience: 48,
    shadows: true,
    particleCount: 60,
    dpr: [1, 1.25],
    antialias: true,
    targetFps: 45,
  },
  high: {
    preset: "high",
    maxAudience: 120,
    shadows: true,
    particleCount: 130,
    dpr: [1, 1.5],
    antialias: true,
    targetFps: 60,
  },
};

export function resolveQualitySpec(
  tier: "auto" | "60fps" | "30fps" | "svg_only",
  degraded: boolean
): QualitySpec {
  if (degraded || tier === "30fps") return QUALITY_SPECS.low;
  if (tier === "60fps") return QUALITY_SPECS.high;
  return QUALITY_SPECS.medium;
}
