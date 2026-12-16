# HANDOFF.md — test-me

**Last Updated:** 2026-12-16
**Current Status:** All master prompt milestones (A–E) and UI/UX Academy + 3D + ECharts enhancements implemented and verified.

## What Runs & Exact Startup Commands (Windows PowerShell)
- **Web (`apps/web`):**
  ```powershell
  npm.cmd --prefix apps/web run dev
  ```
  Runs on `http://localhost:3000`.
- **Companion API (`apps/api`):**
  ```powershell
  & "apps\api\.venv\Scripts\python.exe" -m uvicorn app.main:app --app-dir apps/api --host 127.0.0.1 --port 8000 --reload
  ```
  Runs on `http://127.0.0.1:8000` (health: `/api/health`).

## Tests Executed & Verified
- `apps/api`:
  - `ruff check apps/api` -> **Passed (0 errors)**
  - `pytest apps/api/tests -v` -> **5/5 passed**
- `apps/web`:
  - `npm.cmd --prefix apps/web run typecheck` -> **Passed**
  - `npm.cmd --prefix apps/web run lint` -> **Passed**
  - `npm.cmd --prefix apps/web run test` -> **4 files, 8/8 Vitest tests passed**
  - Isolated E2E build (`NEXT_DIST_DIR=.next-e2e`) + `npm.cmd --prefix apps/web run test:e2e` -> **4/4 Playwright E2E specs passed** (cinematic landing + zero console/hydration errors + sample demo, `/dashboard` `/stages` `/arena` `/analytics`, full synthetic mic rehearsal + spacebar pause + retry comparison, reduced-motion + keyboard focus + 390/1366 viewports).

## Key Architecture Files
- Design System & Specs: `UI_UX_SPEC.md`, `DESIGN_SYSTEM.md`, `apps/web/src/styles/{tokens,animations,themes}.css`
- Modular 3D (`apps/web/src/three/`): `environments/{Auditorium,MeetingRoom,PitchRoom}.tsx`, `characters/AudienceCharacter.tsx`, `jury/JuryPanel3D.tsx`, `performance/AdaptiveQuality.ts`
- Visualizations (`apps/web/src/visualizations/`): `SpeechTimeline.tsx`, `ComparisonChart.tsx`
- Pages: `/` (Cinematic Landing), `/dashboard`, `/stages`, `/arena`, `/analytics`, `/practice`, `/history`, `/settings`
- Backend (`apps/api/app/`): `main.py`, `audio.py`, `transcriber.py`, `disfluency.py`, `coaching.py`, `jobs.py`, `auth.py`

## Security & Environment Notes
- `.env.example` contains empty placeholders and `false` defaults only; never commit secrets or `.env` / `.env.local`.
- Use `npm.cmd` / `npx.cmd` on Windows when `npm.ps1` is blocked by ExecutionPolicy.
