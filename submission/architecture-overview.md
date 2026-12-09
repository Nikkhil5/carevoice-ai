# CareVoice AI — CareBridge Family Clinic Architecture Overview

## System Components
1. **Frontend (`frontend/` — React + TypeScript + Vite + Tailwind CSS + Framer Motion):**
   - Preserves three routes:
     - `/` — Native Agentplace embed (`https://rgbl7wz46hca.run.agentplace.io/`)
     - `/?mode=custom` — FastAPI + Agentplace MCP + Browser SpeechRecognition / Sarvam STT (`saaras:v4`) fallback + Sarvam Bulbul v4 Flash streaming TTS + Web Audio playback
     - `/?mode=vad` — Silero VAD (`@ricky0123/vad-web`) + Web Audio `useAudioPlayer` (`stopAllTts()`, `turn_id` stale-response suppression) + Sarvam STT/TTS
   - Showcases all **5 CareBridge Family Clinic services** and **3 specialists** (`Dr. Meera Kapoor`, `Dr. Arjun Malhotra`, `Dr. Sara Thomas`).

2. **Backend (`backend/app/` — FastAPI + SQLite + MCP SDK):**
   - `clinic_catalog.py`: Single source of truth for CareBridge Family Clinic profile, 5 services, 3 specialists + recurring schedules, India `112` emergency / non-emergency medical handoff triage, and phone/email masking (`mask_phone`, `mask_email`).
   - `database.py`: Async SQLite (`sessions`, `messages`, `mock_slots`, `demo_bookings`, and session-isolated `appointment_requests`).
   - `mcp_client.py`: Persistent Streamable HTTP MCP client to `https://rgbl7wz46hca.run.agentplace.io/mcp` (GPT-6 Luna).
   - `tts_service.py` & `stt_service.py`: Server-side Sarvam Bulbul v4 Flash TTS streaming and Saaras v4 STT fallback (API keys kept strictly in `backend/.env`).

## API Endpoints
- `GET /health` — SQLite + Agentplace MCP readiness
- `GET /api/agent/info` — Agentplace `getAgentInfo` metadata
- `GET /api/clinic/info` — CareBridge clinic profile, 5 services, 3 specialists
- `GET /api/clinic/specialists/schedule` — Recurring specialist schedule & unavailable-provider alternatives
- `POST /api/sessions` — Create isolated app + Agentplace session
- `POST /api/sessions/{session_id}/messages` — Send turn to Luna with availability & medical-safety context
- `POST /api/sessions/{session_id}/appointment-requests` — Validate & persist session-scoped request (pending staff verification)
- `GET /api/sessions/{session_id}/appointment-requests` — List session-scoped requests with masked contact info
- `GET /api/availability` & `GET /api/bookings` — Deterministic simulated slot lookup & demo bookings
- `POST /api/tts/stream` & `POST /api/stt` — Sarvam TTS streaming & STT transcription
