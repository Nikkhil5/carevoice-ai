"""Live integration tests against the published Agentplace GPT-6 Luna MCP server."""

import asyncio
from pathlib import Path
import pytest
from httpx import ASGITransport, AsyncClient

from app.database import Database
from app.main import app, get_db


@pytest.mark.asyncio
async def test_live_health_and_agent_info(tmp_path: Path) -> None:
    db = Database(str(tmp_path / "live_health.db"))
    await db.init()
    app.dependency_overrides[get_db] = lambda: db
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            health = await client.get("/health")
            assert health.status_code == 200
            h_data = health.json()
            assert h_data["status"] == "ok"
            assert h_data["database"] == "ok"
            assert h_data["agentplace_mcp"] == "ok"
            assert isinstance(h_data["mcp_latency_ms"], float)

            info = await client.get("/api/agent/info")
            assert info.status_code == 200
            assert info.json()["agent_id"] == "rgbl7wz46hca"
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_live_session_multiturn_and_history(tmp_path: Path) -> None:
    db = Database(str(tmp_path / "live_multiturn.db"))
    await db.init()
    app.dependency_overrides[get_db] = lambda: db
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test", timeout=60.0) as client:
            # 1. Create session
            s_res = await client.post("/api/sessions")
            assert s_res.status_code == 201
            session_id = s_res.json()["session_id"]

            # 2. Turn 1
            t1 = await client.post(
                f"/api/sessions/{session_id}/messages",
                json={"message": "Hi, I would like to book an Eye Checkup."},
            )
            assert t1.status_code == 200
            t1_data = t1.json()
            assert len(t1_data["reply"]) > 0
            assert t1_data["mcp_latency_ms"] > 0
            print(f"\n[Turn 1] mcp={t1_data['mcp_latency_ms']}ms total={t1_data['total_latency_ms']}ms")

            # 3. Turn 2 (session continuity)
            t2 = await client.post(
                f"/api/sessions/{session_id}/messages",
                json={"message": "My name is Alex Rivera."},
            )
            assert t2.status_code == 200
            t2_data = t2.json()
            assert "alex" in t2_data["reply"].lower()
            print(f"[Turn 2] mcp={t2_data['mcp_latency_ms']}ms total={t2_data['total_latency_ms']}ms")

            # 4. History
            hist = await client.get(f"/api/sessions/{session_id}/history")
            assert hist.status_code == 200
            assert len(hist.json()["messages"]) >= 2
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_live_concurrent_session_isolation(tmp_path: Path) -> None:
    db = Database(str(tmp_path / "live_concurrent.db"))
    await db.init()
    app.dependency_overrides[get_db] = lambda: db
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test", timeout=60.0) as client:
            s1, s2 = await asyncio.gather(
                client.post("/api/sessions"),
                client.post("/api/sessions"),
            )
            id1 = s1.json()["session_id"]
            id2 = s2.json()["session_id"]
            assert id1 != id2

            r1, r2 = await asyncio.gather(
                client.post(f"/api/sessions/{id1}/messages", json={"message": "Book Dental Checkup for Priya."}),
                client.post(f"/api/sessions/{id2}/messages", json={"message": "Book General Consultation for Marcus."}),
            )
            assert r1.status_code == 200
            assert r2.status_code == 200
            assert "marcus" not in r1.json()["reply"].lower()
            assert "priya" not in r2.json()["reply"].lower()
    finally:
        app.dependency_overrides.clear()
