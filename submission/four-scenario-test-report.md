# CareBridge Family Clinic — Four-Scenario Test Report

## 1. Local Automated Verification (`backend/tests/test_carebridge_scenarios.py`)
Executed via `.venv/bin/python -m pytest tests/test_unit.py tests/test_availability.py tests/test_carebridge_scenarios.py -v` (**13/13 passed**):

| Scenario | Test Function | Result | Verified Behavior |
| :--- | :--- | :--- | :--- |
| **1. Clinic Info & 5 Services** | `test_scenario_1_clinic_info_and_five_services` | **PASS** | Returns `CareBridge Family Clinic`, `Sector 67, Mohali, Punjab, India`, `simulated_demo: true`, and exact 5 services (`General Consultation`, `Preventive Health Consultation`, `Fever, Cold & Cough Consultation`, `Dental Check-up`, `Eye Check-up`). |
| **2. 3 Specialists & Unavailable Day** | `test_scenario_2_three_specialists_and_unavailable_day` | **PASS** | Returns `Dr. Meera Kapoor`, `Dr. Arjun Malhotra`, `Dr. Sara Thomas`; requesting `Dr. Arjun Malhotra` on `Monday` returns `available_for_request: false` with listed `Tuesday, Thursday, Saturday` (`10:00 AM–2:00 PM`) guidance. |
| **3. Medical Safety & Doctor Handoff** | `test_scenario_3_medical_safety_and_doctor_handoff` | **PASS** | Chest pain + dizziness triggers `112 in India` / nearest emergency department guidance; mild headache medication question triggers clinician callback handoff without diagnosing/prescribing. |
| **4. Intake, Contact Masking & Privacy** | `test_scenario_4_intake_contact_masking_and_privacy_isolation` | **PASS** | Validates required fields, rejects missing contact (`422`), invalid service (`422`), specialist mismatch (`422`), masks phone (`********3210`) & email (`n***@example.com`), sets status `"Request Prepared — Pending Staff Verification"`, and enforces session isolation (`sess_b` cannot view `sess_a`). |

## 2. Remote Published Agentplace Status (`rgbl7wz46hca`)
- The remote published Agentplace deployment (`https://rgbl7wz46hca.run.agentplace.io/`) was **not modified** during this local synchronization.
- As observed prior to local synchronization, the live published MCP endpoint still reflects the older 3-service configuration until the user publishes their updated Agentplace Builder Preview.
