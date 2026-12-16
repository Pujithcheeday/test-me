import type { AnalysisResult, RehearsalConfig, RecordedTake } from "./types";

/**
 * Generates a deterministic synthetic 16-bit mono PCM WAV signal (~14s) with:
 * - Opening strong voiced segment (0 - 4.2s)
 * - Deliberate internal pause (4.2 - 5.6s)
 * - Quieter middle segment with lower pitch (5.6 - 9.8s)
 * - Closing strong voiced segment (9.8 - 14.0s)
 * Kept clearly labelled as a synthetic sample separate from real user history.
 */
export function buildSyntheticSampleWav(sampleRate = 16000): Blob {
  const durationSec = 14;
  const totalSamples = durationSec * sampleRate;
  const pcm = new Int16Array(totalSamples);

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    let amp = 0;
    let f0 = 145;

    if (t >= 0.3 && t < 4.2) {
      // Strong opening cadence
      const syllableMod = 0.55 + 0.45 * Math.sin(2 * Math.PI * 3.4 * t);
      amp = 0.42 * syllableMod;
      f0 = 158 + 18 * Math.sin(2 * Math.PI * 0.9 * t);
    } else if (t >= 5.6 && t < 9.8) {
      // Quieter middle section (~8 dB drop)
      const syllableMod = 0.5 + 0.5 * Math.sin(2 * Math.PI * 2.8 * t);
      amp = 0.16 * syllableMod;
      f0 = 128 + 8 * Math.sin(2 * Math.PI * 0.6 * t);
    } else if (t >= 9.8 && t < 13.7) {
      // Strong closing recovery
      const syllableMod = 0.55 + 0.45 * Math.sin(2 * Math.PI * 3.1 * t);
      amp = 0.39 * syllableMod;
      f0 = 164 + 20 * Math.sin(2 * Math.PI * 0.8 * t);
    }

    const signal =
      amp *
      (0.68 * Math.sin(2 * Math.PI * f0 * t) +
        0.24 * Math.sin(2 * Math.PI * 2 * f0 * t) +
        0.08 * Math.sin(2 * Math.PI * 3 * f0 * t));

    pcm[i] = Math.max(-32767, Math.min(32767, Math.round(signal * 32767)));
  }

  const buffer = new ArrayBuffer(44 + pcm.byteLength);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let j = 0; j < str.length; j++) {
      view.setUint8(offset + j, str.charCodeAt(j));
    }
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + pcm.byteLength, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, pcm.byteLength, true);

  new Int16Array(buffer, 44).set(pcm);
  return new Blob([buffer], { type: "audio/wav" });
}

export function buildSampleConfig(): RehearsalConfig {
  return {
    sessionId: "sample-rehearsal-001",
    scenario: "prepared_speech",
    title: "Sample: Community Lab Opening (Synthetic)",
    objective:
      "Keep the energy of my opening through the final story and finish with a clear request.",
    audienceLabel: "Club members & guests",
    language: "en",
    thresholds: { greenSec: 10, amberSec: 12, redSec: 14 },
    personalFocus: "Match closing projection to the opening sentence.",
    scriptText:
      "Last Tuesday our student robotics lab nearly lost its workspace. Like many teams before us, we thought passion alone would carry the pitch. Then we paused, asked three local mentors what actually mattered, and rebuilt our demo around one concrete promise: every student gets hands-on build time in week one.",
    speakerNotes:
      "00:04 Hold pause after 'workspace'\n00:09 Lift projection on final promise",
    roomMode: "audience",
    venue: "auditorium",
    audiencePreset: "neutral",
    distractionsEnabled: false,
    competitionMode: false,
    liveCoachingEnabled: false,
    audioOnly: true,
    countdownEnabled: false,
    countdownCuesAudible: false,
    timerDisplayMode: "elapsed",
    timerFontPx: 80,
    rubricCriteria: [
      {
        id: "crit-opening",
        title: "Opening hook & clear promise",
        description: "Captures attention early and states the central goal.",
        weight: 1,
        evidenceRequired: true,
      },
      {
        id: "crit-vocal",
        title: "Vocal projection through middle & close",
        description: "Maintains steady audibility without fading at transitions.",
        weight: 1,
        evidenceRequired: true,
      },
    ],
  };
}

