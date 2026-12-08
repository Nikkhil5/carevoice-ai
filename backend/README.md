# CareVoice AI — Backend (FastAPI + Agentplace MCP)

## Setup
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

## Run Server
```bash
cd backend
source .venv/bin/activate
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

## Run Tests
```bash
cd backend
source .venv/bin/activate
pytest -v -s
```

## API Endpoints
- `GET /health` — Backend & Agentplace MCP readiness
- `POST /api/sessions` — Create application + Agentplace session
- `POST /api/sessions/{session_id}/messages` — Send message to GPT-6 Luna
- `GET /api/sessions/{session_id}/history` — Retrieve conversation history
- `GET /api/agent/info` — Retrieve verified Agentplace agent metadata
