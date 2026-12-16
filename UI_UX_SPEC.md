# TEST-ME — UI/UX, 3D Environment & Animation Specification

This file tracks the visual, spatial, and interactive architecture alongside the original `test-me` master prompt.

## Core Principles
1. **Two Distinct Visual Experiences:**
   - **Workspace Experience:** Midnight Black (`#080A10`), Carbon Navy (`#10131D`), Deep Graphite (`#171B27`), Cosmic Grey (`#202536`) — precision, clean organization, high-readability analytics.
   - **Stage Experience:** Cinematic, spatial WebGL 3D (with SVG fallback) viewed from the speaker's perspective facing the audience.
2. **Real Data Only:** Every chart, heatmap, dashboard counter, radar plot, and comparison curve reflects actual local/session recordings or an explicitly labelled synthetic sample. Never fabricate analytics or AI scores.
3. **Audio & Timing Priority:** Microphone capture (`MediaRecorder`, `Web Audio`) and `MonotonicClock` timing always take priority over 3D rendering; adaptive quality throttles shadows/particles/FPS automatically if needed.
4. **Ephemeral Privacy:** Camera frames never leave browser memory; audio stays session-only unless explicitly downloaded; optional cloud coaching/voice/history require explicit opt-in consent and feature flags.

## Architecture Map
- `apps/web/src/styles/tokens.css`, `animations.css`, `themes.css`: Design tokens, typography (`Geist Sans`, `Manrope`, `Instrument Serif`, `Geist Mono`), and reduced-motion rules.
- `apps/web/src/three/`: Procedural 3D environments (`Auditorium`, `MeetingRoom`, `PitchRoom`), articulated `AudienceCharacter` & `JuryPanel3D`, `AdaptiveQuality` tiers (`low`, `medium`, `high`, `svg_only`).
- `apps/web/src/visualizations/`: Apache ECharts + WaveSurfer synchronized timeline (`SpeechTimeline`, `PitchChart`, `EnergyChart`, `PerformanceRadar`, `ComparisonChart`).
- `apps/web/src/components/navigation/`: Collapsible Academy Sidebar (`Practice`, `Performance`, `Workspace`).
- `apps/web/src/app/`: Cinematic Landing (`/`), Academy Dashboard (`/dashboard`), Stage Customization & Live Room (`/practice`), Practice Arena (`/arena`), Analytics (`/analytics`), History (`/history`), Settings (`/settings`).
