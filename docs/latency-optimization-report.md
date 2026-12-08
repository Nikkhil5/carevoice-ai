# CareVoice AI — Latency Optimization & Voice Validation Report

## 1. Root Cause Analysis & Fixes
1. **Per-Request MCP Handshake Overhead:** `AgentplaceMCPClient._call_tool()` previously opened a new `streamable_http_client` connection + `ClientSession` + `session.initialize()` on every turn. Refactored to reuse a persistent `ClientSession` via `AsyncExitStack` and `asyncio.Lock`.
2. **Frontend TTS Wiring Gap:** `useConversationManager.ts` originally bypassed `/api/tts/stream`. Wired `api.streamTts()` + `HTMLAudioElement` playback with `AbortController` + `audio.pause()` cancellation and `503` browser fallback.
3. **Sarvam Streaming Payload & Error Propagation:** Live testing caught `400 Bad Request: text: Field required` when using `inputs: [...]` and `200 OK` with `0 bytes` on upstream failure. Fixed `tts_service.py` to send `{"text": ..., "output_audio_codec": "mp3"}` and `main.py` to await `first_chunk` before returning `StreamingResponse` (raising `503` on error so browser fallback triggers cleanly).

## 2. 10-Turn Live Benchmark (Persistent MCP vs. Baseline)
| Metric | Baseline (Per-Request MCP, n=9) | Optimized (Persistent MCP, n=10) | Improvement |
|---|---|---|---|
| Browser/HTTP `avg` | `5964.31 ms` | `3070.11 ms` | **-48.5%** |
| Browser/HTTP `p50` | `5765.96 ms` | `2822.74 ms` | **-51.0%** |
| Browser/HTTP `p95` | `6735.29 ms` (max) | `4710.24 ms` | **-30.1%** |
| Agentplace MCP `avg` | `5954.28 ms` | `3059.35 ms` | **-48.6%** |
| Agentplace MCP `p50` | `5758.34 ms` | `2809.80 ms` | **-51.2%** |
| Agentplace MCP `p95` | `6726.10 ms` (max) | `4699.19 ms` | **-30.1%** |

## 3. Live Sarvam Bulbul v4 Flash Comparison (`en-IN`, `mp3`)
Tested with identical healthcare booking confirmation text:
`"Thanks, Nikhil Dehal. Your Dental Checkup test booking is prepared for December 6, 2026 at 10:30 AM."`

| Speaker | HTTP Status | Content-Type | First Audio Byte (TTFB) | Total Stream Time | Audio Size |
|---|---|---|---|---|---|
| `aparna_hi_customer` | `200` | `audio/mpeg` | `401.66 ms` | `990.62 ms` | `121,208 bytes` |
| `sanchita_en_insurance` | `200` | `audio/mpeg` | `341.50 ms` | `895.64 ms` | `114,938 bytes` |

- **Recommendation:** Both speakers produce valid MPEG-2 Layer 3 (`0xFF 0xF3`) audio; `sanchita_en_insurance` achieved slightly faster TTFB (`341.50 ms` vs `401.66 ms`) and `aparna_hi_customer` is available as the default with a UI dropdown to switch live.
- **Estimated End-to-End First Audible Audio:** `~3070 ms` (HTTP + Luna MCP) + `~342–402 ms` (Sarvam TTFB) ≈ `~3.4–3.5 s` (note: remaining ~3s is server-side GPT-6 Luna inference, which does not support token streaming over MCP).

## 4. Automated Test & Build Results
- **Backend `pytest -v -s`:** **7/7 passed**
- **Frontend `npm test`:** **6/6 passed**
- **Frontend `npm run build`:** Passed (`tsc -b && vite build`)

## 5. Manual Verification Checklist
- Open `http://localhost:5173` in Chrome (with backend running on `http://127.0.0.1:8000`), verify physical microphone STT (`en-IN`), audition `aparna_hi_customer` vs `sanchita_en_insurance` speakers, and test **Interrupt & Speak** audio cancellation.
