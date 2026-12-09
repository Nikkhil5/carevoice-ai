"""CareVoice AI FastAPI application."""

from contextlib import asynccontextmanager
from datetime import datetime, timezone
import logging
import time
import uuid

from fastapi import Depends, FastAPI, File, HTTPException, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from app.availability_helper import build_availability_context, maybe_persist_demo_booking
from app.availability_mcp import create_availability_mcp
from app.clinic_catalog import (
    CLINIC_PROFILE,
    CLINIC_SERVICES,
    DEMO_DISCLOSURE,
    SPECIALISTS,
    check_specialist_schedule,
    classify_medical_intent,
    find_specialist,
    get_service_record,
    mask_email,
    mask_phone,
    normalize_service_name,
)
from app.config import Settings, get_settings
from app.database import Database
from app.mcp_client import (
    AgentplaceMCPClient,
    AgentplaceTimeoutError,
    AgentplaceToolError,
    AgentplaceUnavailableError,
)
from app.schemas import (
    AgentInfoResponse,
    AppointmentRequestCreate,
    AppointmentRequestResponse,
    ClinicInfoResponse,
    CreateSessionResponse,
    HealthResponse,
    HistoryMessage,
    HistoryResponse,
    SendMessageRequest,
    SendMessageResponse,
    TTSStreamRequest,
)
from app.speech_formatter import format_for_speech
from app.stt_service import SarvamSTTError, SarvamSTTService
from app.tts_service import SarvamTTSService, SarvamUnavailableError


def configure_logging(level: str) -> None:
    """Configure structured logging for the backend."""
    logging.basicConfig(
        level=getattr(logging, level.upper(), logging.INFO),
        format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
    )


settings = get_settings()
configure_logging(settings.log_level)
logger = logging.getLogger("carevoice.api")

db_instance = Database(settings.database_path)
mcp_client_instance = AgentplaceMCPClient(
    mcp_url=settings.agentplace_mcp_url,
    timeout_seconds=settings.mcp_timeout_seconds,
)
tts_service_instance = SarvamTTSService(
    api_key=settings.sarvam_api_key,
    tts_url=settings.sarvam_tts_url,
    model=settings.sarvam_tts_model,
    default_speaker=settings.sarvam_tts_speaker,
    language_code=settings.sarvam_tts_language,
)
stt_service_instance = SarvamSTTService(api_key=settings.sarvam_api_key)
availability_mcp_server = create_availability_mcp(db_instance)


def get_db() -> Database:
    """Dependency returning the SQLite database instance."""
    return db_instance


def get_mcp_client() -> AgentplaceMCPClient:
    """Dependency returning the Agentplace MCP client instance."""
    return mcp_client_instance


def get_tts_service() -> SarvamTTSService:
    """Dependency returning the Sarvam TTS service instance."""
    return tts_service_instance


