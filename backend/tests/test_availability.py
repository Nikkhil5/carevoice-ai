"""Tests for deterministic mock appointment availability, MCP tools, and booked-slot rejection."""

import json
from pathlib import Path
import pytest
from httpx import ASGITransport, AsyncClient

from app.availability_helper import build_availability_context, maybe_persist_demo_booking
from app.availability_mcp import create_availability_mcp
from app.database import Database
from app.main import app, get_db


@pytest.mark.asyncio
async def test_mock_slots_seeded_and_queryable(tmp_path: Path) -> None:
    db = Database(str(tmp_path / "avail_seed.db"))
    await db.init()

    all_slots = await db.query_slots()
    services = {s["service"] for s in all_slots}
    statuses = {s["status"] for s in all_slots}

    assert services == {"General Consultation", "Dental Checkup", "Eye Checkup"}
    assert statuses == {"Available", "Booked"}

    dental_avail = await db.query_slots(service="Dental Checkup", only_available=True)
    assert len(dental_avail) >= 2
    assert all(s["status"] == "Available" for s in dental_avail)


@pytest.mark.asyncio
async def test_availability_api_endpoint(tmp_path: Path) -> None:
    db = Database(str(tmp_path / "avail_api.db"))
    await db.init()
    app.dependency_overrides[get_db] = lambda: db
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            res = await client.get("/api/availability", params={"service": "Dental Checkup", "date": "tomorrow"})
            assert res.status_code == 200
            data = res.json()
            assert data["simulated_demo"] is True
            assert "simulated demo" in data["disclosure"].lower()
            assert len(data["slots"]) >= 1
            assert all(s["service"] == "Dental Checkup" and s["slot_date"] == "tomorrow" for s in data["slots"])
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_availability_mcp_tools(tmp_path: Path) -> None:
    db = Database(str(tmp_path / "avail_mcp.db"))
    await db.init()
    mcp = create_availability_mcp(db)

    tools = await mcp.list_tools()
    tool_names = {t.name for t in tools}
    assert "check_available_slots" in tool_names
    assert "check_slot_status" in tool_names

    raw = await mcp.call_tool("check_available_slots", {"service": "Eye Checkup", "date": "tomorrow"})
    payload = json.loads(raw.content[0].text)
    assert payload["simulated_demo"] is True
    assert any(s["slot_time"] == "11:00 AM" for s in payload["available_slots"])


@pytest.mark.asyncio
async def test_booked_slot_rejection_and_availability_questions(tmp_path: Path) -> None:
    db = Database(str(tmp_path / "avail_reject.db"))
    await db.init()
    await db.create_session("app-sess-1", "ap-sess-1")
    await db.add_message("app-sess-1", "user", "I want a Dental Checkup tomorrow.")

    # 1. Booked slot: Dental Checkup tomorrow at 11:00 AM is Booked
    enriched, rejection = await build_availability_context(db, "app-sess-1", "Is 11 AM available?")
    assert rejection is not None
    assert rejection["rejected"] is True
    assert rejection["slot"]["status"] == "Booked"
    assert "BOOKED in the simulated demo dataset" in enriched
    assert "10:30 AM" in enriched

    # 2. Other timings question
    enriched_other, rejection_other = await build_availability_context(
        db, "app-sess-1", "What other timings are available?"
    )
    assert rejection_other is None
    assert "10:30 AM" in enriched_other
    assert "03:30 PM" in enriched_other
    assert "simulated demo data" in enriched_other


@pytest.mark.asyncio
async def test_demo_booking_persisted_and_listed(tmp_path: Path) -> None:
    db = Database(str(tmp_path / "avail_bookings.db"))
    await db.init()
    await db.create_session("sess-b1", "ap-b1")

    summary_reply = (
        "**Test booking summary**\n"
        "- **Service:** Dental Checkup\n"
        "- **Name:** Nikhil Dehal\n"
        "- **Preferred date:** Tomorrow\n"
        "- **Preferred time:** 10:30 AM\n"
    )
    saved = await maybe_persist_demo_booking(db, "sess-b1", summary_reply)
    assert saved is not None
    assert saved["department"] == "Dental Checkup"
    assert saved["patient_name"] == "Nikhil Dehal"
    assert saved["slot_time"] == "10:30 AM"

    app.dependency_overrides[get_db] = lambda: db
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            res = await client.get("/api/bookings")
            assert res.status_code == 200
            data = res.json()
            assert data["simulated_demo"] is True
            assert len(data["bookings"]) == 1
            assert data["bookings"][0]["department"] == "Dental Checkup"
            assert data["bookings"][0]["slot_time"] == "10:30 AM"
    finally:
        app.dependency_overrides.clear()
