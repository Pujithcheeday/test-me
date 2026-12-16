# test-me

**Local-first speech, evaluation, and pitch rehearsal studio** designed for standing a few steps from a Windows laptop.

Practise for five minutes, spot where your voice faded or rushed, hear the exact evidence, and retry just that 15–60 second passage side by side.

---

## Architecture

```mermaid
flowchart LR
  Browser["Next.js App (apps/web)"] -->|"Web Audio / MediaRecorder"| Ephemeral["In-Memory Audio & Ephemeral Camera"]
  Browser -->|"Lazy R3F 3D / SVG Fallback"| Stage["Theatre Stage (3 / 12 / 40 seats)"]
  Browser -->|"POST /api/analysis (loopback)"| API["FastAPI Companion (apps/api)"]
  API -->|"Worker (concurrency=1)"| FFmpeg["FFmpeg -> Mono 16kHz PCM"]
  FFmpeg --> Whisper["faster-whisper (CPU int8 local cache)"]
  FFmpeg --> Acoustics["Relative dBFS, Pauses, Voiced Pitch, WPM"]
  API -.->|"Opt-in + Consent + Redacted"| Gemini["Gemini Coaching / Jury Q&A"]
  API -.->|"Opt-in + Consent"| Eleven["ElevenLabs Stock Voice"]
  Browser -.->|"Opt-in + Owner RLS"| Supabase["Supabase Auth & Summary History"]
```

---

## Privacy & Data Retention

| Data Type | Default Storage | Persistence | Leaves Device? |
| :--- | :--- | :--- | :--- |
| Camera video / frames | Browser memory only | **Cleared immediately** on exit/stop | **Never** |
| Audio recording | Browser memory (`Blob` URL) | Session-only; cleared on reload unless you click **Download audio** | Sent only to local `127.0.0.1:8000` for analysis; temp file deleted on completion/cancel |
| Transcript & acoustic tracks | Session memory | Session-only by default | Only redacted text excerpts if you explicitly approve Cloud Coaching |
| Last focus goal & preferences | Browser `localStorage` | Persisted locally (no audio/video) | Never |
| Opt-in summary history | Supabase PostgreSQL (`ENABLE_HISTORY=true`) | Owner-scoped RLS (`profiles`, `rubrics`, `sessions`, `attempts`, `metric_summaries`, `observations`, `practice_goals`) | Only when signed in & consented |

---

## Quick Start (Windows PowerShell)

### 1. Frontend (`apps/web`)
```powershell
npm.cmd --prefix apps/web install
npm.cmd --prefix apps/web run dev
```
Open `http://localhost:3000` in Chrome or Edge.
> **Note:** On Windows systems where `npm.ps1` is blocked by PowerShell ExecutionPolicy, invoke `npm.cmd` and `npx.cmd`.

### 2. Local Companion API (`apps/api`)
```powershell
& "apps\api\.venv\Scripts\python.exe" -m uvicorn app.main:app --app-dir apps/api --host 127.0.0.1 --port 8000 --reload
```
Verify health: open `http://127.0.0.1:8000/api/health`.

### 3. Environment Configuration
Copy `.env.example` to `apps/web/.env.local` and `apps/api/.env`. Never commit `.env` or `.env.local`.
All optional cloud integrations (`ENABLE_CLOUD_COACHING`, `ENABLE_CLOUD_VOICE`, `ENABLE_HISTORY`) default to `false` so you can rehearse completely offline with zero keys.

---

## Local Transcription Model Setup (`faster-whisper`)

`test-me` defaults to `TRANSCRIBE_MODEL=small` on `TRANSCRIBE_DEVICE=cpu` (`int8`) and does **not** automatically download large models at runtime.

To cache the compact multilingual `small` model (~460 MB) explicitly into `apps/api/model_cache`:
```powershell
& "apps\api\.venv\Scripts\python.exe" -c "from faster_whisper import WhisperModel; WhisperModel('small', device='cpu', compute_type='int8', download_root='apps/api/model_cache')"
```
To test CUDA on an NVIDIA RTX 4050 after verifying CUDA libraries are installed, set `TRANSCRIBE_DEVICE=cuda` in `apps/api/.env`. If the model is not cached locally, the app keeps recording, playback, acoustic tracks, and manual notes working and marks transcription as unavailable.

---

## Feature Status & Honest Known Limitations

- **Implemented & Verified (Offline):**
  - Practice studio setup (`Purpose`, `Room`, `Sound check`), presets (`5/6/7`, `2/2:30/3`, `1/1:30/2`), audio-only mode, 10s walk-back countdown, monotonic clock, Space pause/resume, Escape-safe fullscreen.
  - Waveform playback (`wavesurfer.js`), playback speed, timestamped notes, 15–60s section retry, side-by-side comparison, local audio download, synthetic sample rehearsal.
  - FastAPI loopback acoustic pipeline (FFmpeg decode, relative dBFS, internal pauses excluding edges, voiced YIN pitch percentiles, WPM vs articulation rate, opening/middle/closing thirds, longest-phrase disfluency candidates with dismissal).
  - TXT & text-based PDF rubric extraction (with manual paste fallback), PII redaction, Pydantic segment/quote grounding validation, evaluation contest scratchpad, pitch jury Q&A, lazy R3F 3D stage + SVG fallback, Supabase RLS migrations.
- **Known Limitations:**
  - Speech recognition models (`faster-whisper`) can omit disfluencies (`um`, `uh`) or mis-transcribe accented proper nouns; zero detections never prove zero fillers, and users should verify/edit the transcript before cloud coaching.
  - On Python 3.15 Windows, `av` and `onnxruntime` lack prebuilt wheels, so `apps/api` decodes audio via `imageio-ffmpeg` and runs energy-calibrated VAD instead of Silero VAD. Python 3.12 is recommended for full native `faster-whisper` VAD support.
  - Cloud Gemini coaching, ElevenLabs jury voice, and Supabase cloud history require valid user-supplied credentials and explicit feature flags (`true`); they are disabled in automated CI tests.

---

## Windows Troubleshooting

- **Microphone blocked:** Use `http://localhost:3000` (not `http://0.0.0.0:3000`) and allow mic access in Chrome/Edge site settings and Windows Privacy → Microphone.
- **125% Display Scaling:** Timer sizes (`64px` / `80px` / `96px`) use tabular numerals and responsive layouts tested at `390px`, `768px`, `1366px`, and `1920px`.
- **WebGL disabled / slow laptop:** Open **Settings** and select **SVG theatre only** or **30 fps battery saver**; media capture runs independently of stage frame rate.
