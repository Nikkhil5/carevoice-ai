# CareVoice AI — Healthcare Voice Booking Agent

**Published Agentplace Agent:** `https://rgbl7wz46hca.run.agentplace.io/` (GPT-6 Luna, ID: `rgbl7wz46hca`)  
**Supported Services:** General Consultation, Dental Checkup, Eye Checkup (Test-only demo bookings)

## Architecture
- **Frontend:** React + TypeScript + Vite + Tailwind CSS (`frontend/`)
- **Voice:** Browser Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition` `en-IN` + `speechSynthesis`)
- **Backend:** FastAPI + SQLite + Official Python `mcp` SDK (`Streamable HTTP` to `https://rgbl7wz46hca.run.agentplace.io/mcp`) (`backend/`)

## Quick Start

### 1. Backend
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in Chrome or Edge for full Web Speech API support.

## Running Tests
- **Backend (unit + live Agentplace integration):**
  ```bash
  cd backend && .venv/bin/python -m pytest -v -s
  ```
- **Frontend (Vitest + RTL):**
  ```bash
  cd frontend && npm test
  ```
- **Frontend Production Build:**
  ```bash
  cd frontend && npm run build
  ```
