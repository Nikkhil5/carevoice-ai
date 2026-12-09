# Known Limitations & Demo Disclosures

1. **Fictional Demonstration Data Only:** CareBridge Family Clinic (`Sector 67, Mohali, Punjab, India`), specialist names (`Dr. Meera Kapoor`, `Dr. Arjun Malhotra`, `Dr. Sara Thomas`), qualifications, and recurring hours are fictional sample data from `CareBridge_Clinic_Knowledge_Base_Enterprise_v2.pdf`.
2. **No Real Calendar or Staff System:** No live clinic calendar, EHR, phone/email notification, or real appointment confirmation is connected. All requests are marked `"Request Prepared — Pending Staff Verification"`.
3. **Unpublished Agentplace Builder Preview:** Local code, knowledge base, and docs are synchronized with `CareBridge_Clinic_Knowledge_Base_Enterprise_v2.pdf`, but the remote published Agentplace agent (`rgbl7wz46hca`) was not modified or republished by this local task. Also, the `.docx` source and Builder Preview skill export were not present on local disk.
4. **Voice & Barge-in:**
   - **Native (`/`):** Runs inside an isolated cross-origin Agentplace iframe (`v1.js`); host-controlled WebRTC barge-in and live booking sync are not exposed by the embed.
   - **VAD (`/?mode=vad`):** Silero VAD (`@ricky0123/vad-web`) + `useAudioPlayer.stopAllTts()` + `turn_id` cancellation verified via unit/hook tests (`useVadConversationManager.test.tsx`, `useAudioPlayer.test.tsx`, `useVoiceActivity.test.tsx`); physical hardware microphone + speaker full-duplex barge-in requires manual browser testing (**NOT VERIFIED** headlessly).