export function buildSampleAnalysis(): AnalysisResult {
  return {
    session_id: "sample-rehearsal-001",
    transcript_version: 1,
    language: "en",
    transcription_verified: true,
    transcription_status: "ok",
    transcription_notice:
      "Synthetic sample transcript and generated test waveform (not a real user recording).",
    segments: [
      {
        id: "seg-1",
        start_ms: 300,
        end_ms: 4200,
        text: "Last Tuesday our student robotics lab nearly lost its workspace.",
        low_confidence: false,
        words: [
          { id: "w1", word: "Last", start_ms: 300, end_ms: 650, probability: 0.98, low_confidence: false },
          { id: "w2", word: "Tuesday", start_ms: 680, end_ms: 1120, probability: 0.97, low_confidence: false },
          { id: "w3", word: "our", start_ms: 1150, end_ms: 1400, probability: 0.99, low_confidence: false },
          { id: "w4", word: "student", start_ms: 1430, end_ms: 1900, probability: 0.98, low_confidence: false },
          { id: "w5", word: "robotics", start_ms: 1930, end_ms: 2450, probability: 0.96, low_confidence: false },
          { id: "w6", word: "lab", start_ms: 2480, end_ms: 2800, probability: 0.99, low_confidence: false },
          { id: "w7", word: "nearly", start_ms: 2850, end_ms: 3250, probability: 0.98, low_confidence: false },
          { id: "w8", word: "lost", start_ms: 3280, end_ms: 3550, probability: 0.97, low_confidence: false },
          { id: "w9", word: "its", start_ms: 3580, end_ms: 3760, probability: 0.98, low_confidence: false },
          { id: "w10", word: "workspace.", start_ms: 3790, end_ms: 4200, probability: 0.96, low_confidence: false },
        ],
      },
      {
        id: "seg-2",
        start_ms: 5600,
        end_ms: 9800,
        text: "Like many teams before us, um, we thought passion alone would carry the pitch.",
        low_confidence: false,
        words: [
          { id: "w11", word: "Like", start_ms: 5600, end_ms: 5900, probability: 0.94, low_confidence: false },
          { id: "w12", word: "many", start_ms: 5930, end_ms: 6250, probability: 0.97, low_confidence: false },
          { id: "w13", word: "teams", start_ms: 6280, end_ms: 6650, probability: 0.98, low_confidence: false },
          { id: "w14", word: "before", start_ms: 6680, end_ms: 7050, probability: 0.98, low_confidence: false },
          { id: "w15", word: "us,", start_ms: 7080, end_ms: 7300, probability: 0.97, low_confidence: false },
          { id: "w16", word: "um,", start_ms: 7350, end_ms: 7700, probability: 0.89, low_confidence: false },
          { id: "w17", word: "we", start_ms: 7750, end_ms: 7950, probability: 0.99, low_confidence: false },
          { id: "w18", word: "thought", start_ms: 7980, end_ms: 8300, probability: 0.97, low_confidence: false },
          { id: "w19", word: "passion", start_ms: 8330, end_ms: 8750, probability: 0.96, low_confidence: false },
          { id: "w20", word: "alone", start_ms: 8780, end_ms: 9120, probability: 0.98, low_confidence: false },
          { id: "w21", word: "would", start_ms: 9150, end_ms: 9380, probability: 0.98, low_confidence: false },
          { id: "w22", word: "carry", start_ms: 9400, end_ms: 9600, probability: 0.97, low_confidence: false },
          { id: "w23", word: "the", start_ms: 9620, end_ms: 9700, probability: 0.99, low_confidence: false },
          { id: "w24", word: "pitch.", start_ms: 9710, end_ms: 9800, probability: 0.96, low_confidence: false },
        ],
      },
      {
        id: "seg-3",
        start_ms: 9850,
        end_ms: 13700,
        text: "So we rebuilt our demo around one clear promise: hands-on build time in week one.",
        low_confidence: false,
        words: [
          { id: "w25", word: "So", start_ms: 9850, end_ms: 10050, probability: 0.95, low_confidence: false },
          { id: "w26", word: "we", start_ms: 10080, end_ms: 10250, probability: 0.99, low_confidence: false },
          { id: "w27", word: "rebuilt", start_ms: 10280, end_ms: 10720, probability: 0.96, low_confidence: false },
          { id: "w28", word: "our", start_ms: 10750, end_ms: 10940, probability: 0.98, low_confidence: false },
          { id: "w29", word: "demo", start_ms: 10970, end_ms: 11300, probability: 0.97, low_confidence: false },
          { id: "w30", word: "around", start_ms: 11330, end_ms: 11680, probability: 0.98, low_confidence: false },
          { id: "w31", word: "one", start_ms: 11710, end_ms: 11920, probability: 0.99, low_confidence: false },
          { id: "w32", word: "clear", start_ms: 11950, end_ms: 12280, probability: 0.98, low_confidence: false },
          { id: "w33", word: "promise:", start_ms: 12310, end_ms: 12720, probability: 0.97, low_confidence: false },
          { id: "w34", word: "hands-on", start_ms: 12750, end_ms: 13100, probability: 0.95, low_confidence: false },
          { id: "w35", word: "build", start_ms: 13120, end_ms: 13350, probability: 0.98, low_confidence: false },
          { id: "w36", word: "time", start_ms: 13370, end_ms: 13520, probability: 0.99, low_confidence: false },
          { id: "w37", word: "in", start_ms: 13530, end_ms: 13600, probability: 0.99, low_confidence: false },
          { id: "w38", word: "week", start_ms: 13610, end_ms: 13660, probability: 0.98, low_confidence: false },
          { id: "w39", word: "one.", start_ms: 13665, end_ms: 13700, probability: 0.98, low_confidence: false },
        ],
      },
    ],
    disfluencies: [
      {
        id: "dis-1",
        phrase: "like",
        category: "discourse_marker",
        start_ms: 5600,
        end_ms: 5900,
        needs_review: true,
        dismissed: true,
        context: "Meaningful comparison ('Like many teams before us') — verify before counting.",
      },
      {
        id: "dis-2",
        phrase: "um",
        category: "hesitation",
        start_ms: 7350,
        end_ms: 7700,
        needs_review: true,
        dismissed: false,
        context: "before us, um, we thought",
      },
      {
        id: "dis-3",
        phrase: "so",
        category: "discourse_marker",
        start_ms: 9850,
        end_ms: 10050,
        needs_review: true,
        dismissed: true,
        context: "Intentional transition ('So we rebuilt') — candidate only.",
      },
    ],
    acoustics: {
      duration_ms: 14000,
      voiced_duration_ms: 11900,
      word_count: 39,
      speaking_wpm: 167.1,
      articulation_wpm: 196.6,
      wpm_method: "total_words_over_elapsed_speaking_minutes",
      wpm_unstable_reason: "Sample clip under 20s; interpret WPM as short-window estimate.",
      clipping_detected: false,
      clipping_ratio: 0,
      silence_warning: false,
      confounder_notes: ["Synthetic sample signal — for rehearsal walkthrough only."],
      pitch: {
        voiced_frame_ratio: 0.85,
        p10_hz: 124,
        median_hz: 152,
        p90_hz: 174,
        range_hz: 50,
        method: "yin_voiced_frames",
      },
      loudness_track: [
        { time_ms: 500, relative_dbfs: -12.4 },
        { time_ms: 2000, relative_dbfs: -11.8 },
        { time_ms: 3800, relative_dbfs: -12.6 },
        { time_ms: 4900, relative_dbfs: -52.0 },
        { time_ms: 6200, relative_dbfs: -20.5 },
        { time_ms: 8400, relative_dbfs: -21.2 },
        { time_ms: 10500, relative_dbfs: -13.1 },
        { time_ms: 13000, relative_dbfs: -12.7 },
      ],
      pace_track: [
        { start_ms: 0, end_ms: 5000, wpm: 148 },
        { start_ms: 5000, end_ms: 10000, wpm: 168 },
        { start_ms: 10000, end_ms: 14000, wpm: 210 },
      ],
      pauses: [
        {
          id: "pause-1",
          start_ms: 4200,
          end_ms: 5600,
          duration_ms: 1400,
          classification: "rhetorical_candidate",
        },
      ],
      sections: [
        {
          label: "opening",
          is_estimated_third: true,
          start_ms: 0,
          end_ms: 4666,
          voiced_median_dbfs: -12.2,
          wpm: 129,
          pause_count: 1,
        },
        {
          label: "middle",
          is_estimated_third: true,
          start_ms: 4666,
          end_ms: 9333,
          voiced_median_dbfs: -20.8,
          wpm: 167,
          pause_count: 0,
        },
        {
          label: "closing",
          is_estimated_third: true,
          start_ms: 9333,
          end_ms: 14000,
          voiced_median_dbfs: -12.9,
          wpm: 206,
          pause_count: 0,
        },
      ],
    },
  };
}

export function buildSampleTake(): RecordedTake {
  const wav = buildSyntheticSampleWav();
  const url = typeof URL !== "undefined" ? URL.createObjectURL(wav) : null;
  return {
    id: "take-sample-1",
    label: "Sample rehearsal (synthetic audio & transcript)",
    isSample: true,
    audioBlob: wav,
    audioUrl: url,
    mimeType: "audio/wav",
    durationMs: 14000,
    createdAtIso: new Date().toISOString(),
    analysis: buildSampleAnalysis(),
    framing: null,
  };
}
