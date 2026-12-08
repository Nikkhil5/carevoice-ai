# CareVoice AI — Native Agentplace Voice Embed vs. Custom Application

## 1. Isolated Native Embed Page
- **File:** [agentplace-native-test.html](file:///Users/nikhildehal/Desktop/ai%20agent/frontend/public/agentplace-native-test.html)
- **Dashboard Link:** Added **"Native Embed Test"** link in [Header.tsx](file:///Users/nikhildehal/Desktop/ai%20agent/frontend/src/components/Header.tsx).
- **Isolation:** Completely isolated from FastAPI (`localhost:8000`), MCP client, SQLite, and Sarvam Bulbul v4 Flash.

## 2. How to Run & Test
1. Start the frontend:
   ```bash
   cd frontend
   npm run dev
   ```
2. Open `http://localhost:5173/agentplace-native-test.html` in Chrome (or click **Native Embed Test** in the CareVoice AI header).
3. Click **"Talk to Care Appointment Demo"** in the bottom-right corner, allow microphone access, and run the General Consultation booking scenario.

## 3. Browser Verification Observed
- Verified in headless browser on `http://127.0.0.1:5173/agentplace-native-test.html`:
  - Heading `CareVoice AI — Native Agentplace Voice Test` rendered.
  - `https://agentplace.io/admin/embed/v1.js` injected `<dialog class="agentplace-embed-dialog" data-mode="collapsed" open>` with an iframe pointing to `https://rgbl7wz46hca.run.agentplace.io/embed.html?...`.
  - Clicking **"Talk to Care Appointment Demo"** expanded the dialog (`data-mode="expanded"`) displaying `"Care Appointment Demo"`, `"Connecting"`, `"Mute microphone"`, and `"End voice"`.
- **Manual Test Required:** Live microphone speech capture, spoken audio output, and subjective voice quality/latency inside the native iframe must be tested manually in Chrome with a physical mic and speakers.

## 4. Comparison: Native Agentplace Embed vs. Custom CareVoice AI

| Dimension | Native Agentplace Embed (`v1.js`) | Custom CareVoice AI (React + FastAPI + Sarvam) |
|---|---|---|
| **Integration Effort** | Single `<script>` tag | React + TypeScript + FastAPI + MCP SDK + Sarvam TTS |
| **Underlying Agent** | GPT-6 Luna (`rgbl7wz46hca`) | GPT-6 Luna (`rgbl7wz46hca`) |
| **Internal STT/TTS Visibility** | **Not exposed** (black-box iframe runtime) | **Explicit** (`SpeechRecognition en-IN` + Sarvam `bulbul:v4-flash`) |
| **Stage-by-Stage Latency Telemetry** | **Not exposed** to parent page | **Measured** (`Speech → Final`, `Backend`, `MCP`, `TTS TTFB`, `E2E`) |
| **Custom Healthcare Booking Summary** | Not rendered in host app | Live structured **Booking Summary** card with name-correction sync |
| **Interruption / Barge-in Control** | Managed internally by Agentplace (`Mute` / `End voice`) | Explicit **Interrupt & Speak** (`audio.pause()` + `AbortController`) |
| **Local Persistence & Auditability** | Hosted on Agentplace (`Request history` in widget) | Local SQLite DB (`sessions`, `messages`, `mcp_latency_ms`) |
