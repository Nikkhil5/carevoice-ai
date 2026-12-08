# CareVoice AI — Final Acceptance & QA Report

**Published Agentplace Agent:** `https://rgbl7wz46hca.run.agentplace.io/` (GPT-6 Luna, ID: `rgbl7wz46hca`)  
**Repository Readiness:** `.gitignore` excludes `backend/.env`, `backend/.venv/`, `backend/*.db`, `frontend/node_modules/`, and `frontend/dist/`. Zero hardcoded secrets in `backend/app/` or `frontend/src/`.

---

## 1. Automated Unit Tests (Mocked / Isolated)
- **Frontend (`npm test`, Vitest + RTL):** **7/7 passed**
  - Initial state & connection badges
  - Session creation, message submission & Luna response display
  - Duplicate in-flight message submission prevention
  - Backend error handling (`502`)
  - Light/dark theme toggle
  - Name correction (`"Nikhil"` → `"Sorry, my full name is Nikhil Dehal."`)
  - Standalone full name extraction (`"Nikhil Dey"`) & Markdown bold rendering
- **Backend Unit Tests (`pytest tests/test_unit.py`):** **4/4 passed**
  - Invalid session ID (`404`)
  - Empty message validation (`422`)
  - Agentplace timeout (`504`)
  - Agentplace unavailable (`502`)
- **Frontend Production Build (`npm run build`):** Passed (`tsc -b && vite build`, `0` errors).

---

## 2. Live Integration Tests (Real Agentplace MCP & Sarvam Bulbul v4 Flash)
- **Backend Live Integration (`pytest tests/test_integration.py`):** **3/3 passed** (`24.76s` total suite)
  - `test_live_health_and_agent_info` — Passed
  - `test_live_session_multiturn_and_history` — Passed (`Turn 1: mcp=2686.87ms`, `Turn 2: mcp=2445.79ms`)
  - `test_live_concurrent_session_isolation` — Passed
- **Four Mandatory Booking Scenarios (Live FastAPI + GPT-6 Luna):**
  1. **Normal Booking (`General Consultation`):** Passed — collected service, name, date, time, and test booking summary.
  2. **Name Correction:** Passed — `"Nikhil"` → `"Sorry, my full name is Nikhil Dehal."` → updated to `Nikhil Dehal`.
  3. **Service Change / Interruption:** Passed — `"Dental Checkup"` → `"Wait, I want an Eye Checkup instead."` → switched in same session.
  4. **Unclear Phrase:** Passed — `"I need a checkup sometime next week."` → Luna asked for service clarification.
- **10-Turn Persistent MCP Benchmark:**
  - `HTTP avg = 3070.11 ms`, `p50 = 2822.74 ms`, `p95 = 4710.24 ms` (**-48.5%** vs `5964.31 ms` per-request baseline).
- **Live Sarvam Bulbul v4 Flash (`en-IN`, `mp3`) Streaming:**
  - `aparna_hi_customer`: `200 OK`, `audio/mpeg`, TTFB `401.66 ms`, `121,208 bytes`.
  - `sanchita_en_insurance`: `200 OK`, `audio/mpeg`, TTFB `341.50 ms`, `114,938 bytes`.
  - Fallback to Browser `SpeechSynthesis` verified when Sarvam returns `503`.

---

## 3. Manual Browser Tests Required (Chrome)
Because automated headless tests cannot capture physical microphone audio or verify speaker output:
1. Open `http://127.0.0.1:5173` in Chrome with backend running on `http://127.0.0.1:8000`.
2. Verify **Start Conversation** grants microphone permission and transcribes `en-IN` speech.
3. Audition both **Aparna** and **Sanchita** voices in the dropdown.
4. Click **Interrupt & Speak** mid-playback and verify Sarvam audio stops immediately.
5. Verify **Performance Panel** shows `Speech → Final Transcript`, `Final Transcript → Backend`, `Luna MCP Round-Trip`, `TTS Request → First Audio`, and `Final Transcript → First Audio` with consistent boundaries.

---

## 4. Final Demo Recording Script (2–3 Minutes)
1. **Intro (15s):** Show CareVoice AI UI, `Backend: Connected`, `Luna MCP: Connected`, toggle Light/Dark mode.
2. **Scenario 1 — Normal Booking (35s):** Click **Start Conversation**, say *"I want to book a General Consultation"*, give name & date, show Markdown-rendered chat & **Booking Summary**.
3. **Scenario 2 — Name Correction (25s):** Say *"My name is Nikhil"*, then *"Sorry, my full name is Nikhil Dey"*, show **Booking Summary** updating to `Nikhil Dey`.
4. **Scenario 3 — Interruption (25s):** While Sarvam audio plays, click **Interrupt & Speak** and say *"Wait, I want an Eye Checkup instead."* Show audio stops immediately and summary switches to `Eye Checkup`.
5. **Scenario 4 — Unclear Phrase & Telemetry (20s):** Ask *"I need a checkup sometime next week"*, show Luna clarifying, and highlight the **Latency Telemetry** panel.

---

## 5. Final Submission Checklist & Remaining Blockers
- [x] Published Agentplace URL (`https://rgbl7wz46hca.run.agentplace.io/`)
- [x] GitHub-ready repo (`.gitignore` + `.env.example`, no exposed secrets)
- [x] Backend `pytest`: **7/7 passed**
- [x] Frontend `vitest`: **7/7 passed**; `vite build`: **passed**
- [x] Live Sarvam Bulbul v4 Flash streaming verified (`aparna_hi_customer` & `sanchita_en_insurance`)
- **Remaining Blocker:** Manual Chrome microphone + speaker recording pass before final submission.
