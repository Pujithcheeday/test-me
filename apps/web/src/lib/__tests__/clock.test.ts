import { describe, expect, it } from "vitest";
import { evaluateTimingBand, formatClockMs, MonotonicClock } from "../clock";

describe("MonotonicClock", () => {
  it("accumulates elapsed milliseconds accurately across pauses without drift", () => {
    let now = 1000;
    const clock = new MonotonicClock(() => now);
    clock.start();
    now = 3500;
    expect(clock.elapsedMs()).toBe(2500);

    clock.pause();
    now = 9000; // paused for 5.5s
    expect(clock.elapsedMs()).toBe(2500);

    clock.resume();
    now = 11250;
    expect(clock.elapsedMs()).toBe(4750);

    const finalMs = clock.stop();
    expect(finalMs).toBe(4750);
    expect(clock.isRunning()).toBe(false);
  });

  it("evaluates timing bands and formats mm:ss", () => {
    expect(evaluateTimingBand(45, 60, 90, 120)).toBe("pre_green");
    expect(evaluateTimingBand(60, 60, 90, 120)).toBe("green");
    expect(evaluateTimingBand(90, 60, 90, 120)).toBe("amber");
    expect(evaluateTimingBand(120, 60, 90, 120)).toBe("red");
    expect(formatClockMs(125400)).toBe("02:05");
  });
});
