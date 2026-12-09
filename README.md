# CareVoice AI — CareBridge Family Clinic Voice Agent

**Published Agentplace Agent:** https://rgbl7wz46hca.run.agentplace.io/  
**Agent ID:** `rgbl7wz46hca` · **Model:** Agentplace-hosted GPT-6 Luna

CareVoice AI is a demonstration healthcare receptionist experience for CareBridge Family Clinic. It explains clinic services, specialist schedules, gathers appointment preferences and contact details, and prepares a request for staff verification. It does **not** connect to a real clinic calendar or confirm real appointments.

## Clinic knowledge base

The fictional CareBridge demo knowledge base contains:
- Five services: General Consultation; Preventive Health Consultation; Fever, Cold & Cough Consultation; Dental Check-up; Eye Check-up.
- Three fictional specialist profiles and their listed schedules.
- Patient intake, unavailable-specialist handling, privacy guidance and medical escalation rules.

See `docs/knowledge-base/` and `submission/CareBridge_Clinic_Knowledge_Base_Enterprise_v2.pdf`.

## Architecture

- **Frontend:** React, TypeScript, Vite, Tailwind CSS and Framer Motion.
- **Backend:** FastAPI and SQLite.
- **Agent:** Agentplace-hosted GPT-6 Luna through the official MCP Streamable HTTP endpoint.
- **Speech:** Sarvam STT/TTS and browser audio features, depending on the route.
- **Voice routes:** `/` (Native Agentplace embed), `/?mode=custom` (custom backend/MCP path), `/?mode=vad` (Silero VAD experiment).

## Local setup

### Backend
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Add required provider credentials only if using the corresponding Sarvam features.
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

Open `http://127.0.0.1:5173/`.

## Tests

### Backend
```bash
cd backend
.venv/bin/python -m pytest tests/test_unit.py tests/test_availability.py tests/test_carebridge_scenarios.py -v
```
Reported local result: **13 passed**.

### Frontend
```bash
cd frontend
npm test
npm run build
```
Reported result: **23 tests passed** and production build succeeded.

The published Agentplace live acceptance results are documented separately in `submission/four-scenario-test-report.md`. Live browser/MCP outcomes and local automated tests are distinct evidence types.

## Submission package

- `submission/CareBridge_Clinic_Knowledge_Base_Enterprise_v2.pdf`
- `submission/architecture-overview.md`
- `submission/four-scenario-test-report.md`
- `submission/agentplace-url-and-setup.md`
- `submission/known-limitations-and-disclosures.md`

## Demo and safety disclosures

All clinic and specialist data are fictional. Appointment requests are prepared for staff verification only. No real calendar, EHR, communication/notification system or human staff handoff is connected. The agent must not claim that a real appointment has been booked or that a staff member has been contacted.

Host-controlled barge-in on the Native cross-origin embed is not exposed. Real hardware microphone/speaker full-duplex interruption on the Custom/VAD routes has not been verified.
