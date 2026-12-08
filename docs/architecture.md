# CareVoice AI — System Architecture & Technical Discovery

**Role:** Principal Software Architect  
**Project:** CareVoice AI (Healthcare Voice Booking Agent)  
**Agent:** Agentplace — GPT-6 Luna (`rgbl7wz46hca`)  
**Published URL:** `https://rgbl7wz46hca.run.agentplace.io/`  
**Services:** General Consultation, Dental Checkup, Eye Checkup  

---

## 1. Workspace Inspection
- **Directory:** `/Users/nikhildehal/Desktop/ai agent`
- **Current State:** Empty workspace (no existing frontend, backend, or configuration files).

---

## 2. Agentplace Integration Discovery

### 2.1 Official Capabilities
Based on Agentplace (`agentplace.io`) public documentation:
- **Hosted Runtime:** Published agents run on dedicated URLs (`https://<agent-id>.run.agentplace.io/`) with adaptive text/voice interfaces and dynamic UIs.
- **MCP (Model Context Protocol):** Agentplace supports MCP-compliant tool servers and *MCP Apps* (returning structured data + interactive UI) for connecting agents to external calendars, CRMs, and databases.
- **Embeds & Widgets:** Agentplace focuses on standalone agent web apps, with publishing/embed options (iframe/script snippets) configured inside the agent's **Publish / Share / Embed** dashboard.
- **Programmatic APIs:** Public documentation references developer tooling and token-based authentication for backend integrations, but **does not publicly document a generic unauthenticated REST `/chat` or `/completions` endpoint** for `run.agentplace.io`.

### 2.2 Native Agentplace Voice Widget vs. Custom Voice Prototype
| Requirement | Native Agentplace Widget / Iframe | Custom React + FastAPI + Luna |
|---|---|---|
| Custom Healthcare UI & Branding | Limited to Agentplace hosted UI | Full control in React + TypeScript |
| Custom Interruption (Barge-in) Handling | Controlled by Agentplace runtime | Full client-side control (`speechSynthesis.cancel()`, aborting in-flight requests) |
| End-to-End Latency Telemetry | Not exposed to host page | Full stage-by-stage timing (STT, Backend/Luna, TTS) |
| Name Correction & Booking State | Internal to Agentplace UI | Explicit state machine + Luna context |
| **Verdict** | **Insufficient** for custom voice prototype & telemetry requirements | **Recommended**, provided an official API/MCP/bridge endpoint is confirmed |

### 2.3 Verified Integration Approach & Remaining Blockers
Because we **must not assume undocumented APIs** or replace GPT-6 Luna:
1. **Primary Target (Backend Proxy):** FastAPI acts as the single orchestration boundary between React and Agentplace Luna, keeping any API keys/tokens server-side.
2. **Remaining Blockers (Require User/Dashboard Verification):**
   - **Blocker 1 — Official API / Endpoint Details:** The exact HTTP/SSE/WebSocket endpoint and auth header (if any) for `rgbl7wz46hca.run.agentplace.io` must be retrieved from the Agentplace dashboard (**Publish / Share / Embed / API** settings).
   - **Blocker 2 — MCP / Webhook Direction:** Confirm whether FastAPI should call Agentplace's exposed endpoint, or if Agentplace Luna should also call a FastAPI MCP server for booking persistence.

---

## 3. Browser STT & TTS Evaluation

To keep the prototype simple, zero-cost, and low-latency without exposing third-party speech API keys in the frontend:

