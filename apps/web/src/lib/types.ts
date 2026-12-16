export type ScenarioId =
  | "prepared_speech"
  | "evaluation"
  | "table_topics"
  | "storytelling"
  | "pitch"
  | "interview"
  | "meeting_role"
  | "custom";

export type RoomMode = "mirror" | "audience" | "jury";
export type VenueType = "meeting_room" | "boardroom" | "auditorium";
export type AudiencePreset = "calm" | "neutral" | "challenging";
export type TimerDisplayMode = "elapsed" | "remaining" | "hidden";
export type LanguageCode = "en" | "en-IN" | "te" | "hi";

export interface TimingThresholds {
  greenSec: number;
  amberSec: number;
  redSec: number;
}

export interface RubricCriterion {
  id: string;
  title: string;
  description: string;
  weight: number;
  evidenceRequired: boolean;
  pageRef?: string;
  notes?: string;
}

export interface RehearsalConfig {
  sessionId: string;
  scenario: ScenarioId;
  title: string;
  objective: string;
  audienceLabel: string;
  language: LanguageCode;
  thresholds: TimingThresholds;
  personalFocus: string;
  scriptText: string;
  speakerNotes: string;
  roomMode: RoomMode;
  venue: VenueType;
  audiencePreset: AudiencePreset;
  distractionsEnabled: boolean;
  competitionMode: boolean;
  liveCoachingEnabled: boolean;
  audioOnly: boolean;
  countdownEnabled: boolean;
  countdownCuesAudible: boolean;
  timerDisplayMode: TimerDisplayMode;
  timerFontPx: 64 | 80 | 96;
  rubricCriteria: RubricCriterion[];
  evaluationContestTargetText?: string;
  evaluationNotePeriodSec?: number;
}

export interface TimestampedNote {
  id: string;
  timeMs: number;
  text: string;
}

export interface WordTimestamp {
  id: string;
  word: string;
  start_ms: number;
  end_ms: number;
  probability: number;
  low_confidence: boolean;
}

export interface TranscriptSegment {
  id: string;
  start_ms: number;
  end_ms: number;
  text: string;
  words: WordTimestamp[];
  low_confidence: boolean;
}

export interface PauseEvent {
  id: string;
  start_ms: number;
  end_ms: number;
  duration_ms: number;
  classification: "rhetorical_candidate" | "extended_pause";
}

export interface DisfluencyCandidate {
  id: string;
  phrase: string;
  category: "hesitation" | "discourse_marker" | "repetition";
  start_ms: number;
  end_ms: number;
  needs_review: boolean;
  dismissed: boolean;
  context: string;
}

export interface PitchSummary {
  voiced_frame_ratio: number;
  p10_hz: number | null;
  median_hz: number | null;
  p90_hz: number | null;
  range_hz: number | null;
  method: string;
}

export interface LoudnessPoint {
  time_ms: number;
  relative_dbfs: number;
}

export interface PaceWindow {
  start_ms: number;
  end_ms: number;
  wpm: number;
}

export interface SectionAcousticSummary {
  label: "opening" | "middle" | "closing";
  is_estimated_third: boolean;
  start_ms: number;
  end_ms: number;
  voiced_median_dbfs: number | null;
  wpm: number | null;
  pause_count: number;
}

export interface AcousticMetrics {
  duration_ms: number;
  voiced_duration_ms: number;
  word_count: number;
  speaking_wpm: number | null;
  articulation_wpm: number | null;
  wpm_method: string;
  wpm_unstable_reason: string | null;
  clipping_detected: boolean;
  clipping_ratio: number;
  silence_warning: boolean;
  confounder_notes: string[];
  pitch: PitchSummary;
  loudness_track: LoudnessPoint[];
  pace_track: PaceWindow[];
  pauses: PauseEvent[];
  sections: SectionAcousticSummary[];
}

export interface FramingSummary {
  sampleCount: number;
  coveragePct: number;
  centeredPct: number;
  swayEvents: number;
  gestureActivityLabel: string;
  unavailableReason?: string;
}

export interface AnalysisResult {
  session_id: string;
  transcript_version: number;
  language: string;
  transcription_verified: boolean;
  transcription_status: "ok" | "unavailable" | "skipped";
  transcription_notice: string | null;
  segments: TranscriptSegment[];
  disfluencies: DisfluencyCandidate[];
  acoustics: AcousticMetrics;
}

