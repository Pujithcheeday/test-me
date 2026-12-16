import type { ScenarioId } from "./types";

export interface RealSessionSummary {
  id: string;
  title: string;
  scenario: ScenarioId;
  objective: string;
  durationMs: number;
  speakingWpm: number | null;
  fillerCount: number | null;
  pauseCount: number | null;
  pitchMedianHz: number | null;
  createdAtIso: string;
  nextDrill?: string;
}

export interface StagePresetRecord {
  id: string;
  name: string;
  venue: string;
  audienceCount: number;
  juryCount: number;
  brightness: number;
  spotlightIntensity: number;
  personality: string;
}

const SESSIONS_KEY = "test_me_real_session_summaries_v1";
const STAGE_PRESETS_KEY = "test_me_stage_presets_v1";

export function loadRealSessionSummaries(): RealSessionSummary[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RealSessionSummary[]) : [];
  } catch {
    return [];
  }
}

export function appendRealSessionSummary(entry: RealSessionSummary): RealSessionSummary[] {
  const existing = loadRealSessionSummaries().filter((s) => s.id !== entry.id);
  const updated = [entry, ...existing].slice(0, 50);
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(SESSIONS_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage quota errors
    }
  }
  return updated;
}

export function clearRealSessionSummaries(): void {
  if (typeof window !== "undefined") {
    try {
      localStorage.removeItem(SESSIONS_KEY);
    } catch {
      // Ignore storage errors
    }
  }
}

export function computeDashboardStats(sessions: RealSessionSummary[]) {
  const totalDurationMs = sessions.reduce((acc, s) => acc + s.durationMs, 0);
  const completedCount = sessions.length;
  const wpmValues = sessions
    .map((s) => s.speakingWpm)
    .filter((v): v is number => v !== null && v > 0);
  const avgWpm =
    wpmValues.length > 0
      ? Math.round(wpmValues.reduce((a, b) => a + b, 0) / wpmValues.length)
      : null;

  // Compute real day-by-day activity counts for the last 14 days
  const dayCounts: Array<{ date: string; count: number; minutes: number }> = [];
  const today = new Date();
  for (let offset = 13; offset >= 0; offset--) {
    const d = new Date(today);
    d.setDate(today.getDate() - offset);
    const key = d.toISOString().slice(0, 10);
    const matches = sessions.filter((s) => s.createdAtIso.slice(0, 10) === key);
    dayCounts.push({
      date: key,
      count: matches.length,
      minutes: Math.round(matches.reduce((a, m) => a + m.durationMs, 0) / 60000),
    });
  }

  // Consecutive practice streak in days from real timestamps
  const activeDates = new Set(sessions.map((s) => s.createdAtIso.slice(0, 10)));
  let streakDays = 0;
  for (let offset = 0; offset < 30; offset++) {
    const d = new Date(today);
    d.setDate(today.getDate() - offset);
    const key = d.toISOString().slice(0, 10);
    if (activeDates.has(key)) {
      streakDays += 1;
    } else if (offset > 0) {
      break;
    }
  }

  return {
    totalDurationMs,
    completedCount,
    avgWpm,
    streakDays,
    dayCounts,
  };
}

export function loadStagePresets(): StagePresetRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STAGE_PRESETS_KEY);
    return raw ? (JSON.parse(raw) as StagePresetRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveStagePreset(preset: StagePresetRecord): StagePresetRecord[] {
  const updated = [preset, ...loadStagePresets().filter((p) => p.id !== preset.id)].slice(0, 12);
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(STAGE_PRESETS_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage error
    }
  }
  return updated;
}
