"""Deterministic mock availability parsing and context builder."""

import re
from app.database import Database

AVAILABILITY_KEYWORDS = (
    "slot",
    "slots",
    "available",
    "availability",
    "timing",
    "timings",
    "other time",
    "what time",
    "openings",
)


def _normalize_time(raw: str) -> str:
    m = re.match(r"^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$", raw.strip(), re.IGNORECASE)
    if not m:
        return raw.strip().upper()
    hour = int(m.group(1))
    minute = m.group(2) or "00"
    meridiem = m.group(3).upper()
    return f"{hour:02d}:{minute} {meridiem}"


def extract_query_filters(
    message: str,
    recent_messages: list[dict[str, str]] | None = None,
) -> tuple[str | None, str | None, str | None]:
    """Extract (service, date, normalized_time) from message and prior session context."""
    combined = " ".join([*(m.get("content", "") for m in (recent_messages or [])), message])

    def find_service(text: str) -> str | None:
        low = text.lower()
        if "dental" in low:
            return "Dental Checkup"
        if "eye" in low:
            return "Eye Checkup"
        if "general" in low:
            return "General Consultation"
        return None

    def find_date(text: str) -> str | None:
        low = text.lower()
        if "tomorrow" in low:
            return "tomorrow"
        if "today" in low:
            return "today"
        return None

    service = find_service(message) or find_service(combined)
    slot_date = find_date(message) or find_date(combined)

    time_match = re.search(r"\b(\d{1,2}(?::\d{2})?\s*(?:am|pm))\b", message, re.IGNORECASE)
    slot_time = _normalize_time(time_match.group(1)) if time_match else None
    return service, slot_date, slot_time


async def build_availability_context(
    db: Database,
    session_id: str,
    message: str,
) -> tuple[str, dict | None]:
    """
    If message asks about availability or selects a time slot, query SQLite mock_slots.
    Returns (message_for_luna, booked_slot_rejection_info_or_none).
    """
    lower = message.lower()
    is_availability_query = any(kw in lower for kw in AVAILABILITY_KEYWORDS)
    history = await db.get_messages(session_id)
    service, slot_date, slot_time = extract_query_filters(message, history)

    if not is_availability_query and not slot_time:
        return message, None

    if slot_time:
        matches = await db.check_slot_status(
            slot_time=slot_time,
            service=service,
            slot_date=slot_date,
        )
        alternatives = await db.query_slots(
            service=service,
            slot_date=slot_date,
            only_available=True,
        )
        alt_text = ", ".join(
            f"{s['service']} ({s['slot_date']} at {s['slot_time']})" for s in alternatives
        ) or "none"

        booked_matches = [m for m in matches if m["status"] == "Booked"]
        available_matches = [m for m in matches if m["status"] == "Available"]

        if booked_matches and not available_matches:
            b = booked_matches[0]
            rejection = {
                "rejected": True,
                "slot": b,
                "alternatives": alternatives,
            }
            enriched = (
                f"{message}\n\n"
                f"[Simulated Demo Availability Check: {b['service']} on {b['slot_date']} at "
                f"{b['slot_time']} is BOOKED in the simulated demo dataset. Do NOT simulate booking "
                f"this slot. Politely inform the user it is booked in our simulated demo data, disclose "
                f"that availability is simulated demo data (not real hospital availability), and offer "
                f"these available demo slots: {alt_text}.]"
            )
            return enriched, rejection

        if available_matches:
            a = available_matches[0]
            enriched = (
                f"{message}\n\n"
                f"[Simulated Demo Availability Check: {a['service']} on {a['slot_date']} at "
                f"{a['slot_time']} is AVAILABLE in the simulated demo dataset. Clearly disclose that "
                f"this is simulated demo data, not real hospital availability or a real confirmed appointment.]"
            )
            return enriched, None

    available = await db.query_slots(service=service, slot_date=slot_date, only_available=True)
    slot_list = ", ".join(
        f"{s['service']} ({s['slot_date']} at {s['slot_time']})" for s in available
    ) or "No simulated demo slots match that filter."
    enriched = (
        f"{message}\n\n"
        f"[Simulated Demo Availability Context: Available demo slots in SQLite: {slot_list}. "
        f"List these exact available demo options concisely and clearly disclose that this is "
        f"simulated demo data, not real hospital availability.]"
    )
    return enriched, None


async def maybe_persist_demo_booking(
    db: Database,
    session_id: str,
    reply: str,
) -> dict | None:
    """
    When Luna presents a test booking summary, persist the structured
    department, patient name, date, and time into SQLite demo_bookings.
    """
    low = reply.lower()
    if "summary" not in low and "test booking" not in low and "demo booking" not in low:
        return None

    history = await db.get_messages(session_id)
    combined = " ".join([*(m.get("content", "") for m in history), reply])

    # Extract department/service
    dept_match = re.search(
        r"(?:Service|Department)\s*:\s*\*?\*?\s*(General Consultation|Dental Checkup|Eye Checkup)",
        reply,
        re.IGNORECASE,
    )
    department = dept_match.group(1) if dept_match else None
    if not department:
        svc, _, _ = extract_query_filters(reply, history)
        department = svc

    # Extract patient name
    name_match = re.search(
        r"(?:Full\s*name|Patient\s*name|Name)\s*:\s*\*?\*?\s*([A-Za-z][A-Za-z .'-]{1,40})",
        reply,
        re.IGNORECASE,
    )
    if not name_match:
        name_match = re.search(
            r"(?:my full name is|my name is|thanks,|thank you,)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})",
            combined,
            re.IGNORECASE,
        )
    patient_name = name_match.group(1).strip().rstrip(".") if name_match else None

    # Extract preferred date
    date_match = re.search(
        r"(?:Preferred\s*date|Date)\s*:\s*\*?\*?\s*([^\n*]+)",
        reply,
        re.IGNORECASE,
    )
    slot_date = date_match.group(1).strip() if date_match else None
    if not slot_date:
        _, d, _ = extract_query_filters(reply, history)
        slot_date = d

    # Extract preferred time
    time_match = re.search(
        r"(?:Preferred\s*time|Time)\s*:\s*\*?\*?\s*(\d{1,2}(?::\d{2})?\s*(?:AM|PM))",
        reply,
        re.IGNORECASE,
    )
    if not time_match:
        time_match = re.search(r"\b(\d{1,2}(?::\d{2})?\s*(?:am|pm))\b", combined, re.IGNORECASE)
    slot_time = _normalize_time(time_match.group(1)) if time_match else None

    if department and patient_name and slot_date and slot_time:
        return await db.upsert_demo_booking(
            session_id=session_id,
            department=department,
            patient_name=patient_name,
            slot_date=slot_date,
            slot_time=slot_time,
        )
    return None
