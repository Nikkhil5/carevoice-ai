# CareVoice AI — Implementation Plan

**Status:** Pending Architecture Review & Blocker Resolution  
**Stack:** React (Vite + TypeScript), FastAPI (Python), Web Speech API (STT/TTS), Agentplace GPT-6 Luna (`rgbl7wz46hca`)

---

## Phase 1: Blocker Resolution (Prerequisites)
1. **Verify Agentplace Endpoint & Auth:** Obtain the official API/embed/endpoint details for `rgbl7wz46hca.run.agentplace.io` from the Agentplace dashboard.
2. **Confirm Environment:** Verify Python 3.11+ and Node.js 18+ are available locally.

## Phase 2: FastAPI Backend (`/backend`)
1. Initialize FastAPI project with `uvicorn`, `httpx`, `pydantic`, and `python-dotenv`.
2. Implement `POST /api/chat`:
   - Accepts `{ session_id, message, turn_id }`.
   - Maintains in-memory session & booking state.
   - Forwards turn to Agentplace Luna via `httpx.AsyncClient`.
   - Returns `{ reply, booking_state, luna_latency_ms, turn_id }`.
3. Implement `GET /api/health` and `DELETE /api/session/{session_id}`.

## Phase 3: React + TypeScript Frontend (`/frontend`)
1. Scaffold Vite + React + TypeScript app.
2. Build `useVoiceAgent` hook:
   - Integrates `SpeechRecognition` (STT) and `speechSynthesis` (TTS).
   - Implements `AbortController` + `turn_id` gating for barge-in/interruption.
   - Records `t_stt`, `t_llm`, `t_tts_start`, and `t_e2e` latency metrics.
3. Build UI components:
   - Voice Orb / Status Indicator (`IDLE`, `LISTENING`, `PROCESSING`, `SPEAKING`).
   - Live Transcript & Name Correction support.
   - Booking Summary Card (General Consultation, Dental Checkup, Eye Checkup).
   - Latency Telemetry Panel.

## Phase 4: Verification
1. Test full voice booking flow across all three services.
2. Test barge-in interruption mid-sentence.
3. Test name correction mid-conversation.
4. Verify no secrets are exposed in frontend bundle.
