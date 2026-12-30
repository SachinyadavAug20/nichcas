"""Async SQLAlchemy setup for the NIHCAS backend.

Defaults to a file-backed SQLite database (``nihcas.db``) so the backend runs
with zero configuration. Set ``DATABASE_URL`` to a Postgres connection string
to switch databases.
"""

from os import environ
from typing import AsyncGenerator

from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase

DATABASE_URL = environ.get("DATABASE_URL", "sqlite+aiosqlite:///./nihcas.db")

engine = create_async_engine(DATABASE_URL, echo=False, pool_pre_ping=True)
AsyncSessionLocal = async_sessionmaker(
    engine, expire_on_commit=False, class_=AsyncSession
)


class Base(DeclarativeBase):
    pass


async def get_session() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSessionLocal() as session:
        yield session


async def init_db() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