def get_stt_service() -> SarvamSTTService:
    """Dependency returning the Sarvam STT service instance."""
    return stt_service_instance


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize SQLite schema on startup and close MCP session on shutdown."""
    await db_instance.init()
    logger.info("CareVoice AI backend started (agent_id=%s)", settings.agentplace_agent_id)
    yield
    await mcp_client_instance.close()
    await tts_service_instance.close()
    logger.info("CareVoice AI backend shutting down")


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


@app.get("/health", response_model=HealthResponse)
async def health_check(
    db: Database = Depends(get_db),
    mcp_client: AgentplaceMCPClient = Depends(get_mcp_client),
) -> HealthResponse:
    """Check SQLite and Agentplace MCP readiness."""
    db_status = "ok"
    try:
        if not await db.ping():
            db_status = "error"
    except Exception:
        db_status = "error"

    mcp_status = "ok"
    mcp_latency_ms: float | None = None
    try:
        mcp_latency_ms = await mcp_client.ping()
    except AgentplaceTimeoutError:
        mcp_status = "timeout"
    except AgentplaceUnavailableError:
        mcp_status = "unavailable"

    overall = "ok" if db_status == "ok" and mcp_status == "ok" else "degraded"
    return HealthResponse(
        status=overall,
        database=db_status,
        agentplace_mcp=mcp_status,
        mcp_latency_ms=mcp_latency_ms,
    )


@app.post(
    "/api/sessions",
    response_model=CreateSessionResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_session(
    db: Database = Depends(get_db),
    mcp_client: AgentplaceMCPClient = Depends(get_mcp_client),
) -> CreateSessionResponse:
    """Create an application session and a corresponding Agentplace session."""
    app_session_id = str(uuid.uuid4())
    try:
        agentplace_session_id, _ = await mcp_client.create_session()
    except AgentplaceTimeoutError as exc:
        raise HTTPException(status_code=status.HTTP_504_GATEWAY_TIMEOUT, detail=str(exc)) from exc
    except (AgentplaceUnavailableError, AgentplaceToolError) as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    created_at_iso = await db.create_session(app_session_id, agentplace_session_id)
    logger.info("Created session %s -> agentplace %s", app_session_id, agentplace_session_id)
    return CreateSessionResponse(
        session_id=app_session_id,
        status="active",
        created_at=datetime.fromisoformat(created_at_iso),
    )


@app.post("/api/sessions/{session_id}/messages", response_model=SendMessageResponse)
async def send_message(
    session_id: str,
    payload: SendMessageRequest,
    db: Database = Depends(get_db),
    mcp_client: AgentplaceMCPClient = Depends(get_mcp_client),
) -> SendMessageResponse:
    """Send customer text to Agentplace Luna and persist the turn + latency."""
    total_start = time.perf_counter()
    session = await db.get_session(session_id)
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")
    if session["status"] != "active":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Session is {session['status']}",
        )

    # Persist user message and enrich prompt with deterministic SQLite demo availability if relevant
    await db.add_message(session_id=session_id, role="user", content=payload.message)
    message_for_luna, _ = await build_availability_context(db, session_id, payload.message)
    medical_triage = classify_medical_intent(payload.message)
    if medical_triage["level"] != "none":
        message_for_luna = (
            f"{message_for_luna}\n\n[CareBridge Medical Safety Policy: {medical_triage['guidance']}]"
        )

    try:
        reply, mcp_latency_ms = await mcp_client.ask_agent(
            agentplace_session_id=session["agentplace_session_id"],
            message=message_for_luna,
        )
    except AgentplaceTimeoutError as exc:
        raise HTTPException(status_code=status.HTTP_504_GATEWAY_TIMEOUT, detail=str(exc)) from exc
    except (AgentplaceUnavailableError, AgentplaceToolError) as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    total_latency_ms = round((time.perf_counter() - total_start) * 1000, 2)
    await db.add_message(
        session_id=session_id,
        role="assistant",
        content=reply,
        mcp_latency_ms=mcp_latency_ms,
        total_latency_ms=total_latency_ms,
    )
    await maybe_persist_demo_booking(db, session_id, reply)

    return SendMessageResponse(
        session_id=session_id,
        reply=reply,
        spoken_reply=format_for_speech(reply),
        mcp_latency_ms=mcp_latency_ms,
        total_latency_ms=total_latency_ms,
        timestamp=datetime.now(timezone.utc),
    )


@app.post("/api/tts/stream")
async def stream_tts(
    payload: TTSStreamRequest,
    tts_service: SarvamTTSService = Depends(get_tts_service),
) -> StreamingResponse:
    """Stream natural speech audio from Sarvam Bulbul v4 Flash."""
    if not tts_service.is_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Sarvam TTS is not configured; use browser fallback.",
        )

    cleaned_text = format_for_speech(payload.text)
    stream = tts_service.stream_speech(cleaned_text, speaker=payload.speaker)
    try:
        first_chunk = await anext(stream)
    except StopAsyncIteration as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Sarvam TTS returned empty audio stream.",
        ) from exc
    except SarvamUnavailableError as exc:
        logger.warning("Sarvam TTS unavailable: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc

    async def audio_generator():
        yield first_chunk
        try:
            async for chunk in stream:
                yield chunk
        except SarvamUnavailableError as exc:
            logger.warning("Sarvam TTS stream interrupted: %s", exc)

    return StreamingResponse(audio_generator(), media_type="audio/mpeg")


@app.post("/api/stt")
async def transcribe_audio(
    file: UploadFile = File(...),
    stt_service: SarvamSTTService = Depends(get_stt_service),
):
    """Transcribe recorded microphone audio via Sarvam STT."""
    if not stt_service.is_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Sarvam STT is not configured.",
        )
    audio_bytes = await file.read()
    if not audio_bytes:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Empty audio file")
    try:
        transcript = await stt_service.transcribe(
            audio_bytes=audio_bytes,
            filename=file.filename or "recording.webm",
            content_type=file.content_type or "audio/webm",
        )
        return {"transcript": transcript}
    except SarvamSTTError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc


@app.get("/api/sessions/{session_id}/history", response_model=HistoryResponse)
async def get_history(
    session_id: str,
    limit: int = 50,
    db: Database = Depends(get_db),
    mcp_client: AgentplaceMCPClient = Depends(get_mcp_client),
) -> HistoryResponse:
    """Retrieve conversation history from Agentplace getConversationHistory."""
    session = await db.get_session(session_id)
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")

    try:
        raw_history, _ = await mcp_client.get_conversation_history(
            agentplace_session_id=session["agentplace_session_id"],
            limit=limit,
        )
        messages = [
            HistoryMessage(
                role=str(entry.get("role", "assistant")),
                content=str(entry.get("content", entry.get("text", ""))),
                timestamp=entry.get("timestamp"),
            )
            for entry in raw_history
            if isinstance(entry, dict)
        ]
        return HistoryResponse(session_id=session_id, messages=messages, source="agentplace_mcp")
    except (AgentplaceTimeoutError, AgentplaceUnavailableError, AgentplaceToolError):
        local_rows = await db.get_messages(session_id)
        messages = [
            HistoryMessage(
                role=row["role"],
                content=row["content"],
                timestamp=row["created_at"],
                mcp_latency_ms=row["mcp_latency_ms"],
            )
            for row in local_rows
        ]
        return HistoryResponse(session_id=session_id, messages=messages, source="local_fallback")


@app.get("/api/agent/info", response_model=AgentInfoResponse)
async def get_agent_info(
    mcp_client: AgentplaceMCPClient = Depends(get_mcp_client),
    app_settings: Settings = Depends(get_settings),
) -> AgentInfoResponse:
    """Retrieve verified Agentplace agent metadata."""
    try:
        info, _ = await mcp_client.get_agent_info()
    except AgentplaceTimeoutError as exc:
        raise HTTPException(status_code=status.HTTP_504_GATEWAY_TIMEOUT, detail=str(exc)) from exc
    except (AgentplaceUnavailableError, AgentplaceToolError) as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    return AgentInfoResponse(agent_id=app_settings.agentplace_agent_id, info=info)


@app.get("/api/availability")
async def get_mock_availability(
    service: str | None = None,
    date: str | None = None,
    only_available: bool = True,
    db: Database = Depends(get_db),
):
    """Query deterministic simulated demo appointment slots."""
    slots = await db.query_slots(service=service, slot_date=date, only_available=only_available)
    return {
        "simulated_demo": True,
        "disclosure": (
            "Simulated demo availability only — not real hospital availability or real appointments."
        ),
        "slots": slots,
    }


@app.get("/api/bookings")
async def get_demo_bookings(
    limit: int = 20,
    db: Database = Depends(get_db),
):
    """List simulated demo appointments saved from CareVoice conversations."""
    bookings = await db.list_demo_bookings(limit=limit)
    return {
        "simulated_demo": True,
        "disclosure": "Simulated demo bookings from voice/chat sessions — not real hospital reservations.",
        "bookings": bookings,
    }


@app.get("/api/clinic/info", response_model=ClinicInfoResponse)
async def get_clinic_info() -> ClinicInfoResponse:
    """Return CareBridge Family Clinic profile, 5 services, and 3 specialists."""
    return ClinicInfoResponse(
        clinic=CLINIC_PROFILE,
        services=CLINIC_SERVICES,
        specialists=SPECIALISTS,
        simulated_demo=True,
        disclosure=DEMO_DISCLOSURE,
    )


@app.get("/api/clinic/specialists/schedule")
async def get_specialist_schedule(
    specialist: str,
    day: str | None = None,
    time: str | None = None,
):
    """Check CareBridge recurring specialist schedule and unavailable-provider alternatives."""
    return check_specialist_schedule(specialist_name=specialist, day=day, preferred_time=time)


@app.post(
    "/api/sessions/{session_id}/appointment-requests",
    response_model=AppointmentRequestResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_appointment_request(
    session_id: str,
    payload: AppointmentRequestCreate,
    db: Database = Depends(get_db),
) -> AppointmentRequestResponse:
    """Validate and record a session-scoped simulated appointment request (never a confirmed booking)."""
    session = await db.get_session(session_id)
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")

    canonical_service = normalize_service_name(payload.service)
    if not canonical_service:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Unsupported service. Choose one of the five CareBridge Family Clinic services.",
        )

    mobile = payload.mobile_number.strip() if payload.mobile_number else None
    email = payload.email.strip() if payload.email else None
    if not mobile and not email:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="At least one contact method (mobile number or email) is required for staff follow-up.",
        )
    if payload.preferred_contact_method == "phone" and not mobile:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Mobile number is required when preferred contact method is phone.",
        )
    if payload.preferred_contact_method == "email" and not email:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Email address is required when preferred contact method is email.",
        )

    service_rec = get_service_record(canonical_service)
    resolved_specialist = service_rec["assigned_specialist"] if service_rec else None
    if payload.preferred_specialist:
        sp = find_specialist(payload.preferred_specialist)
        if not sp:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Requested specialist is not in the CareBridge Family Clinic directory.",
            )
        if canonical_service not in sp["services"]:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=(
                    f"{sp['name']} ({sp['specialty']}) does not cover {canonical_service}. "
                    f"Please select {resolved_specialist} instead."
                ),
            )
        resolved_specialist = sp["name"]

    record = await db.create_appointment_request(
        session_id=session_id,
        service=canonical_service,
        preferred_specialist=resolved_specialist,
        patient_name=payload.patient_name.strip(),
        mobile_number=mobile,
        email=email,
        preferred_contact_method=payload.preferred_contact_method,
        preferred_date=payload.preferred_date.strip(),
        preferred_time=payload.preferred_time.strip(),
        consent_given=payload.consent_given,
    )

    masked_mobile = mask_phone(mobile)
    masked_email = mask_email(email)
    logger.info(
        "Recorded CareBridge appointment request id=%s session=%s service=%s phone=%s email=%s",
        record["id"],
        session_id,
        canonical_service,
        masked_mobile,
        masked_email,
    )

    confirmation_message = (
        f"Thanks. I've recorded your request for {canonical_service} with a preference for "
        f"{record['preferred_date']} at {record['preferred_time']}. The clinic team will check the "
        "specialist's schedule and contact you using your preferred contact method. This is a "
        "request, not a confirmed appointment yet."
    )

    return AppointmentRequestResponse(
        id=record["id"],
        session_id=session_id,
        service=canonical_service,
        preferred_specialist=resolved_specialist,
        patient_name=record["patient_name"],
        masked_mobile=masked_mobile,
        masked_email=masked_email,
        preferred_contact_method=record["preferred_contact_method"],
        preferred_date=record["preferred_date"],
        preferred_time=record["preferred_time"],
        consent_given=record["consent_given"],
        status=record["status"],
        confirmation_message=confirmation_message,
        simulated_demo=True,
        created_at=record["created_at"],
    )


@app.get(
    "/api/sessions/{session_id}/appointment-requests",
    response_model=list[AppointmentRequestResponse],
)
async def list_session_appointment_requests(
    session_id: str,
    db: Database = Depends(get_db),
) -> list[AppointmentRequestResponse]:
    """Return appointment requests strictly scoped to the given session_id with masked contacts."""
    session = await db.get_session(session_id)
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")

    rows = await db.get_appointment_requests(session_id)
    return [
        AppointmentRequestResponse(
            id=row["id"],
            session_id=row["session_id"],
            service=row["service"],
            preferred_specialist=row["preferred_specialist"],
            patient_name=row["patient_name"],
            masked_mobile=mask_phone(row["mobile_number"]),
            masked_email=mask_email(row["email"]),
            preferred_contact_method=row["preferred_contact_method"],
            preferred_date=row["preferred_date"],
            preferred_time=row["preferred_time"],
            consent_given=row["consent_given"],
            status=row["status"],
            confirmation_message=(
                f"Request for {row['service']} ({row['preferred_date']} at {row['preferred_time']}) "
                "is pending staff verification."
            ),
            simulated_demo=True,
            created_at=row["created_at"],
        )
        for row in rows
    ]
