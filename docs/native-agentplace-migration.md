# CareVoice AI — Native Agentplace Voice Migration (Phase 1)

**Published Agent:** `https://rgbl7wz46hca.run.agentplace.io/` (GPT-6 Luna, ID: `rgbl7wz46hca`)

## 1. Summary of Changes
Migrated the primary CareVoice AI dashboard (`/`) to the official **Native Agentplace Voice Embed** (`https://agentplace.io/admin/embed/v1.js`, `data-controls="voice"`), removing the custom voice orb, FastAPI/MCP `askAgent` routing, Sarvam TTS, browser `SpeechRecognition`, and browser `SpeechSynthesis` from the primary user flow.

### Files Created / Modified
- **Created:** [useAgentplaceEmbed.ts](file:///Users/nikhildehal/Desktop/ai%20agent/frontend/src/hooks/useAgentplaceEmbed.ts) — Idempotent loader that injects `v1.js` exactly once across React re-renders and StrictMode.
- **Created:** [NativeVoicePanel.tsx](file:///Users/nikhildehal/Desktop/ai%20agent/frontend/src/components/NativeVoicePanel.tsx) — Primary voice card guiding users to the bottom-right **Talk to Care Appointment Demo** launcher and listing the 3 supported services.
- **Modified:** [App.tsx](file:///Users/nikhildehal/Desktop/ai%20agent/frontend/src/App.tsx) — Defaults `/` to `NativeCareVoiceDashboard`; preserves `CustomCareVoiceDashboard` at `?mode=custom` as a zero-downtime rollback path.
- **Modified:** [Header.tsx](file:///Users/nikhildehal/Desktop/ai%20agent/frontend/src/components/Header.tsx) — Shows `Agentplace Embed` status and `Custom Rollback` link in native mode.
- **Modified:** [BookingSummaryCard.tsx](file:///Users/nikhildehal/Desktop/ai%20agent/frontend/src/components/BookingSummaryCard.tsx) & [PerformancePanel.tsx](file:///Users/nikhildehal/Desktop/ai%20agent/frontend/src/components/PerformancePanel.tsx) — Added `nativeMode` notices stating that live booking sync and internal STT/LLM/TTS latency stages are not exposed by Agentplace's cross-origin iframe.
- **Modified:** [App.test.tsx](file:///Users/nikhildehal/Desktop/ai%20agent/frontend/src/test/App.test.tsx) — Added native-mode unit tests alongside the `?mode=custom` rollback suite.
- **Preserved Intact:** `backend/` (FastAPI, MCP client, Sarvam TTS, SQLite) and custom hooks (`useConversationManager.ts`, `useSpeechRecognition.ts`, `useSpeechSynthesis.ts`, `VoiceAssistantPanel.tsx`, `ConversationPanel.tsx`).

## 2. Known Limitations
- **No Fake Booking Sync:** Agentplace runs in an isolated cross-origin iframe (`https://rgbl7wz46hca.run.agentplace.io/embed.html`) and does not emit booking state or conversation transcript events to the host page.
- **No Internal Latency Exposure:** Stage-by-stage STT, LLM, and TTS timings are internal to Agentplace and cannot be measured by the host dashboard.

## 3. Rollback Instructions
- **Runtime Rollback (Instant):** Open `http://localhost:5173/?mode=custom` (or click **Custom Rollback** in the header) and ensure FastAPI is running on port `8000`.
- **Code Rollback:** In `frontend/src/App.tsx`, render `CustomCareVoiceDashboard` unconditionally as the default route.
