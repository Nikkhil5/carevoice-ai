"""Isolated unit tests for error handling, validation, timeouts, and unavailable states."""

from pathlib import Path
import pytest
from fastapi.testclient import TestClient

from app.database import Database
from app.main import app, get_db, get_mcp_client
from app.mcp_client import AgentplaceTimeoutError, AgentplaceUnavailableError


class TimeoutMCPClient:
    async def ping(self) -> float:
        raise AgentplaceTimeoutError("timed out")

    async def create_session(self) -> tuple[str, float]:
        raise AgentplaceTimeoutError("createSession timed out")

    async def ask_agent(self, agentplace_session_id: str, message: str) -> tuple[str, float]:
        raise AgentplaceTimeoutError("askAgent timed out")

    async def get_conversation_history(self, agentplace_session_id: str, limit: int = 50):
        raise AgentplaceTimeoutError("history timed out")

    async def get_agent_info(self):
        raise AgentplaceTimeoutError("info timed out")


class UnavailableMCPClient:
    async def ping(self) -> float:
        raise AgentplaceUnavailableError("unreachable")

    async def create_session(self) -> tuple[str, float]:
        raise AgentplaceUnavailableError("unreachable")

    async def ask_agent(self, agentplace_session_id: str, message: str) -> tuple[str, float]:
        raise AgentplaceUnavailableError("unreachable")


@pytest.fixture
async def temp_db(tmp_path: Path) -> Database:
    db = Database(str(tmp_path / "test_unit.db"))
    await db.init()
    return db


def test_invalid_session_id_returns_404(tmp_path: Path) -> None:
    db = Database(str(tmp_path / "unit_404.db"))
    import asyncio
    asyncio.run(db.init())
    app.dependency_overrides[get_db] = lambda: db
    try:
        with TestClient(app) as client:
            res = client.post("/api/sessions/nonexistent-id/messages", json={"message": "Hello"})
            assert res.status_code == 404
            hist = client.get("/api/sessions/nonexistent-id/history")
            assert hist.status_code == 404
    finally:
        app.dependency_overrides.clear()


def test_empty_message_validation_returns_422(tmp_path: Path) -> None:
    db = Database(str(tmp_path / "unit_422.db"))
    import asyncio
    asyncio.run(db.init())
    app.dependency_overrides[get_db] = lambda: db
    try:
        with TestClient(app) as client:
            res = client.post("/api/sessions/any-id/messages", json={"message": ""})
            assert res.status_code == 422
    finally:
        app.dependency_overrides.clear()


def test_agentplace_timeout_handling(tmp_path: Path) -> None:
    db = Database(str(tmp_path / "unit_timeout.db"))
    import asyncio
    asyncio.run(db.init())
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_mcp_client] = lambda: TimeoutMCPClient()
    try:
        with TestClient(app) as client:
            health = client.get("/health")
            assert health.status_code == 200
            assert health.json()["agentplace_mcp"] == "timeout"
            assert health.json()["status"] == "degraded"

            sess = client.post("/api/sessions")
            assert sess.status_code == 504
    finally:
        app.dependency_overrides.clear()


def test_agentplace_unavailable_handling(tmp_path: Path) -> None:
    db = Database(str(tmp_path / "unit_unavail.db"))
    import asyncio
    asyncio.run(db.init())
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_mcp_client] = lambda: UnavailableMCPClient()
    try:
        with TestClient(app) as client:
            health = client.get("/health")
            assert health.status_code == 200
            assert health.json()["agentplace_mcp"] == "unavailable"

            sess = client.post("/api/sessions")
            assert sess.status_code == 502
    finally:
        app.dependency_overrides.clear()
