/**
 * Monotonic elapsed-time tracker using performance.now().
 * Accumulates active speaking time across pause/resume transitions without interval drift.
 */
export class MonotonicClock {
  private accumulatedMs = 0;
  private activeStartNowMs: number | null = null;

  constructor(private readonly nowFn: () => number = () => performance.now()) {}

  start(): void {
    if (this.activeStartNowMs === null) {
      this.activeStartNowMs = this.nowFn();
    }
  }

  pause(): number {
    if (this.activeStartNowMs !== null) {
      const delta = Math.max(0, this.nowFn() - this.activeStartNowMs);
      this.accumulatedMs += delta;
      this.activeStartNowMs = null;
    }
    return this.elapsedMs();
  }

  resume(): void {
    if (this.activeStartNowMs === null) {
      this.activeStartNowMs = this.nowFn();
    }
  }

  stop(): number {
    return this.pause();
  }

  reset(): void {
    this.accumulatedMs = 0;
    this.activeStartNowMs = null;
  }

  elapsedMs(): number {
    if (this.activeStartNowMs === null) {
      return Math.round(this.accumulatedMs);
    }
    const delta = Math.max(0, this.nowFn() - this.activeStartNowMs);
    return Math.round(this.accumulatedMs + delta);
  }

  isRunning(): boolean {
    return this.activeStartNowMs !== null;
  }
}

export type TimingBand = "pre_green" | "green" | "amber" | "red";

export function evaluateTimingBand(
  elapsedSec: number,
  greenSec: number,
  amberSec: number,
  redSec: number
): TimingBand {
  if (elapsedSec >= redSec) return "red";
  if (elapsedSec >= amberSec) return "amber";
  if (elapsedSec >= greenSec) return "green";
  return "pre_green";
}

export function formatClockMs(ms: number): string {
  const safeMs = Math.max(0, Math.floor(ms));
  const totalSec = Math.floor(safeMs / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatClockSec(sec: number): string {
  return formatClockMs(Math.max(0, sec) * 1000);
}
