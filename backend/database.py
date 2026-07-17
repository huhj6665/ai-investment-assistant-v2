"""Database engine, session, and Base declaration."""

from sqlalchemy import create_engine, inspect
from sqlalchemy.orm import sessionmaker, declarative_base
from config import settings

engine = create_engine(
    settings.DATABASE_URL,
    echo=settings.APP_ENV == "development",
    pool_pre_ping=True,
    pool_recycle=3600,
    connect_args={"connect_timeout": 5},  # fast-fail if MySQL unreachable
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    """FastAPI dependency: yields a DB session and closes it after use."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    """Create all tables if they do not exist."""
    Base.metadata.create_all(bind=engine)


def table_exists(table_name: str) -> bool:
    """Check whether a table already exists in the database."""
    inspector = inspect(engine)
    return table_name in inspector.get_table_names()


def drop_all():
    """Drop all tables — use with caution."""
    Base.metadata.drop_all(bind=engine)
