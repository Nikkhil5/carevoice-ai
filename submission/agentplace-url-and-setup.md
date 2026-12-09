# Agentplace URL & Local Setup Instructions

## Published Agentplace Agent
- **Agent ID:** `rgbl7wz46hca`
- **Public URL:** `https://rgbl7wz46hca.run.agentplace.io/`
- **MCP Endpoint:** `https://rgbl7wz46hca.run.agentplace.io/mcp`
- **Model:** GPT-6 Luna

## Local Development Setup

### 1. Backend (FastAPI)
```bash
cd "/Users/nikhildehal/Desktop/ai agent/backend"
cp .env.example .env   # add SARVAM_API_KEY if using Sarvam TTS/STT
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### 2. Frontend (React + Vite)
```bash
cd "/Users/nikhildehal/Desktop/ai agent/frontend"
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```

### 3. Available Routes
- **Native Agentplace Embed:** `http://127.0.0.1:5173/`
- **Custom Voice (FastAPI + Sarvam):** `http://127.0.0.1:5173/?mode=custom`
- **VAD Voice (Silero VAD + Web Audio Barge-in):** `http://127.0.0.1:5173/?mode=vad`
