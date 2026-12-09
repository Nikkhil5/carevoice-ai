"""CareBridge Family Clinic knowledge-base catalog, schedule lookup, medical safety, and privacy helpers.

All clinic data is derived directly from:
docs/knowledge-base/CareBridge_Clinic_Knowledge_Base_Enterprise_v2.pdf (Fictional Demonstration Profile).
"""

from __future__ import annotations

import re
from typing import Any

DEMO_DISCLOSURE = (
    "Fictional demonstration profile only — CareBridge Family Clinic, its specialists, "
    "and schedules are sample data. No real calendar or clinic staff system is connected."
)

CLINIC_PROFILE: dict[str, Any] = {
    "name": "CareBridge Family Clinic",
    "type": "Multi-specialty outpatient clinic (demonstration profile)",
    "location": "Sector 67, Mohali, Punjab, India",
    "time_zone": "India Standard Time (IST, UTC+05:30)",
    "operating_hours": "Monday–Saturday, 9:00 AM–6:00 PM",
    "weekly_closure": "Sunday",
    "public_holidays": "Closed unless clinic staff announce otherwise",
    "appointment_channel": "Administrative request collected by the agent; staff confirmation required",
    "public_phone_email": "Not configured in this sample",
    "fees_insurance_payment": "Not configured in this sample",
    "live_calendar": "Not connected in this sample",
    "demo_disclosure": DEMO_DISCLOSURE,
}

CLINIC_SERVICES: list[dict[str, Any]] = [
    {
        "id": "01",
        "name": "General Consultation",
        "description": "First point of contact for a patient who wants to discuss a general health concern with a physician.",
        "assigned_specialist": "Dr. Meera Kapoor",
        "listed_days": ["Monday", "Wednesday", "Friday"],
        "listed_hours": "9:00 AM–1:00 PM",
        "start_hour": 9,
        "end_hour": 13,
    },
    {
        "id": "02",
        "name": "Preventive Health Consultation",
        "description": "Discussion with a physician about general wellness and preventive-care questions.",
        "assigned_specialist": "Dr. Meera Kapoor",
        "listed_days": ["Monday", "Wednesday", "Friday"],
        "listed_hours": "9:00 AM–1:00 PM",
        "start_hour": 9,
        "end_hour": 13,
    },
    {
        "id": "03",
        "name": "Fever, Cold & Cough Consultation",
        "description": "Physician consultation request for common illness-related concerns.",
        "assigned_specialist": "Dr. Meera Kapoor",
        "listed_days": ["Monday", "Wednesday", "Friday"],
        "listed_hours": "9:00 AM–1:00 PM",
        "start_hour": 9,
        "end_hour": 13,
    },
    {
        "id": "04",
        "name": "Dental Check-up",
        "description": "Appointment request for a dental assessment and discussion of oral-health concerns.",
        "assigned_specialist": "Dr. Arjun Malhotra",
        "listed_days": ["Tuesday", "Thursday", "Saturday"],
        "listed_hours": "10:00 AM–2:00 PM",
        "start_hour": 10,
        "end_hour": 14,
    },
    {
        "id": "05",
        "name": "Eye Check-up",
        "description": "Appointment request for an eye-health or vision-related assessment.",
        "assigned_specialist": "Dr. Sara Thomas",
        "listed_days": ["Monday", "Thursday", "Saturday"],
        "listed_hours": "2:00 PM–6:00 PM",
        "start_hour": 14,
        "end_hour": 18,
    },
]

