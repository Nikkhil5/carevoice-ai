# CareVoice AI — Native Agentplace Test Report

## 1. Automated Frontend Tests & Build
- **Vitest (`npm test`):** **8/8 passed**
  - Native mode: single `<script src="https://agentplace.io/admin/embed/v1.js">` injection verified across re-renders; zero calls to `api.getHealth`, `api.createSession`, `api.sendMessage`, or `api.streamTts`; Light/Dark theme toggle verified.
  - Custom Rollback (`?mode=custom`): all 6 custom-mode tests passed.
- **Production Build (`npm run build`):** Passed (`tsc -b && vite build`, `0` errors).

## 2. Browser Verification (`http://127.0.0.1:5173/`)
- **Embed Rendering & Single Initialization:** Observed `1` `v1.css` link, `1` `.agentplace-embed-host`, `1` `dialog.agentplace-embed-dialog`, and `1` `iframe[title="Website assistant"]`.
- **Launcher & Modal Lifecycle:** Clicking **Talk to Care Appointment Demo** opened the expanded voice dialog (`Care Appointment Demo`, `Connecting`, `Close chat`, `Mute microphone`, `End voice`). Clicking **End voice** cleanly restored the collapsed launcher.
- **Responsive Layout:**
  - **Desktop (`1280x800`):** Zero horizontal overflow; 2-column grid with launcher cleanly positioned at bottom-right (`400x108`).
  - **Mobile (`390x844`):** Zero horizontal overflow; cards stack vertically (`358px` width). Minor visual note: when collapsed mid-call (`390x180`), the top border of the `Open chat` pill slightly clips at the top edge of the mobile iframe.

## 3. Manual Verification Required
- **Live Microphone & Spoken Response:** Headless browser automation cannot capture physical microphone audio or measure subjective voice latency/quality inside Agentplace's iframe. Open `http://localhost:5173/` in Chrome, grant microphone permission, and manually complete a General Consultation booking to confirm spoken responses and check for any duplicate audio.
