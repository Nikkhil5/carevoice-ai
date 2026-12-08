"""Pydantic request and response schemas for CareVoice AI."""

from datetime import datetime
from typing import Any, Literal
from pydantic import BaseModel, Field


class CreateSessionResponse(BaseModel):
    """Response returned when a new application & Agentplace session is created."""

    session_id: str
    status: Literal["active", "expired", "failed"] = "active"
    created_at: datetime


class SendMessageRequest(BaseModel):
    """Request payload for sending a user message to Luna."""

    message: str = Field(..., min_length=1, max_length=2000, description="User utterance or text")


class SendMessageResponse(BaseModel):
    """Response returned after Luna processes a user message."""

    session_id: str
    reply: str
    spoken_reply: str
    mcp_latency_ms: float
    total_latency_ms: float
    timestamp: datetime


class TTSStreamRequest(BaseModel):
    """Request payload for Sarvam Bulbul v4 Flash TTS streaming."""

    text: str = Field(..., min_length=1, max_length=2000)
    speaker: Literal["aparna_hi_customer", "sanchita_en_insurance"] = "aparna_hi_customer"


class HistoryMessage(BaseModel):
    """Single message entry in conversation history."""

    role: str
    content: str
    timestamp: str | None = None
    mcp_latency_ms: float | None = None


class HistoryResponse(BaseModel):
    """Conversation history for a session."""

    session_id: str
    messages: list[HistoryMessage]
    source: Literal["agentplace_mcp", "local_fallback"] = "agentplace_mcp"


class AgentInfoResponse(BaseModel):
    """Verified Agentplace agent metadata."""

    agent_id: str
    info: dict[str, Any]


class HealthResponse(BaseModel):
    """Backend and Agentplace MCP readiness status."""

    status: Literal["ok", "degraded"]
    database: Literal["ok", "error"]
    agentplace_mcp: Literal["ok", "unavailable", "timeout"]
    mcp_latency_ms: float | None = None