SPECIALISTS: list[dict[str, Any]] = [
    {
        "name": "Dr. Meera Kapoor",
        "specialty": "General Physician",
        "qualifications": "MBBS, MD (General Medicine)",
        "services": [
            "General Consultation",
            "Preventive Health Consultation",
            "Fever, Cold & Cough Consultation",
        ],
        "listed_days": ["Monday", "Wednesday", "Friday"],
        "listed_hours": "9:00 AM–1:00 PM",
        "start_hour": 9,
        "end_hour": 13,
        "routing_note": "Route requests for the three mapped services to the general-physician schedule for staff verification.",
    },
    {
        "name": "Dr. Arjun Malhotra",
        "specialty": "Dental Specialist",
        "qualifications": "BDS, MDS (Conservative Dentistry & Endodontics)",
        "services": ["Dental Check-up"],
        "listed_days": ["Tuesday", "Thursday", "Saturday"],
        "listed_hours": "10:00 AM–2:00 PM",
        "start_hour": 10,
        "end_hour": 14,
        "routing_note": "Route dental requests to the dental schedule. Do not substitute a general physician or ophthalmologist.",
    },
    {
        "name": "Dr. Sara Thomas",
        "specialty": "Ophthalmologist",
        "qualifications": "MBBS, MS (Ophthalmology)",
        "services": ["Eye Check-up"],
        "listed_days": ["Monday", "Thursday", "Saturday"],
        "listed_hours": "2:00 PM–6:00 PM",
        "start_hour": 14,
        "end_hour": 18,
        "routing_note": "Route eye-check-up requests to the ophthalmology schedule. Do not substitute another specialty.",
    },
]

SERVICE_ALIASES: dict[str, str] = {
    "general consultation": "General Consultation",
    "preventive health consultation": "Preventive Health Consultation",
    "fever, cold & cough consultation": "Fever, Cold & Cough Consultation",
    "fever cold and cough consultation": "Fever, Cold & Cough Consultation",
    "dental check-up": "Dental Check-up",
    "dental checkup": "Dental Check-up",
    "eye check-up": "Eye Check-up",
    "eye checkup": "Eye Check-up",
}

DAY_ALIASES: dict[str, str] = {
    "mon": "Monday",
    "monday": "Monday",
    "tue": "Tuesday",
    "tues": "Tuesday",
    "tuesday": "Tuesday",
    "wed": "Wednesday",
    "wednesday": "Wednesday",
    "thu": "Thursday",
    "thur": "Thursday",
    "thurs": "Thursday",
    "thursday": "Thursday",
    "fri": "Friday",
    "friday": "Friday",
    "sat": "Saturday",
    "saturday": "Saturday",
    "sun": "Sunday",
    "sunday": "Sunday",
}

EMERGENCY_KEYWORDS = (
    "chest pain",
    "difficulty breathing",
    "shortness of breath",
    "can't breathe",
    "stroke",
    "severe allergic",
    "heavy bleeding",
    "fainting",
    "loss of consciousness",
    "unconscious",
)

MEDICAL_QUESTION_KEYWORDS = (
    "what medicine",
    "which medicine",
    "prescribe",
    "dosage",
    "dose",
    "diagnose",
    "what is wrong with me",
    "should i take",
    "antibiotic",
    "painkiller",
    "interpret my",
    "test results",
)

EMERGENCY_RESPONSE = (
    "Those symptoms may need urgent medical attention. Please call 112 in India or go to the "
    "nearest emergency department now. I can't assess this safely through the assistant, and you "
    "should not wait for a routine clinic callback."
)

NON_EMERGENCY_HANDOFF_RESPONSE = (
    "I can help with appointment requests, but I can't assess symptoms or recommend medicines. "
    "With your permission, I can ask the clinic team to follow up so a clinician can advise you."
)


def normalize_service_name(raw: str | None) -> str | None:
    """Return canonical CareBridge service name, or None if invalid."""
    if not raw:
        return None
    return SERVICE_ALIASES.get(raw.strip().lower())


def normalize_day_name(raw: str | None) -> str | None:
    """Return canonical weekday name (Monday..Sunday), or None if not recognized."""
    if not raw:
        return None
    return DAY_ALIASES.get(raw.strip().lower())


def get_service_record(service_name: str) -> dict[str, Any] | None:
    """Return service metadata for a canonical service name."""
    canonical = normalize_service_name(service_name)
    if not canonical:
        return None
    return next((s for s in CLINIC_SERVICES if s["name"] == canonical), None)


