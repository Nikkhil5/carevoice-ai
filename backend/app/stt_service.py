"""Sarvam AI Speech-to-Text client (fallback when browser SpeechRecognition fails)."""

import logging
import httpx

logger = logging.getLogger("carevoice.stt")


class SarvamSTTError(Exception):
    """Raised when Sarvam STT fails or is unconfigured."""


class SarvamSTTService:
    """Transcribes uploaded audio via Sarvam AI Saaras v4."""

    def __init__(
        self,
        api_key: str,
        stt_url: str = "https://api.sarvam.ai/speech-to-text",
        model: str = "saaras:v4",
        language_code: str = "en-IN",
    ) -> None:
        self.api_key = api_key.strip()
        self.stt_url = stt_url
        self.model = model
        self.language_code = language_code

    @property
    def is_configured(self) -> bool:
        return bool(self.api_key)

    async def transcribe(
        self,
        audio_bytes: bytes,
        filename: str = "recording.webm",
        content_type: str = "audio/webm",
    ) -> str:
        """Send audio bytes to Sarvam STT and return transcript text."""
        if not self.is_configured:
            raise SarvamSTTError("SARVAM_API_KEY is not configured")

        headers = {"api-subscription-key": self.api_key}
        clean_mime = (content_type or "audio/webm").split(";")[0].strip().lower() or "audio/webm"
        files = {"file": (filename, audio_bytes, clean_mime)}
        data = {
            "model": self.model,
            "language_code": self.language_code,
            "mode": "transcribe",
        }

        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                res = await client.post(self.stt_url, headers=headers, files=files, data=data)
                if res.status_code >= 400:
                    raise SarvamSTTError(f"Sarvam STT error {res.status_code}: {res.text}")
                payload = res.json()
                return str(payload.get("transcript", "")).strip()
        except SarvamSTTError:
            raise
        except Exception as exc:
            logger.error("sarvam_stt_failed: %s", exc)
            raise SarvamSTTError(f"Sarvam STT failed: {exc}") from exc
