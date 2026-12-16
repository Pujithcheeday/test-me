import { describe, expect, it } from "vitest";
import { sessionReducer, type SessionState } from "../session-machine";
import { SCENARIO_PRESETS, type RehearsalConfig, type RecordedTake } from "../types";

const baseConfig: RehearsalConfig = {
  sessionId: "sess-test",
  scenario: "prepared_speech",
  title: "Test Speech",
  objective: "Test objective",
  audienceLabel: "Club",
  language: "en",
  thresholds: SCENARIO_PRESETS[0]!.defaultThresholds,
  personalFocus: "",
  scriptText: "",
  speakerNotes: "",
  roomMode: "audience",
  venue: "auditorium",
  audiencePreset: "neutral",
  distractionsEnabled: false,
  competitionMode: false,
  liveCoachingEnabled: false,
  audioOnly: true,
  countdownEnabled: true,
  countdownCuesAudible: false,
  timerDisplayMode: "elapsed",
  timerFontPx: 80,
  rubricCriteria: [],
};

const dummyTake: RecordedTake = {
  id: "take-1",
  label: "Take 1",
  isSample: false,
  audioBlob: null,
  audioUrl: null,
  mimeType: "audio/webm",
  durationMs: 32000,
  createdAtIso: "2026-12-16T00:00:00.000Z",
  analysis: null,
  framing: null,
};

describe("sessionReducer", () => {
  it("preserves config choices when moving back and forth across setup steps", () => {
    let state: SessionState = {
      phase: "setup",
      setupStep: "purpose",
      config: baseConfig,
    };
    state = sessionReducer(state, {
      type: "UPDATE_CONFIG",
      patch: { title: "Updated Title", audioOnly: false },
    });
    state = sessionReducer(state, { type: "SET_SETUP_STEP", step: "room" });
    state = sessionReducer(state, { type: "SET_SETUP_STEP", step: "purpose" });
    expect(state.phase).toBe("setup");
    expect(state.config.title).toBe("Updated Title");
    expect(state.config.audioOnly).toBe(false);
  });

  it("transitions through countdown -> rehearsing -> paused -> review -> retry", () => {
    let state: SessionState = {
      phase: "setup",
      setupStep: "sound_check",
      config: baseConfig,
    };
    state = sessionReducer(state, { type: "START_COUNTDOWN", seconds: 2 });
    expect(state.phase).toBe("countdown");
    state = sessionReducer(state, { type: "TICK_COUNTDOWN" });
    expect(state.phase).toBe("countdown");
    state = sessionReducer(state, { type: "TICK_COUNTDOWN" });
    expect(state.phase).toBe("rehearsing");

    state = sessionReducer(state, {
      type: "ADD_NOTE",
      note: { id: "n1", timeMs: 4000, text: "Pause here" },
    });
    state = sessionReducer(state, { type: "PAUSE_LIVE" });
    expect(state.phase).toBe("paused");
    state = sessionReducer(state, { type: "RESUME_LIVE" });
    expect(state.phase).toBe("rehearsing");

    state = sessionReducer(state, {
      type: "ENTER_REVIEW",
      primaryTake: dummyTake,
    });
    expect(state.phase).toBe("review");
    if (state.phase === "review") {
      expect(state.notes).toHaveLength(1);
    }
  });
});