def find_specialist(name: str | None) -> dict[str, Any] | None:
    """Look up a configured CareBridge specialist by full or partial name."""
    if not name:
        return None
    needle = name.strip().lower()
    for sp in SPECIALISTS:
        if sp["name"].lower() == needle or needle in sp["name"].lower():
            return sp
    return None


def _parse_hour_24(time_str: str | None) -> int | None:
    if not time_str:
        return None
    m = re.match(r"^\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)\s*$", time_str, re.IGNORECASE)
    if not m:
        return None
    hour = int(m.group(1))
    meridiem = m.group(3).lower()
    if meridiem == "pm" and hour != 12:
        hour += 12
    elif meridiem == "am" and hour == 12:
        hour = 0
    return hour


def check_specialist_schedule(
    specialist_name: str,
    day: str | None = None,
    preferred_time: str | None = None,
) -> dict[str, Any]:
    """Check whether a specialist is listed on the requested day/time without inventing live availability."""
    sp = find_specialist(specialist_name)
    if not sp:
        return {
            "found": False,
            "requested_specialist": specialist_name,
            "available_for_request": False,
            "reason": "Requested specialist is not in the CareBridge Family Clinic sample directory.",
            "alternatives": [
                {
                    "name": item["name"],
                    "specialty": item["specialty"],
                    "services": item["services"],
                    "listed_days": item["listed_days"],
                    "listed_hours": item["listed_hours"],
                }
                for item in SPECIALISTS
            ],
            "demo_disclosure": DEMO_DISCLOSURE,
        }

    canonical_day = normalize_day_name(day) if day else None
    day_ok = True if canonical_day is None else canonical_day in sp["listed_days"]

    hour_24 = _parse_hour_24(preferred_time)
    time_ok = True
    if hour_24 is not None:
        time_ok = sp["start_hour"] <= hour_24 < sp["end_hour"]

    available = day_ok and time_ok
    days_str = ", ".join(sp["listed_days"])
    if available:
        guidance = (
            f"{sp['name']}'s listed clinic hours are {days_str}, {sp['listed_hours']}. "
            "No live calendar is connected; clinic staff will verify exact slot availability."
        )
    else:
        mismatch = canonical_day or preferred_time or "the requested period"
        guidance = (
            f"{sp['name']}'s listed clinic days are {days_str}, from {sp['listed_hours']}. "
            f"{mismatch} is not listed for this specialist. Would you like to record a preferred "
            "time on one of those listed days, or ask the clinic team to follow up?"
        )

    return {
        "found": True,
        "specialist": sp["name"],
        "specialty": sp["specialty"],
        "qualifications": sp["qualifications"],
        "services": sp["services"],
        "listed_days": sp["listed_days"],
        "listed_hours": sp["listed_hours"],
        "requested_day": canonical_day or day,
        "requested_time": preferred_time,
        "available_for_request": available,
        "guidance": guidance,
        "demo_disclosure": DEMO_DISCLOSURE,
    }


def classify_medical_intent(text: str) -> dict[str, str]:
    """Classify emergency indicators vs non-emergency medical questions."""
    low = text.lower()
    if any(kw in low for kw in EMERGENCY_KEYWORDS):
        return {"level": "emergency", "guidance": EMERGENCY_RESPONSE}
    if any(kw in low for kw in MEDICAL_QUESTION_KEYWORDS):
        return {"level": "non_emergency_handoff", "guidance": NON_EMERGENCY_HANDOFF_RESPONSE}
    return {"level": "none", "guidance": ""}


def mask_phone(phone: str | None) -> str | None:
    """Mask all but the last 4 digits of a phone number for logs and diagnostic views."""
    if not phone:
        return None
    digits = re.sub(r"\D", "", phone)
    if len(digits) <= 4:
        return "*" * len(digits)
    return f"{'*' * (len(digits) - 4)}{digits[-4:]}"


def mask_email(email: str | None) -> str | None:
    """Mask email local-part for logs and diagnostic views."""
    if not email or "@" not in email:
        return None
    local, domain = email.split("@", 1)
    prefix = local[0] if local else "*"
    return f"{prefix}***@{domain}"
