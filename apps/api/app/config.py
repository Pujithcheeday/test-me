from __future__ import annotations

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables or local .env."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    allowed_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    transcribe_device: str = "cpu"
    transcribe_model: str = "small"
    transcribe_compute_type: str = "int8"
    model_cache_dir: Path = Path("./model_cache")

    enable_cloud_coaching: bool = False
    enable_cloud_voice: bool = False
    enable_history: bool = False

    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"

    elevenlabs_api_key: str = ""
    elevenlabs_voice_id: str = ""
    elevenlabs_model_id: str = "eleven_multilingual_v2"

    supabase_url: str = ""
    supabase_publishable_key: str = ""
    supabase_jwks_url: str = ""

    max_audio_seconds: int = 600
    max_upload_bytes: int = 80 * 1024 * 1024
    analysis_timeout_seconds: int = 180
    temp_dir: Path = Path("./temp_uploads")

    @property
    def origins_list(self) -> list[str]:
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]

    @property
    def cloud_coaching_ready(self) -> bool:
        return bool(self.enable_cloud_coaching and self.gemini_api_key.strip())

    @property
    def cloud_voice_ready(self) -> bool:
        return bool(
            self.enable_cloud_voice
            and self.elevenlabs_api_key.strip()
            and self.elevenlabs_voice_id.strip()
        )


def get_settings() -> Settings:
    return Settings()
