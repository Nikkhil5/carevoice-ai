"""Sarvam Bulbul v4 Flash HTTP streaming TTS service."""

import logging
from typing import AsyncIterator
import httpx

logger = logging.getLogger("carevoice.tts")


class SarvamUnavailableError(Exception):
    """Raised when Sarvam TTS is not configured or unreachable."""


class SarvamTTSService:
    """Streams MP3 audio from Sarvam AI Bulbul v4 Flash."""

    def __init__(
        self,
        api_key: str,
        tts_url: str = "https://api.sarvam.ai/text-to-speech/stream",
        model: str = "bulbul:v4-flash",
        default_speaker: str = "aparna_hi_customer",
        language_code: str = "en-IN",
    ) -> None:
        self.api_key = api_key.strip()
        self.tts_url = tts_url
        self.model = model
        self.default_speaker = default_speaker
        self.language_code = language_code

    @property
    def is_configured(self) -> bool:
        return bool(self.api_key)

    async def stream_speech(
        self,
        text: str,
        speaker: str | None = None,
    ) -> AsyncIterator[bytes]:
        """Stream MP3 audio chunks from Sarvam Bulbul v4 Flash."""
        if not self.is_configured:
            raise SarvamUnavailableError("SARVAM_API_KEY is not configured")

        payload = {
            "text": text,
            "target_language_code": self.language_code,
            "model": self.model,
            "speaker": speaker or self.default_speaker,
            "speech_sample_rate": 22050,
            "output_audio_codec": "mp3",
        }
        headers = {
            "api-subscription-key": self.api_key,
            "Content-Type": "application/json",
        }

        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                async with client.stream(
                    "POST", self.tts_url, json=payload, headers=headers
                ) as response:
                    if response.status_code >= 400:
                        body = await response.aread()
                        raise SarvamUnavailableError(
                            f"Sarvam TTS error {response.status_code}: {body.decode(errors='ignore')}"
                        )
                    async for chunk in response.aiter_bytes(chunk_size=4096):
                        if chunk:
                            yield chunk
        except SarvamUnavailableError:
            raise
        except Exception as exc:
            logger.error("sarvam_tts_stream_failed: %s", exc)
            raise SarvamUnavailableError(f"Sarvam TTS stream failed: {exc}") from exc
