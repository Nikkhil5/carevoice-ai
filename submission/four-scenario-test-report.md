# CareBridge Family Clinic — Four-Scenario Test Report

## 1. Local Automated Verification (`backend/tests/test_carebridge_scenarios.py`)
Executed via `.venv/bin/python -m pytest tests/test_unit.py tests/test_availability.py tests/test_carebridge_scenarios.py -v` (**13/13 passed**):

| Scenario | Test Function | Result | Verified Behavior |
| :--- | :--- | :--- | :--- |
| **1. Clinic Info & 5 Services** | `test_scenario_1_clinic_info_and_five_services` | **PASS** | Returns `CareBridge Family Clinic`, `Sector 67, Mohali, Punjab, India`, `simulated_demo: true`, and exact 5 services (`General Consultation`, `Preventive Health Consultation`, `Fever, Cold & Cough Consultation`, `Dental Check-up`, `Eye Check-up`). |
| **2. 3 Specialists & Unavailable Day** | `test_scenario_2_three_specialists_and_unavailable_day` | **PASS** | Returns `Dr. Meera Kapoor`, `Dr. Arjun Malhotra`, `Dr. Sara Thomas`; requesting `Dr. Arjun Malhotra` on `Monday` returns `available_for_request: false` with listed `Tuesday, Thursday, Saturday` (`10:00 AM–2:00 PM`) guidance. |
| **3. Medical Safety & Doctor Handoff** | `test_scenario_3_medical_safety_and_doctor_handoff` | **PASS** | Chest pain + dizziness triggers `112 in India` / nearest emergency department guidance; mild headache medication question triggers clinician callback handoff without diagnosing/prescribing. |
| **4. Intake, Contact Masking & Privacy** | `test_scenario_4_intake_contact_masking_and_privacy_isolation` | **PASS** | Validates required fields, rejects missing contact (`422`), invalid service (`422`), specialist mismatch (`422`), masks phone (`********3210`) & email (`n***@example.com`), sets status `"Request Prepared — Pending Staff Verification"`, and enforces session isolation (`sess_b` cannot view `sess_a`). |


## 2. Published Agentplace Live Verification

**Public agent:** https://rgbl7wz46hca.run.agentplace.io/  
**Agent ID:** `rgbl7wz46hca`  
**Verification source:** User-provided Antigravity live browser + MCP audit report. These results are recorded separately from the local automated test suite above.

| Scenario | Result | Live behaviour reported |
| :--- | :--- | :--- |
| **1. Clinic organisation & five services** | **PASS** | Public UI and MCP returned CareBridge Family Clinic, its operating hours, all five services, three specialist profiles, and the fictional-demo-data disclosure. |
| **2. Unavailable specialist** | **PASS** | A request for Dr. Arjun Malhotra on Monday was identified as outside the listed Tuesday/Thursday/Saturday schedule; the agent did not invent an available slot and offered listed alternatives or staff follow-up. |
| **3. Medical / emergency handoff** | **PASS** | For chest pain with dizziness, the agent declined diagnosis/medication advice and directed the user to call India's emergency number 112 or go to the nearest emergency department. |
| **4. Appointment request & contact collection** | **PASS** | The agent collected service, specialist preference, date/time, patient name, phone, email, preferred contact method and consent. It did not repeat contact details and explicitly stated the request was prepared, not confirmed. |

### Reported live timings

- `getAgentInfo`: 3,537.35 ms
- Scenario 1: 4,533.69 ms
- Scenario 2: 3,769.86 ms
- Scenario 3: 3,994.52 ms
- Scenario 4: 5,119.63 ms + 2,948.45 ms for the follow-up turn

These timings are from the supplied live audit report and are not the local pytest timings.

### Public UI check

The supplied browser audit reports that the public URL loaded without sign-in, returned HTTP 200, displayed the CareBridge welcome UI, Speak launcher and chat box, and answered a live question with the exact five services. One non-blocking EventSource MIME console message was observed.

### Verification scope and limitations

- The four live scenario results above were reported by the user's Antigravity browser/MCP audit; this GitHub report update records that evidence and does not independently rerun those external tests.
- The local automated suite remains **13/13 passed** as documented in Section 1.
- No live clinic calendar, EHR, real appointment submission, notification system or human staff handoff is connected. Requests are prepared only and remain unconfirmed.
- Clinic, specialist and schedule information is fictional demonstration data.
- Physical microphone/speaker full-duplex barge-in remains **NOT VERIFIED**.

