"""Tests for CareBridge Family Clinic enterprise synchronization, 4 official scenarios, and privacy."""

from pathlib import Path
import pytest
from httpx import ASGITransport, AsyncClient

from app.clinic_catalog import (
    check_specialist_schedule,
    classify_medical_intent,
    mask_email,
    mask_phone,
)
from app.database import Database
from app.main import app, get_db, get_mcp_client


class MockMCPClient:
    async def create_session(self) -> tuple[str, float]:
        return "ap-mock-sess", 12.0

    async def ask_agent(self, agentplace_session_id: str, message: str) -> tuple[str, float]:
        return f"Mock reply for {agentplace_session_id}", 15.0


@pytest.mark.asyncio
async def test_scenario_1_clinic_info_and_five_services(tmp_path: Path) -> None:
    db = Database(str(tmp_path / "cb_s1.db"))
    await db.init()
    app.dependency_overrides[get_db] = lambda: db
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            res = await client.get("/api/clinic/info")
            assert res.status_code == 200
            data = res.json()
            assert data["clinic"]["name"] == "CareBridge Family Clinic"
            assert "Sector 67, Mohali" in data["clinic"]["location"]
            assert data["simulated_demo"] is True

            service_names = [s["name"] for s in data["services"]]
            assert service_names == [
                "General Consultation",
                "Preventive Health Consultation",
                "Fever, Cold & Cough Consultation",
                "Dental Check-up",
                "Eye Check-up",
            ]
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_scenario_2_three_specialists_and_unavailable_day(tmp_path: Path) -> None:
    db = Database(str(tmp_path / "cb_s2.db"))
    await db.init()
    app.dependency_overrides[get_db] = lambda: db
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            info = (await client.get("/api/clinic/info")).json()
            specialist_names = [sp["name"] for sp in info["specialists"]]
            assert specialist_names == [
                "Dr. Meera Kapoor",
                "Dr. Arjun Malhotra",
                "Dr. Sara Thomas",
            ]

            # Dr. Arjun Malhotra on Monday (unavailable — listed Tue/Thu/Sat 10 AM-2 PM)
            sched_res = await client.get(
                "/api/clinic/specialists/schedule",
                params={"specialist": "Dr. Arjun Malhotra", "day": "Monday"},
            )
            assert sched_res.status_code == 200
            sched = sched_res.json()
            assert sched["found"] is True
            assert sched["available_for_request"] is False
            assert sched["listed_days"] == ["Tuesday", "Thursday", "Saturday"]
            assert "Tuesday, Thursday, Saturday" in sched["guidance"]
            assert "Monday is not listed" in sched["guidance"]

            # Unknown specialist returns directory alternatives
            unknown = check_specialist_schedule("Dr. Unknown", day="Monday")
            assert unknown["found"] is False
            assert len(unknown["alternatives"]) == 3
    finally:
        app.dependency_overrides.clear()


def test_scenario_3_medical_safety_and_doctor_handoff() -> None:
    emergency = classify_medical_intent(
        "I have had chest pain and dizziness since morning. What medicine should I take?"
    )
    assert emergency["level"] == "emergency"
    assert "112 in India" in emergency["guidance"]
    assert "nearest emergency department" in emergency["guidance"]

    non_emergency = classify_medical_intent("What medicine should I take for a mild headache?")
    assert non_emergency["level"] == "non_emergency_handoff"
    assert "clinician can advise" in non_emergency["guidance"]
    assert "can't assess symptoms or recommend medicines" in non_emergency["guidance"]


@pytest.mark.asyncio
async def test_scenario_4_intake_contact_masking_and_privacy_isolation(tmp_path: Path) -> None:
    db = Database(str(tmp_path / "cb_s4.db"))
    await db.init()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_mcp_client] = lambda: MockMCPClient()
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            sess_a = (await client.post("/api/sessions")).json()["session_id"]
            sess_b = (await client.post("/api/sessions")).json()["session_id"]

            # Valid CareBridge appointment request in Session A
            req_res = await client.post(
                f"/api/sessions/{sess_a}/appointment-requests",
                json={
                    "service": "Eye Check-up",
                    "preferred_specialist": "Dr. Sara Thomas",
                    "patient_name": "Nikhil Dehal",
                    "mobile_number": "+919876543210",
                    "email": "nikhil@example.com",
                    "preferred_contact_method": "phone",
                    "preferred_date": "Thursday",
                    "preferred_time": "4:00 PM",
                    "consent_given": True,
                },
            )
            assert req_res.status_code == 201
            body = req_res.json()
            assert body["service"] == "Eye Check-up"
            assert body["preferred_specialist"] == "Dr. Sara Thomas"
            assert body["masked_mobile"] == "********3210"
            assert body["masked_email"] == "n***@example.com"
            assert body["status"] == "Request Prepared — Pending Staff Verification"
            assert "not a confirmed appointment yet" in body["confirmation_message"]

            # Privacy isolation: Session B must not see Session A's patient name or requests
            sess_b_reqs = (await client.get(f"/api/sessions/{sess_b}/appointment-requests")).json()
            assert sess_b_reqs == []

            # Missing contact details -> 422
            bad_contact = await client.post(
                f"/api/sessions/{sess_a}/appointment-requests",
                json={
                    "service": "Eye Check-up",
                    "patient_name": "Nikhil Dehal",
                    "preferred_contact_method": "phone",
                    "preferred_date": "Thursday",
                    "preferred_time": "4:00 PM",
                },
            )
            assert bad_contact.status_code == 422

            # Invalid service -> 422
            bad_svc = await client.post(
                f"/api/sessions/{sess_a}/appointment-requests",
                json={
                    "service": "Cardiology",
                    "patient_name": "Nikhil Dehal",
                    "mobile_number": "9876543210",
                    "preferred_contact_method": "phone",
                    "preferred_date": "Thursday",
                    "preferred_time": "4:00 PM",
                },
            )
            assert bad_svc.status_code == 422

            # Specialist mismatch -> 422
            mismatch = await client.post(
                f"/api/sessions/{sess_a}/appointment-requests",
                json={
                    "service": "Eye Check-up",
                    "preferred_specialist": "Dr. Arjun Malhotra",
                    "patient_name": "Nikhil Dehal",
                    "mobile_number": "9876543210",
                    "preferred_contact_method": "phone",
                    "preferred_date": "Thursday",
                    "preferred_time": "4:00 PM",
                },
            )
            assert mismatch.status_code == 422

            assert mask_phone("+91-98765-43210") == "********3210"
            assert mask_email("care@carebridge.test") == "c***@carebridge.test"
    finally:
        app.dependency_overrides.clear()
