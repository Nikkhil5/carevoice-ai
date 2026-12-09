"""Async SQLite persistence for sessions, messages, and latency metrics."""

from datetime import datetime, timezone
from typing import Any
import aiosqlite


class Database:
    """Lightweight async SQLite wrapper for CareVoice AI."""

    def __init__(self, db_path: str) -> None:
        self.db_path = db_path

    async def init(self) -> None:
        """Create required tables if they do not exist."""
        async with aiosqlite.connect(self.db_path) as db:
            await db.execute(
                """
                CREATE TABLE IF NOT EXISTS sessions (
                    id TEXT PRIMARY KEY,
                    agentplace_session_id TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'active',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )
            await db.execute(
                """
                CREATE TABLE IF NOT EXISTS messages (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    session_id TEXT NOT NULL,
                    role TEXT NOT NULL,
                    content TEXT NOT NULL,
                    mcp_latency_ms REAL,
                    total_latency_ms REAL,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (session_id) REFERENCES sessions(id)
                )
                """
            )
            await db.execute(
                """
                CREATE TABLE IF NOT EXISTS mock_slots (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    service TEXT NOT NULL,
                    slot_date TEXT NOT NULL,
                    slot_time TEXT NOT NULL,
                    status TEXT NOT NULL CHECK (status IN ('Available', 'Booked')),
                    UNIQUE(service, slot_date, slot_time)
                )
                """
            )
            await db.execute(
                """
                CREATE TABLE IF NOT EXISTS demo_bookings (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    session_id TEXT NOT NULL UNIQUE,
                    department TEXT NOT NULL,
                    patient_name TEXT NOT NULL,
                    slot_date TEXT NOT NULL,
                    slot_time TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'Simulated Booking',
                    created_at TEXT NOT NULL
                )
                """
            )
            await db.execute(
                """
                CREATE TABLE IF NOT EXISTS appointment_requests (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    session_id TEXT NOT NULL,
                    service TEXT NOT NULL,
                    preferred_specialist TEXT,
                    patient_name TEXT NOT NULL,
                    mobile_number TEXT,
                    email TEXT,
                    preferred_contact_method TEXT NOT NULL,
                    preferred_date TEXT NOT NULL,
                    preferred_time TEXT NOT NULL,
                    consent_given INTEGER NOT NULL DEFAULT 1,
                    status TEXT NOT NULL DEFAULT 'Request Prepared — Pending Staff Verification',
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (session_id) REFERENCES sessions(id)
                )
                """
            )
            await db.commit()
        await self._seed_mock_slots()

    async def _seed_mock_slots(self) -> None:
        """Seed deterministic simulated demo availability slots if empty."""
        seed_rows = [
            # General Consultation
            ("General Consultation", "today", "09:30 AM", "Booked"),
            ("General Consultation", "today", "11:00 AM", "Available"),
            ("General Consultation", "today", "03:00 PM", "Available"),
            ("General Consultation", "tomorrow", "09:30 AM", "Available"),
            ("General Consultation", "tomorrow", "11:00 AM", "Booked"),
            ("General Consultation", "tomorrow", "02:30 PM", "Available"),
            ("General Consultation", "tomorrow", "04:30 PM", "Available"),
            # Dental Checkup
            ("Dental Checkup", "today", "10:00 AM", "Available"),
            ("Dental Checkup", "today", "11:00 AM", "Booked"),
            ("Dental Checkup", "today", "04:00 PM", "Available"),
            ("Dental Checkup", "tomorrow", "10:30 AM", "Available"),
            ("Dental Checkup", "tomorrow", "11:00 AM", "Booked"),
            ("Dental Checkup", "tomorrow", "03:30 PM", "Available"),
            # Eye Checkup
            ("Eye Checkup", "today", "09:00 AM", "Available"),
            ("Eye Checkup", "today", "12:00 PM", "Booked"),
            ("Eye Checkup", "tomorrow", "10:00 AM", "Available"),
            ("Eye Checkup", "tomorrow", "11:00 AM", "Available"),
            ("Eye Checkup", "tomorrow", "05:00 PM", "Booked"),
        ]
        async with aiosqlite.connect(self.db_path) as db:
            await db.executemany(
                """
                INSERT OR IGNORE INTO mock_slots (service, slot_date, slot_time, status)
                VALUES (?, ?, ?, ?)
                """,
                seed_rows,
            )
            await db.commit()

    async def query_slots(
        self,
        service: str | None = None,
        slot_date: str | None = None,
        only_available: bool = False,
    ) -> list[dict[str, Any]]:
        """Query deterministic mock appointment slots by service and/or date."""
        clauses: list[str] = []
        params: list[Any] = []
        if service:
            clauses.append("LOWER(service) = LOWER(?)")
            params.append(service)
        if slot_date:
            clauses.append("LOWER(slot_date) = LOWER(?)")
            params.append(slot_date)
        if only_available:
            clauses.append("status = 'Available'")

        where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        sql = f"SELECT service, slot_date, slot_time, status FROM mock_slots {where} ORDER BY id ASC"
        async with aiosqlite.connect(self.db_path) as db:
            db.row_factory = aiosqlite.Row
            async with db.execute(sql, params) as cursor:
                rows = await cursor.fetchall()
                return [dict(row) for row in rows]

    async def check_slot_status(
        self,
        slot_time: str,
        service: str | None = None,
        slot_date: str | None = None,
    ) -> list[dict[str, Any]]:
        """Check status of a specific time slot before simulating a booking."""
        clauses = ["LOWER(slot_time) = LOWER(?)"]
        params: list[Any] = [slot_time.strip()]
        if service:
            clauses.append("LOWER(service) = LOWER(?)")
            params.append(service)
        if slot_date:
            clauses.append("LOWER(slot_date) = LOWER(?)")
            params.append(slot_date)

        sql = f"SELECT service, slot_date, slot_time, status FROM mock_slots WHERE {' AND '.join(clauses)} ORDER BY id ASC"
        async with aiosqlite.connect(self.db_path) as db:
            db.row_factory = aiosqlite.Row
            async with db.execute(sql, params) as cursor:
                rows = await cursor.fetchall()
                return [dict(row) for row in rows]

    async def upsert_demo_booking(
        self,
        session_id: str,
        department: str,
        patient_name: str,
        slot_date: str,
        slot_time: str,
    ) -> dict[str, Any]:
        """Persist or update a simulated demo booking from an active session."""
        now = datetime.now(timezone.utc).isoformat()
        async with aiosqlite.connect(self.db_path) as db:
            await db.execute(
                """
                INSERT INTO demo_bookings (session_id, department, patient_name, slot_date, slot_time, status, created_at)
                VALUES (?, ?, ?, ?, ?, 'Simulated Booking', ?)
                ON CONFLICT(session_id) DO UPDATE SET
                    department = excluded.department,
                    patient_name = excluded.patient_name,
                    slot_date = excluded.slot_date,
                    slot_time = excluded.slot_time,
                    created_at = excluded.created_at
                """,
                (session_id, department, patient_name, slot_date, slot_time, now),
            )
            await db.commit()
        return {
            "session_id": session_id,
            "department": department,
            "patient_name": patient_name,
            "slot_date": slot_date,
            "slot_time": slot_time,
            "status": "Simulated Booking",
            "created_at": now,
        }

    async def list_demo_bookings(self, limit: int = 20) -> list[dict[str, Any]]:
        """List recent simulated demo bookings ordered newest first."""
        async with aiosqlite.connect(self.db_path) as db:
            db.row_factory = aiosqlite.Row
            async with db.execute(
                """
                SELECT id, session_id, department, patient_name, slot_date, slot_time, status, created_at
                FROM demo_bookings
                ORDER BY id DESC
                LIMIT ?
                """,
                (limit,),
            ) as cursor:
                rows = await cursor.fetchall()
                return [dict(row) for row in rows]

    async def ping(self) -> bool:
        """Verify SQLite connectivity."""
        async with aiosqlite.connect(self.db_path) as db:
            async with db.execute("SELECT 1") as cursor:
                row = await cursor.fetchone()
                return row is not None and row[0] == 1

    async def create_session(self, session_id: str, agentplace_session_id: str) -> str:
        """Persist a new application session mapped to an Agentplace sessionId."""
        now = datetime.now(timezone.utc).isoformat()
        async with aiosqlite.connect(self.db_path) as db:
            await db.execute(
                """
                INSERT INTO sessions (id, agentplace_session_id, status, created_at, updated_at)
                VALUES (?, ?, 'active', ?, ?)
                """,
                (session_id, agentplace_session_id, now, now),
            )
            await db.commit()
        return now

    async def get_session(self, session_id: str) -> dict[str, Any] | None:
        """Fetch session record by application session ID."""
        async with aiosqlite.connect(self.db_path) as db:
            db.row_factory = aiosqlite.Row
            async with db.execute(
                "SELECT id, agentplace_session_id, status, created_at, updated_at FROM sessions WHERE id = ?",
                (session_id,),
            ) as cursor:
                row = await cursor.fetchone()
                return dict(row) if row else None

    async def update_session_status(self, session_id: str, status: str) -> None:
        """Update session status (active, expired, failed)."""
        now = datetime.now(timezone.utc).isoformat()
        async with aiosqlite.connect(self.db_path) as db:
            await db.execute(
                "UPDATE sessions SET status = ?, updated_at = ? WHERE id = ?",
                (status, now, session_id),
            )
            await db.commit()

    async def add_message(
        self,
        session_id: str,
        role: str,
        content: str,
        mcp_latency_ms: float | None = None,
        total_latency_ms: float | None = None,
    ) -> str:
        """Persist a customer or agent text message with latency metrics."""
        now = datetime.now(timezone.utc).isoformat()
        async with aiosqlite.connect(self.db_path) as db:
            await db.execute(
                """
                INSERT INTO messages (session_id, role, content, mcp_latency_ms, total_latency_ms, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (session_id, role, content, mcp_latency_ms, total_latency_ms, now),
            )
            await db.execute(
                "UPDATE sessions SET updated_at = ? WHERE id = ?",
                (now, session_id),
            )
            await db.commit()
        return now

    async def get_messages(self, session_id: str) -> list[dict[str, Any]]:
        """Retrieve locally stored messages for a session."""
        async with aiosqlite.connect(self.db_path) as db:
            db.row_factory = aiosqlite.Row
            async with db.execute(
                """
                SELECT role, content, mcp_latency_ms, total_latency_ms, created_at
                FROM messages
                WHERE session_id = ?
                ORDER BY id ASC
                """,
                (session_id,),
            ) as cursor:
                rows = await cursor.fetchall()
                return [dict(row) for row in rows]

    async def create_appointment_request(
        self,
        session_id: str,
        service: str,
        preferred_specialist: str | None,
        patient_name: str,
        mobile_number: str | None,
        email: str | None,
        preferred_contact_method: str,
        preferred_date: str,
        preferred_time: str,
        consent_given: bool,
    ) -> dict[str, Any]:
        """Persist a session-scoped simulated appointment request (pending staff verification)."""
        now = datetime.now(timezone.utc).isoformat()
        status_label = "Request Prepared — Pending Staff Verification"
        async with aiosqlite.connect(self.db_path) as db:
            cursor = await db.execute(
                """
                INSERT INTO appointment_requests (
                    session_id, service, preferred_specialist, patient_name,
                    mobile_number, email, preferred_contact_method,
                    preferred_date, preferred_time, consent_given, status, created_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    session_id,
                    service,
                    preferred_specialist,
                    patient_name,
                    mobile_number,
                    email,
                    preferred_contact_method,
                    preferred_date,
                    preferred_time,
                    1 if consent_given else 0,
                    status_label,
                    now,
                ),
            )
            req_id = cursor.lastrowid
            await db.commit()
        return {
            "id": req_id,
            "session_id": session_id,
            "service": service,
            "preferred_specialist": preferred_specialist,
            "patient_name": patient_name,
            "mobile_number": mobile_number,
            "email": email,
            "preferred_contact_method": preferred_contact_method,
            "preferred_date": preferred_date,
            "preferred_time": preferred_time,
            "consent_given": consent_given,
            "status": status_label,
            "created_at": now,
        }

    async def get_appointment_requests(self, session_id: str) -> list[dict[str, Any]]:
        """Return appointment requests strictly scoped to the given session_id."""
        async with aiosqlite.connect(self.db_path) as db:
            db.row_factory = aiosqlite.Row
            async with db.execute(
                """
                SELECT id, session_id, service, preferred_specialist, patient_name,
                       mobile_number, email, preferred_contact_method,
                       preferred_date, preferred_time, consent_given, status, created_at
                FROM appointment_requests
                WHERE session_id = ?
                ORDER BY id DESC
                """,
                (session_id,),
            ) as cursor:
                rows = await cursor.fetchall()
                result = []
                for row in rows:
                    item = dict(row)
                    item["consent_given"] = bool(item["consent_given"])
                    result.append(item)
                return result
