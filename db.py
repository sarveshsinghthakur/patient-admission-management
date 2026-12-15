"""Database engine and schema.

SQLite by default so the app runs locally with zero setup; PostgreSQL through
the DATABASE_URL environment variable in production (Vercel + Neon). Both
persist data across server restarts.
"""
import os

from sqlalchemy import Column, Date, Integer, MetaData, String, Table, create_engine


def _database_url() -> str:
    url = os.getenv("DATABASE_URL", "").strip()
    if not url:
        return "sqlite:///./patients.db"
    # Neon issues postgres:// URLs; point SQLAlchemy at the psycopg (v3) driver.
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://") :]
    if url.startswith("postgresql://") and "+" not in url.split("://", 1)[0]:
        return url.replace("postgresql://", "postgresql+psycopg://", 1)
    return url


DATABASE_URL = _database_url()
IS_SQLITE = DATABASE_URL.startswith("sqlite")

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False} if IS_SQLITE else {},
    pool_pre_ping=True,
    future=True,
)

metadata = MetaData()

patients = Table(
    "patients",
    metadata,
    Column("id", Integer, primary_key=True, autoincrement=True),
    Column("name", String(120), nullable=False),
    Column("age", Integer, nullable=False),
    Column("gender", String(30), nullable=False),
    Column("ward", String(60), nullable=False),
    Column("department", String(60), nullable=False),
    Column("doctor", String(60), nullable=False),
    Column("admission_date", Date, nullable=False),
    Column("status", String(20), nullable=False),
)


def init_db() -> None:
    """Create tables if they do not exist yet. Safe to call repeatedly."""
    metadata.create_all(engine)
