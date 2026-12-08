"""Local FastMCP server exposing simulated demo slot availability tools."""

from typing import Any
from mcp.server.mcpserver import MCPServer
from app.database import Database

DISCLOSURE = (
    "Simulated demo data only — these are not real hospital slots and do not "
    "confirm a real medical appointment."
)


def create_availability_mcp(db: Database) -> MCPServer:
    """Create an MCPServer exposing simulated demo availability tools."""
    mcp = MCPServer("carevoice-demo-availability")

    @mcp.tool()
    async def check_available_slots(
        service: str | None = None,
        date: str | None = None,
    ) -> dict[str, Any]:
        """Check simulated demo appointment slots by service and/or date (today/tomorrow)."""
        available = await db.query_slots(service=service, slot_date=date, only_available=True)
        all_slots = await db.query_slots(service=service, slot_date=date, only_available=False)
        return {
            "simulated_demo": True,
            "disclosure": DISCLOSURE,
            "service": service,
            "date": date,
            "available_slots": available,
            "all_matching_slots": all_slots,
        }

    @mcp.tool()
    async def check_slot_status(
        time: str,
        service: str | None = None,
        date: str | None = None,
    ) -> dict[str, Any]:
        """Verify whether a requested demo slot is Available or Booked before booking."""
        matches = await db.check_slot_status(slot_time=time, service=service, slot_date=date)
        alternatives = await db.query_slots(service=service, slot_date=date, only_available=True)
        return {
            "simulated_demo": True,
            "disclosure": DISCLOSURE,
            "matches": matches,
            "available_alternatives": alternatives,
        }

    return mcp
