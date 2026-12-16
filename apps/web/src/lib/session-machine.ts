import type {
  RehearsalConfig,
  RecordedTake,
  RetrySelection,
  TimestampedNote,
} from "./types";

export type SetupStep = "purpose" | "room" | "sound_check";

export type SessionState =
  | {
      phase: "setup";
      setupStep: SetupStep;
      config: RehearsalConfig;
    }
  | {
      phase: "countdown";
      config: RehearsalConfig;
      remainingSeconds: number;
      isRetry: boolean;
    }
  | {
      phase: "rehearsing";
      config: RehearsalConfig;
      isRetry: boolean;
      notes: TimestampedNote[];
    }
  | {
      phase: "paused";
      config: RehearsalConfig;
      isRetry: boolean;
      notes: TimestampedNote[];
    }
  | {
      phase: "analyzing";
      config: RehearsalConfig;
      stageLabel: string;
      progress: number;
      primaryTake: RecordedTake | null;
      retryTake: RecordedTake | null;
      notes: TimestampedNote[];
    }
  | {
      phase: "review";
      config: RehearsalConfig;
      primaryTake: RecordedTake;
      retryTake: RecordedTake | null;
      retrySelection: RetrySelection | null;
      notes: TimestampedNote[];
    }
  | {
      phase: "error";
      config: RehearsalConfig;
      message: string;
      recoverableToSetup: boolean;
    };

export type SessionAction =
  | { type: "SET_SETUP_STEP"; step: SetupStep }
  | { type: "UPDATE_CONFIG"; patch: Partial<RehearsalConfig> }
  | { type: "START_COUNTDOWN"; isRetry?: boolean; seconds?: number }
  | { type: "TICK_COUNTDOWN" }
  | { type: "ENTER_LIVE"; isRetry?: boolean }
  | { type: "PAUSE_LIVE" }
  | { type: "RESUME_LIVE" }
  | { type: "ADD_NOTE"; note: TimestampedNote }
  | { type: "UPDATE_NOTE"; id: string; text: string }
  | { type: "DELETE_NOTE"; id: string }
  | {
      type: "START_ANALYZING";
      primaryTake: RecordedTake | null;
      retryTake?: RecordedTake | null;
      stageLabel?: string;
    }
  | { type: "ANALYSIS_PROGRESS"; stageLabel: string; progress: number }
  | {
      type: "ENTER_REVIEW";
      primaryTake: RecordedTake;
      retryTake?: RecordedTake | null;
      retrySelection?: RetrySelection | null;
    }
  | { type: "SET_RETRY_SELECTION"; selection: RetrySelection | null }
  | { type: "RETURN_TO_SETUP" }
  | { type: "FAIL"; message: string; recoverableToSetup?: boolean };

export function sessionReducer(
  state: SessionState,
  action: SessionAction
): SessionState {
  switch (action.type) {
    case "SET_SETUP_STEP":
      if (state.phase !== "setup") return state;
      return { ...state, setupStep: action.step };

    case "UPDATE_CONFIG":
      return {
        ...state,
        config: { ...state.config, ...action.patch },
      };

    case "START_COUNTDOWN": {
      const seconds = action.seconds ?? 10;
      return {
        phase: "countdown",
        config: state.config,
        remainingSeconds: seconds,
        isRetry: Boolean(action.isRetry),
      };
    }

    case "TICK_COUNTDOWN": {
      if (state.phase !== "countdown") return state;
      if (state.remainingSeconds <= 1) {
        return {
          phase: "rehearsing",
          config: state.config,
          isRetry: state.isRetry,
          notes: [],
        };
      }
      return {
        ...state,
        remainingSeconds: state.remainingSeconds - 1,
      };
    }

    case "ENTER_LIVE":
      return {
        phase: "rehearsing",
        config: state.config,
        isRetry: Boolean(action.isRetry),
        notes: [],
      };

    case "PAUSE_LIVE":
      if (state.phase !== "rehearsing") return state;
      return {
        phase: "paused",
        config: state.config,
        isRetry: state.isRetry,
        notes: state.notes,
      };

    case "RESUME_LIVE":
      if (state.phase !== "paused") return state;
      return {
        phase: "rehearsing",
        config: state.config,
        isRetry: state.isRetry,
        notes: state.notes,
      };

    case "ADD_NOTE":
      if (
        state.phase !== "rehearsing" &&
        state.phase !== "paused" &&
        state.phase !== "review"
      ) {
        return state;
      }
      return {
        ...state,
        notes: [...state.notes, action.note].sort(
          (a, b) => a.timeMs - b.timeMs
        ),
      };

    case "UPDATE_NOTE":
      if (
        state.phase !== "rehearsing" &&
        state.phase !== "paused" &&
        state.phase !== "review"
      ) {
        return state;
      }
      return {
        ...state,
        notes: state.notes.map((n) =>
          n.id === action.id ? { ...n, text: action.text } : n
        ),
      };

    case "DELETE_NOTE":
      if (
        state.phase !== "rehearsing" &&
        state.phase !== "paused" &&
        state.phase !== "review"
      ) {
        return state;
      }
      return {
        ...state,
        notes: state.notes.filter((n) => n.id !== action.id),
      };

    case "START_ANALYZING": {
      const existingNotes =
        state.phase === "rehearsing" ||
        state.phase === "paused" ||
        state.phase === "review" ||
        state.phase === "analyzing"
          ? state.notes
          : [];
      return {
        phase: "analyzing",
        config: state.config,
        stageLabel: action.stageLabel ?? "Preparing audio",
        progress: 15,
        primaryTake: action.primaryTake,
        retryTake: action.retryTake ?? null,
        notes: existingNotes,
      };
    }

    case "ANALYSIS_PROGRESS":
      if (state.phase !== "analyzing") return state;
      return {
        ...state,
        stageLabel: action.stageLabel,
        progress: action.progress,
      };

    case "ENTER_REVIEW": {
      const existingNotes =
        state.phase === "rehearsing" ||
        state.phase === "paused" ||
        state.phase === "review" ||
        state.phase === "analyzing"
          ? state.notes
          : [];
      const existingRetrySelection =
        state.phase === "review" ? state.retrySelection : null;
      return {
        phase: "review",
        config: state.config,
        primaryTake: action.primaryTake,
        retryTake: action.retryTake ?? null,
        retrySelection:
          action.retrySelection !== undefined
            ? action.retrySelection
            : existingRetrySelection,
        notes: existingNotes,
      };
    }

    case "SET_RETRY_SELECTION":
      if (state.phase !== "review") return state;
      return { ...state, retrySelection: action.selection };

    case "RETURN_TO_SETUP":
      return {
        phase: "setup",
        setupStep: "purpose",
        config: state.config,
      };

    case "FAIL":
      return {
        phase: "error",
        config: state.config,
        message: action.message,
        recoverableToSetup: action.recoverableToSetup ?? true,
      };
  }
}
