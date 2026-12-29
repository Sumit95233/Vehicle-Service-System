from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application runtime settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "AutoPulse Vehicle Service System"
    app_version: str = "1.0.0"
    environment: str = "development"
    debug: bool = False
    api_v1_prefix: str = "/api/v1"

    secret_key: str = "autopulse-dev-secret-change-in-production-32chars"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 720

    database_url: str = "sqlite:///./data/autopulse.db"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000"

    default_gst_rate: float = 18.0
    company_name: str = "AutoPulse Motors & Service Center"
    company_gstin: str = "27AABCA1234F1Z5"
    company_address: str = "Plot 42, Industrial Estate, Sector 18, Gurugram, HR 122015"
    company_phone: str = "+91 98100 45678"
    company_email: str = "service@autopulse.in"

    seed_demo_data: bool = True

    @property
    def cors_origin_list(self) -> List[str]:
        origins = [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]
        return origins or ["http://localhost:5173"]

    def ensure_sqlite_dir(self) -> None:
        if self.database_url.startswith("sqlite:///"):
            raw_path = self.database_url.replace("sqlite:///", "", 1)
            if raw_path != ":memory:":
                db_path = Path(raw_path)
                db_path.parent.mkdir(parents=True, exist_ok=True)


@lru_cache
def get_settings() -> Settings:
    return Settings()