export interface RetrySelection {
  startMs: number;
  endMs: number;
  passageText: string;
  focusCue: string;
}

export interface RecordedTake {
  id: string;
  label: string;
  isSample: boolean;
  audioBlob: Blob | null;
  audioUrl: string | null;
  mimeType: string;
  durationMs: number;
  createdAtIso: string;
  analysis: AnalysisResult | null;
  framing: FramingSummary | null;
}

export interface ScenarioPreset {
  id: ScenarioId;
  name: string;
  summary: string;
  defaultThresholds: TimingThresholds;
  defaultRoom: RoomMode;
  defaultVenue: VenueType;
  sampleObjective: string;
}

export const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: "prepared_speech",
    name: "Prepared speech",
    summary: "Editable 5 / 6 / 7 minute practice preset for club or keynote talks.",
    defaultThresholds: { greenSec: 300, amberSec: 360, redSec: 420 },
    defaultRoom: "audience",
    defaultVenue: "auditorium",
    sampleObjective:
      "Keep the energy of my opening through the final story and finish with a clear request.",
  },
  {
    id: "evaluation",
    name: "Evaluation contest",
    summary: "Editable 2 / 2:30 / 3 minute preset with target speech notes & rubric.",
    defaultThresholds: { greenSec: 120, amberSec: 150, redSec: 180 },
    defaultRoom: "jury",
    defaultVenue: "meeting_room",
    sampleObjective:
      "Deliver two specific commendations, two actionable improvements, and one concrete demonstration.",
  },
  {
    id: "table_topics",
    name: "Table Topics",
    summary: "Editable 1 / 1:30 / 2 minute impromptu response preset.",
    defaultThresholds: { greenSec: 60, amberSec: 90, redSec: 120 },
    defaultRoom: "audience",
    defaultVenue: "meeting_room",
    sampleObjective:
      "Take a clear stance within 10 seconds, give one vivid example, and land the closing line.",
  },
  {
    id: "storytelling",
    name: "Storytelling",
    summary: "Editable 5 / 6 / 7 minute narrative arc and vocal dynamic rehearsal.",
    defaultThresholds: { greenSec: 300, amberSec: 360, redSec: 420 },
    defaultRoom: "audience",
    defaultVenue: "auditorium",
    sampleObjective:
      "Hold pauses after turning points and keep dialogue voices distinct.",
  },
  {
    id: "pitch",
    name: "Startup pitch",
    summary: "Editable 3 / 4 / 5 minute investor pitch with optional jury Q&A.",
    defaultThresholds: { greenSec: 180, amberSec: 240, redSec: 300 },
    defaultRoom: "jury",
    defaultVenue: "boardroom",
    sampleObjective:
      "State the customer pain in one sentence, prove traction with concrete numbers, and close with the ask.",
  },
  {
    id: "interview",
    name: "Interview answer",
    summary: "Editable 2 / 2:30 / 3 minute STAR answer practice.",
    defaultThresholds: { greenSec: 120, amberSec: 150, redSec: 180 },
    defaultRoom: "jury",
    defaultVenue: "meeting_room",
    sampleObjective:
      "Keep context under 25 seconds and spend half the answer on personal decisions and measurable result.",
  },
  {
    id: "meeting_role",
    name: "Meeting role",
    summary: "Editable 1 / 1:30 / 2 minute meeting opener or Toastmasters role.",
    defaultThresholds: { greenSec: 60, amberSec: 90, redSec: 120 },
    defaultRoom: "mirror",
    defaultVenue: "meeting_room",
    sampleObjective:
      "Project clearly on the first greeting and state timing rules concisely.",
  },
  {
    id: "custom",
    name: "Custom stage",
    summary: "Set custom green, amber, and red cues for any speaking format.",
    defaultThresholds: { greenSec: 180, amberSec: 240, redSec: 300 },
    defaultRoom: "mirror",
    defaultVenue: "meeting_room",
    sampleObjective: "Deliver the planned outline with steady pacing.",
  },
];

export interface AppPreferences {
  reducedMotion: boolean;
  highContrast: boolean;
  audioOnlyDefault: boolean;
  qualityTier: "auto" | "60fps" | "30fps" | "svg_only";
}

export interface SavedFocusState {
  lastTitle: string;
  lastScenario: ScenarioId;
  lastObjective: string;
  lastNextDrill: string;
  updatedAtIso: string;
}
