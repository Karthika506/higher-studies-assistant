"""Environment-driven application configuration (zero hardcoded secrets or DB URIs)."""


from __future__ import annotations


import os
from urllib.parse import quote_plus


from dotenv import load_dotenv


load_dotenv()




def _require_env(name: str) -> str:
    value = (os.getenv(name) or "").strip()
    if not value or value.startswith("<"):
        raise RuntimeError(
            f"Missing required environment variable '{name}'. "
            "Copy .env.example to .env and replace placeholder values."
        )
    return value




def get_database_url() -> str:
    """Resolve SQL connection URI strictly from environment variables."""
    direct_url = (os.getenv("DATABASE_URL") or "").strip()
    if direct_url:
        if "<DB_" in direct_url or "<your_" in direct_url:
            raise RuntimeError(
                "DATABASE_URL still contains placeholder tokens. "
                "Update .env with your real database credentials."
            )
        return direct_url


    host = _require_env("DB_HOST")
    port = (os.getenv("DB_PORT") or "5432").strip()
    user = quote_plus(_require_env("DB_USER"))
    password = quote_plus(_require_env("DB_PASSWORD"))
    db_name = _require_env("DB_NAME")
    return f"postgresql://{user}:{password}@{host}:{port}/{db_name}"




def get_gemini_api_key() -> str:
    key = (os.getenv("GEMINI_API_KEY") or "").strip()
    if not key or key.startswith("<") or key == "MY_GEMINI_API_KEY":
        raise RuntimeError(
            "GEMINI_API_KEY is not configured. Set a valid key in your .env file."
        )
    return key




def get_gemini_model() -> str:
    return (os.getenv("GEMINI_MODEL") or "gemini-3.5-flash-lite").strip()




def get_frontend_origins() -> list[str]:
    raw = os.getenv("FRONTEND_ORIGINS") or "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000"
    return [origin.strip() for origin in raw.split(",") if origin.strip()]




def should_auto_seed() -> bool:
    return (os.getenv("AUTO_SEED_DEMO_DATA") or "true").strip().lower() in {"1", "true", "yes"}