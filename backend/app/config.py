"""Application configuration loaded from environment variables."""

from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Server-side configuration for CareVoice AI."""

    app_name: str = "CareVoice AI Backend"
    app_env: str = "development"
    agentplace_mcp_url: str = "https://rgbl7wz46hca.run.agentplace.io/mcp"
    agentplace_agent_id: str = "rgbl7wz46hca"
    mcp_timeout_seconds: float = 45.0
    database_path: str = "./carevoice.db"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    log_level: str = "INFO"

    # Sarvam Bulbul v4 Flash TTS (Server-Side Only)
    sarvam_api_key: str = ""
    sarvam_tts_url: str = "https://api.sarvam.ai/text-to-speech/stream"
    sarvam_tts_model: str = "bulbul:v4-flash"
    sarvam_tts_speaker: str = "aparna_hi_customer"
    sarvam_tts_language: str = "en-IN"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> list[str]:
        """Parse comma-separated CORS origins."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings."""
    return Settings()
