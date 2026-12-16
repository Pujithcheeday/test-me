import { describe, expect, it } from "vitest";
import { summarizeFramingSamples } from "../framing-analyzer";

describe("summarizeFramingSamples", () => {
  it("handles empty samples without reducing any score", () => {
    const res = summarizeFramingSamples([]);
    expect(res.sampleCount).toBe(0);
    expect(res.gestureActivityLabel).toBe("Outside frame");
    expect(res.unavailableReason).toContain("never reduces");
  });

  it("detects steady framing vs lateral sway", () => {
    const steady = summarizeFramingSamples([
      { xCenter: 0.5, yCenter: 0.45, widthRatio: 0.35 },
      { xCenter: 0.51, yCenter: 0.46, widthRatio: 0.36 },
      { xCenter: 0.49, yCenter: 0.44, widthRatio: 0.35 },
    ]);
    expect(steady.centeredPct).toBe(100);
    expect(steady.swayEvents).toBe(0);
    expect(steady.gestureActivityLabel).toBe("Steady framing");

    const swaying = summarizeFramingSamples([
      { xCenter: 0.2, yCenter: 0.45, widthRatio: 0.3 },
      { xCenter: 0.8, yCenter: 0.45, widthRatio: 0.3 },
      { xCenter: 0.22, yCenter: 0.45, widthRatio: 0.3 },
      { xCenter: 0.82, yCenter: 0.45, widthRatio: 0.3 },
    ]);
    expect(swaying.swayEvents).toBe(3);
    expect(swaying.gestureActivityLabel).toBe("Repeated lateral sway noted");
  });
});
