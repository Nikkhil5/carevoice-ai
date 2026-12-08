"""Official Python MCP SDK client with persistent Streamable HTTP session reuse."""

import asyncio
from contextlib import AsyncExitStack
import json
import logging
import time
from typing import Any

from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client

logger = logging.getLogger("carevoice.mcp")


class AgentplaceError(Exception):
    """Base exception for Agentplace MCP failures."""


class AgentplaceTimeoutError(AgentplaceError):
    """Raised when an Agentplace MCP call exceeds the configured timeout."""


class AgentplaceUnavailableError(AgentplaceError):
    """Raised when Agentplace MCP is unreachable or returns a transport error."""


class AgentplaceToolError(AgentplaceError):
    """Raised when an Agentplace MCP tool returns an error or unexpected payload."""


class AgentplaceMCPClient:
    """Reusable Streamable HTTP MCP client for Agentplace Luna."""

    def __init__(self, mcp_url: str, timeout_seconds: float = 45.0) -> None:
        self.mcp_url = mcp_url
        self.timeout_seconds = timeout_seconds
        self._lock = asyncio.Lock()
        self._exit_stack: AsyncExitStack | None = None
        self._session: ClientSession | None = None

    async def _ensure_session(self) -> ClientSession:
        """Return an initialized persistent ClientSession, creating one if needed."""
        if self._session is not None:
            return self._session

        stack = AsyncExitStack()
        try:
            read_stream, write_stream = await stack.enter_async_context(
                streamable_http_client(self.mcp_url)
            )
            session = await stack.enter_async_context(
                ClientSession(read_stream, write_stream)
            )
            await asyncio.wait_for(session.initialize(), timeout=min(self.timeout_seconds, 15.0))
            self._exit_stack = stack
            self._session = session
            logger.info("mcp_persistent_session_initialized")
            return session
        except Exception:
            await stack.aclose()
            self._exit_stack = None
            self._session = None
            raise

    async def close(self) -> None:
        """Close the persistent MCP session and underlying transport."""
        async with self._lock:
            if self._exit_stack is not None:
                try:
                    await self._exit_stack.aclose()
                except Exception:
                    pass
                self._exit_stack = None
                self._session = None

    async def _reset_session(self) -> None:
        """Drop broken persistent session so the next call reconnects cleanly."""
        if self._exit_stack is not None:
            try:
                await self._exit_stack.aclose()
            except Exception:
                pass
            self._exit_stack = None
            self._session = None

    async def _call_tool(self, tool_name: str, arguments: dict[str, Any]) -> tuple[list[str], float]:
        """Invoke an MCP tool using the persistent session (with 1 automatic reconnect)."""
        start = time.perf_counter()

        async def _execute() -> list[str]:
            async with self._lock:
                for attempt in range(2):
                    try:
                        session = await self._ensure_session()
                        result = await session.call_tool(tool_name, arguments)
                        if result.is_error:
                            raise AgentplaceToolError(f"MCP tool '{tool_name}' returned an error.")
                        texts: list[str] = []
                        for item in result.content:
                            text = getattr(item, "text", None)
                            if text:
                                texts.append(text)
                        return texts
                    except AgentplaceToolError:
                        raise
                    except Exception:
                        await self._reset_session()
                        if attempt == 1:
                            raise
                return []

        try:
            texts = await asyncio.wait_for(_execute(), timeout=self.timeout_seconds)
            latency_ms = round((time.perf_counter() - start) * 1000, 2)
            logger.info(
                "mcp_tool_success",
                extra={"tool": tool_name, "mcp_latency_ms": latency_ms},
            )
            return texts, latency_ms
        except asyncio.TimeoutError as exc:
            latency_ms = round((time.perf_counter() - start) * 1000, 2)
            logger.error(
                "mcp_tool_timeout",
                extra={"tool": tool_name, "mcp_latency_ms": latency_ms},
            )
            raise AgentplaceTimeoutError(
                f"Agentplace MCP tool '{tool_name}' timed out after {self.timeout_seconds}s"
            ) from exc
        except AgentplaceError:
            raise
        except Exception as exc:
            latency_ms = round((time.perf_counter() - start) * 1000, 2)
            logger.error(
                "mcp_tool_unavailable",
                extra={"tool": tool_name, "mcp_latency_ms": latency_ms, "error": str(exc)},
            )
            raise AgentplaceUnavailableError(f"Agentplace MCP unavailable: {exc}") from exc

    async def ping(self) -> float:
        """Verify MCP connectivity using the persistent session."""
        start = time.perf_counter()
        try:
            async with self._lock:
                session = await self._ensure_session()
                await asyncio.wait_for(session.list_tools(), timeout=min(self.timeout_seconds, 10.0))
            return round((time.perf_counter() - start) * 1000, 2)
        except asyncio.TimeoutError as exc:
            await self._reset_session()
            raise AgentplaceTimeoutError("Agentplace MCP health check timed out") from exc
        except Exception as exc:
            await self._reset_session()
            raise AgentplaceUnavailableError(f"Agentplace MCP health check failed: {exc}") from exc

    async def create_session(self) -> tuple[str, float]:
        """Call Agentplace createSession and return (agentplace_session_id, latency_ms)."""
        texts, latency_ms = await self._call_tool("createSession", {})
        if not texts:
            raise AgentplaceToolError("createSession returned empty content")
        try:
            payload = json.loads(texts[0])
            session_id = payload["sessionId"]
        except (json.JSONDecodeError, KeyError, TypeError) as exc:
            raise AgentplaceToolError(f"Unexpected createSession payload: {texts[0]}") from exc
        return session_id, latency_ms

    async def ask_agent(self, agentplace_session_id: str, message: str) -> tuple[str, float]:
        """Call Agentplace askAgent with an existing sessionId and return (reply, latency_ms)."""
        texts, latency_ms = await self._call_tool(
            "askAgent",
            {"sessionId": agentplace_session_id, "message": message},
        )
        if not texts:
            raise AgentplaceToolError("askAgent returned empty content")
        return texts[0], latency_ms

    async def get_conversation_history(
        self, agentplace_session_id: str, limit: int = 50
    ) -> tuple[list[dict[str, Any]], float]:
        """Call Agentplace getConversationHistory and return (entries, latency_ms)."""
        texts, latency_ms = await self._call_tool(
            "getConversationHistory",
            {"sessionId": agentplace_session_id, "limit": limit},
        )
        if not texts:
            return [], latency_ms
        try:
            parsed = json.loads(texts[0])
            if isinstance(parsed, list):
                return parsed, latency_ms
            if isinstance(parsed, dict) and "history" in parsed:
                return parsed["history"], latency_ms
            return [{"role": "system", "content": texts[0]}], latency_ms
        except json.JSONDecodeError:
            return [{"role": "assistant", "content": t} for t in texts], latency_ms

    async def get_agent_info(self) -> tuple[dict[str, Any], float]:
        """Call Agentplace getAgentInfo and return (info_dict, latency_ms)."""
        texts, latency_ms = await self._call_tool("getAgentInfo", {})
        if not texts:
            return {}, latency_ms
        try:
            parsed = json.loads(texts[0])
            return parsed if isinstance(parsed, dict) else {"raw": parsed}, latency_ms
        except json.JSONDecodeError:
            return {"description": texts[0]}, latency_ms
