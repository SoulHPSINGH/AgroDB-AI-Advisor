from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "AgroDB AI Advisor API"
    APP_ENV: str = "development"
    DEBUG: bool = True

    JWT_SECRET_KEY: str = "agrodb-dev-secret-key-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440

    MONGODB_URL: str = "mongodb://localhost:27017"
    MONGODB_DB_NAME: str = "agrodb_ai"
    ALLOW_MONGOMOCK_FALLBACK: bool = True

    GROQ_API_KEY: str = ""
    GROQ_MODEL: str = "llama-3.3-70b-versatile"
    GROQ_VISION_MODEL: str = "meta-llama/llama-4-scout-17b-16e-instruct"

    GOOGLE_CLIENT_IDS: str = ""
    OPENWEATHER_API_KEY: str = ""
    DATA_GOV_API_KEY: str = ""

    CORS_ORIGINS: str = "*"
    ENABLE_DEMO_OTP: bool = True

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origins_list(self) -> List[str]:
        if self.CORS_ORIGINS.strip() == "*":
            return ["*"]
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def google_client_ids_list(self) -> List[str]:
        return [c.strip() for c in self.GOOGLE_CLIENT_IDS.split(",") if c.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
