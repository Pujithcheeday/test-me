# test-me Roadmap

## Vision
`test-me` is a local-first virtual speaking academy & rehearsal studio for speakers preparing speeches, Toastmasters evaluations, and startup pitches from a Windows laptop.

## Milestones

- [x] **Milestone A — Local rehearsal first**
  - 3-step Stage Setup (`Purpose`, `Room`, `Sound check`), presets (`5/6/7`, `2/2:30/3`, `1/1:30/2`), camera-off & audio-only modes
  - Live mic level meter, clipping/silence warnings, 10s walk-back countdown, Space/keyboard shortcuts
  - Uninterrupted Live Room with monotonic clock, tabular 64–96 px timer, colour+shape+label timing signals, collapsible notes, ephemeral camera preview
  - Review & Retry: WaveSurfer playback, speed control, timestamped notes, 15–60s section selection, focused retry & side-by-side comparison, explicit audio download, guaranteed track/URL cleanup

- [x] **Milestone B — Local transcription and evidence tracks**
  - FastAPI loopback companion (`apps/api`) with bounded worker (`concurrency=1`), FFmpeg decoding, monotonic ms alignment
  - `faster-whisper` word-timestamped transcription (`small`, CPU `int8` default, explicit CUDA check, editable transcript with versioned re-analysis)
  - Acoustic pipeline: WPM vs articulation rate, internal pauses (excluding edges), voiced-frame YIN pitch percentiles, relative dBFS with confounder notes, longest-phrase disfluency candidates with dismissal, Opening/Middle/Closing thirds comparison

- [x] **Milestone C — Rubrics, grounded coaching, evaluation contest, pitch Q&A**
  - Editable rubric entry + local TXT/PDF extraction with page refs & manual paste fallback
  - Optional Gemini coaching with just-in-time consent, PII redaction, strict Pydantic evidence-ID & quote grounding, rate/token caps
  - Evaluation Contest two-speech workflow & Pitch Jury Q&A mode

- [x] **Milestone D — Interactive 3D audience, guided framing, optional voice, opt-in history**
  - Modular procedural 3D environments (`Auditorium`, `MeetingRoom`, `PitchRoom`, `Personal Mirror`) with articulated `AudienceCharacter`s, `JuryPanel3D`, adaptive quality tiers, and automatic SVG fallback
  - Browser-local framing summary logic & optional ElevenLabs jury voice with browser fallback
  - Opt-in Supabase Auth & PostgreSQL schema + owner-scoped RLS migrations + PyJWT JWKS verification

- [x] **Milestone E & UI/UX Academy Elevation — Design system, ECharts, Cinematic Landing, CI & Docs**
  - Midnight Black / Carbon Navy / Electric Violet design tokens (`DESIGN_SYSTEM.md`, `UI_UX_SPEC.md`)
  - Collapsible Academy Sidebar (`/dashboard`, `/stages`, `/arena`, `/analytics`, `/practice`, `/history`, `/settings`)
  - Apache ECharts synchronized `SpeechTimeline` & real session `ComparisonChart` + PDF/Print export
  - Skippable GSAP cinematic landing hero & 5-section scroll storytelling (`/`)
  - Pytest, Vitest, Playwright E2E, GitHub Actions CI, `README.md`, `ROADMAP.md`, `HANDOFF.md`
