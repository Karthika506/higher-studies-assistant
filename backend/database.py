"""SQLAlchemy database engine and session management."""


from __future__ import annotations


from collections.abc import Generator


from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker


from backend.config import get_database_url
from backend.models import Base


DATABASE_URL = get_database_url()
engine_kwargs: dict = {"pool_pre_ping": True}
if DATABASE_URL.startswith("sqlite"):
    engine_kwargs["connect_args"] = {"check_same_thread": False}


engine = create_engine(DATABASE_URL, **engine_kwargs)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)




def init_tables() -> None:
    """Create missing tables for local dev convenience (schema.sql is the canonical DDL)."""
    Base.metadata.create_all(bind=engine)




def get_db() -> Generator[Session, None, None]:
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()