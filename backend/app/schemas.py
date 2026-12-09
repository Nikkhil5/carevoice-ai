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


class ClinicInfoResponse(BaseModel):
    """CareBridge Family Clinic profile, 5 services, and 3 specialists."""

    clinic: dict[str, Any]
    services: list[dict[str, Any]]
    specialists: list[dict[str, Any]]
    simulated_demo: bool = True
    disclosure: str


class AppointmentRequestCreate(BaseModel):
    """Validated CareBridge appointment request payload (never a confirmed booking)."""

    service: str = Field(..., min_length=1, max_length=120)
    preferred_specialist: str | None = Field(default=None, max_length=120)
    patient_name: str = Field(..., min_length=1, max_length=120)
    mobile_number: str | None = Field(default=None, max_length=32)
    email: str | None = Field(default=None, max_length=160)
    preferred_contact_method: Literal["phone", "email"]
    preferred_date: str = Field(..., min_length=1, max_length=80)
    preferred_time: str = Field(..., min_length=1, max_length=80)
    consent_given: bool = True


class AppointmentRequestResponse(BaseModel):
    """Response after recording a simulated CareBridge appointment request."""

    id: int
    session_id: str
    service: str
    preferred_specialist: str | None = None
    patient_name: str
    masked_mobile: str | None = None
    masked_email: str | None = None
    preferred_contact_method: str
    preferred_date: str
    preferred_time: str
    consent_given: bool
    status: str
    confirmation_message: str
    simulated_demo: bool = True
    created_at: str