- **Speech-to-Text (STT): Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`)**
  - *Pros:* Native browser support (Chrome/Edge/Safari), zero backend audio streaming overhead, built-in interim results for responsive UI and barge-in detection, no API key required.
  - *Cons:* Browser-dependent accuracy (best in Chromium), requires microphone permission, no custom acoustic model.
- **Text-to-Speech (TTS): Web Speech API (`window.speechSynthesis`)**
  - *Pros:* Instant local playback, zero network TTS latency, built-in `speechSynthesis.cancel()` for immediate interruption (barge-in).
  - *Cons:* Voice quality varies by OS/browser.

---

## 4. System Architecture

```mermaid
flowchart LR
    User["Patient (Voice / Text)"] -->|Mic / Speaker| React["React + TypeScript UI"]
    subgraph Browser ["Browser Client"]
        React --> STT["Web Speech API (STT)"]
        React --> TTS["Web Speech API (TTS)"]
        React --> Metrics["Latency Telemetry"]
    end
    React -->|HTTPS / SSE| FastAPI["FastAPI Backend"]
    subgraph Backend ["FastAPI Orchestrator"]
        FastAPI --> Session["Session & Booking State"]
        FastAPI --> Proxy["Agentplace Client"]
    end
    Proxy -->|HTTPS + Server-Side Auth| Luna["Agentplace GPT-6 Luna (rgbl7wz46hca)"]
```

### Component Responsibilities
1. **React + TypeScript Frontend:**
   - Voice state machine (`IDLE`, `LISTENING`, `PROCESSING`, `SPEAKING`, `INTERRUPTED`).
   - Captures STT transcripts, handles barge-in, renders live transcript + booking summary card + latency metrics.
2. **FastAPI Backend:**
   - Manages `session_id`, conversation history, and structured booking state (`service`, `patient_name`, `preferred_date`, `preferred_time`, `status`).
   - Proxies user turns to Agentplace GPT-6 Luna using server-side credentials (never exposed to browser).
   - Measures server-side Luna round-trip latency.
3. **Agentplace GPT-6 Luna (`rgbl7wz46hca`):**
   - Core conversational intelligence for healthcare booking across **General Consultation**, **Dental Checkup**, and **Eye Checkup**.

---

## 5. Conversation Flow, State, Interruption & Name Corrections

### 5.1 Conversation & Booking State
Each session tracks:
- `session_id` (UUID)
- `booking_state`: `{ service, patient_name, date, time, confirmed }`
- `turn_id` (monotonically increasing integer to discard stale responses after interruption)

### 5.2 Interruption (Barge-in) Handling
1. While `SPEAKING`, if the user clicks **Interrupt** or starts speaking (VAD / `onstart` / interim STT result):
2. Frontend immediately calls `window.speechSynthesis.cancel()`.
3. Frontend aborts any in-flight `fetch` via `AbortController` and increments `turn_id`.
4. New utterance is captured and sent with the updated `turn_id`.

### 5.3 Name Corrections
- When the user says *"Actually, my name is spelled N-i-k-h-i-l"* or *"Change my name to..."*, the transcript is sent to Luna with the current `booking_state` context so Luna acknowledges the correction and updates the confirmed name.

---

## 6. End-to-End Latency Measurement

We measure each stage with `performance.now()` (client) and `time.perf_counter()` (server):

1. **STT Finalization (`t_stt`):** Speech end → final transcript ready.
2. **Network + FastAPI + Luna (`t_llm`):** Request sent from React → first/complete response from FastAPI (with `X-Luna-Latency-Ms` header).
3. **TTS Start (`t_tts_start`):** Response received → `speechSynthesis.speak()` `onstart` event.
4. **End-to-End Voice Latency (`t_e2e`):** `t_stt_end` → `t_tts_start`.

---

## 7. Security Considerations & Technical Limitations

- **No Frontend Secrets:** All Agentplace API keys/tokens reside in FastAPI environment variables (`.env`).
- **CORS & Input Validation:** FastAPI restricts CORS to the React origin and validates all payloads with Pydantic.
- **Healthcare Privacy:** Prototype should display a clear notice not to enter real PHI (Protected Health Information).
- **Technical Limitations:**
  - Web Speech API `SpeechRecognition` is not supported in Firefox without flags; Chromium-based browsers are recommended.
  - `speechSynthesis` voice quality depends on the host OS.
  - Exact Agentplace API contract must be confirmed from the dashboard before backend integration is coded.
