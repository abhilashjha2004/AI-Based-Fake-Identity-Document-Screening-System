import json
import os
import re
from urllib.parse import quote_plus, unquote
from pydantic import AliasChoices, Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from functools import lru_cache
from typing import Any, List, Optional


def _normalize_mongo_uri(raw_uri: str) -> str:
    """Safely normalize common Render/Vercel dashboard copy-paste issues in MongoDB URIs."""
    uri = str(raw_uri or "").strip()
    if not uri:
        return ""

    # Strip accidental surrounding quotes pasted into env UI
    if (uri.startswith('"') and uri.endswith('"')) or (uri.startswith("'") and uri.endswith("'")):
        uri = uri[1:-1].strip()

    # Strip accidental KEY= prefix pasted into value field
    for prefix in ("MONGO_URI=", "MONGODB_URL="):
        if uri.startswith(prefix):
            uri = uri[len(prefix) :].strip()
            if (uri.startswith('"') and uri.endswith('"')) or (uri.startswith("'") and uri.endswith("'")):
                uri = uri[1:-1].strip()

    # Normalize unescaped characters in userinfo syntactically (zero DNS lookups)
    m = re.match(r"^(mongodb(?:\+srv)?://)([^:/@?#]+):(.+)@([A-Za-z0-9.\-:,\[\]]+(?:[/?].*)?)$", uri)
    if m:
        scheme, user, password, rest = m.groups()
        # Only re-encode if password contains unescaped RFC-3986 reserved characters
        if re.search(r"[^A-Za-z0-9\-._~%]", password):
            encoded_user = quote_plus(unquote(user))
            encoded_pass = quote_plus(unquote(password))
            return f"{scheme}{encoded_user}:{encoded_pass}@{rest}"

    return uri


class Settings(BaseSettings):
    # App
    APP_NAME: str = "AI Fake Document Screening System"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = False
    ENVIRONMENT: str = "development"

    # API
    API_V1_PREFIX: str = "/api/v1"

    # Security (accepts SECRET_KEY or JWT_SECRET in production env)
    SECRET_KEY: str = Field(
        default="change-this-in-production-use-openssl-rand-hex-32",
        validation_alias=AliasChoices("SECRET_KEY", "JWT_SECRET"),
    )
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 1 day
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # Database (MongoDB — accepts MONGO_URI or MONGODB_URL, and MONGO_DB_NAME or MONGODB_DB_NAME)
    MONGODB_URL: str = Field(
        default="mongodb://localhost:27017",
        validation_alias=AliasChoices("MONGO_URI", "MONGODB_URL"),
    )
    MONGODB_DB_NAME: str = Field(
        default="screening_db",
        validation_alias=AliasChoices("MONGO_DB_NAME", "MONGODB_DB_NAME"),
    )

    # Redis / Celery
    REDIS_URL: str = "redis://localhost:6379"
    CELERY_BROKER_URL: str = "redis://localhost:6379/0"
    CELERY_RESULT_BACKEND: str = "redis://localhost:6379/1"

    # File Storage ("auto" backs up to MongoDB document_blobs when connected to MongoDB)
    STORAGE_BACKEND: str = "auto"
    UPLOAD_DIR: str = "uploads"
    MAX_FILE_SIZE_MB: int = 10
    ALLOWED_EXTENSIONS: Any = ["jpg", "jpeg", "png", "pdf"]
    S3_BUCKET: Optional[str] = None
    S3_REGION: str = "ap-south-1"

    # ML Models
    ML_MODELS_DIR: str = "../ml/saved_models"
    FORGERY_MODEL_PATH: str = "../ml/saved_models/forgery_detector.pth"
    CLASSIFIER_MODEL_PATH: str = "../ml/saved_models/doc_classifier.pth"

    # CORS
    FRONTEND_URL: Optional[str] = None
    CORS_ORIGIN_REGEX: Optional[str] = r"https://verifai(?:-[a-z0-9-]+)?-abhilashjha2004-5226s-projects\.vercel\.app"
    CORS_ORIGINS: Any = [
        "http://localhost:3000",
        "http://localhost:5173",
        "https://verifai-puce.vercel.app",
        "https://verifai-dw530f2sb-abhilashjha2004-5226s-projects.vercel.app",
    ]

    @field_validator("CORS_ORIGINS", "ALLOWED_EXTENSIONS", mode="before")
    @classmethod
    def _parse_list_setting(cls, value: Any) -> List[str]:
        if isinstance(value, list):
            return [str(v).strip() for v in value if str(v).strip()]
        if isinstance(value, str):
            raw = value.strip()
            if not raw:
                return []
            if raw.startswith("["):
                try:
                    parsed = json.loads(raw)
                    if isinstance(parsed, list):
                        return [str(v).strip() for v in parsed if str(v).strip()]
                except json.JSONDecodeError:
                    pass
            return [part.strip() for part in raw.split(",") if part.strip()]
        return []

    def get_cors_origins(self) -> List[str]:
        origins = [o.rstrip("/") for o in (self.CORS_ORIGINS or []) if o]
        if self.FRONTEND_URL:
            for item in self.FRONTEND_URL.split(","):
                cleaned = item.strip().rstrip("/")
                if cleaned and cleaned not in origins:
                    origins.append(cleaned)
        return origins

    @model_validator(mode="after")
    def _prefer_non_empty_env_aliases(self) -> "Settings":
        """Ensure an empty string in one alias does not shadow a valid sibling and normalize Mongo URI."""
        candidates = [
            _normalize_mongo_uri(self.MONGODB_URL or ""),
            _normalize_mongo_uri(os.getenv("MONGO_URI", "")),
            _normalize_mongo_uri(os.getenv("MONGODB_URL", "")),
        ]
        chosen_uri = ""
        for cand in candidates:
            if cand and cand.startswith(("mongodb://", "mongodb+srv://")):
                chosen_uri = cand
                break
        if not chosen_uri:
            chosen_uri = next((c for c in candidates if c), "")
        self.MONGODB_URL = chosen_uri or "mongodb://localhost:27017"

        if not str(self.SECRET_KEY or "").strip():
            fallback_secret = os.getenv("SECRET_KEY", "").strip() or os.getenv("JWT_SECRET", "").strip()
            self.SECRET_KEY = fallback_secret or "change-this-in-production-use-openssl-rand-hex-32"

        if not str(self.MONGODB_DB_NAME or "").strip():
            fallback_db = os.getenv("MONGO_DB_NAME", "").strip() or os.getenv("MONGODB_DB_NAME", "").strip()
            self.MONGODB_DB_NAME = fallback_db or "screening_db"
        return self

    model_config = SettingsConfigDict(
        env_file=".env",
        case_sensitive=True,
        extra="ignore",
    )


@lru_cache()
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
