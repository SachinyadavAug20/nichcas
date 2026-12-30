"""Create/read helpers used by the API routes."""

from datetime import datetime, timedelta, timezone
from typing import Optional
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from .models import ExportLog, Invoice, ShowcaseItem, User, WaitlistEntry


async def get_user(session: AsyncSession, user_id: UUID) -> Optional[User]:
    result = await session.execute(select(User).where(User.id == user_id))
    return result.scalar_one_or_none()


async def get_user_by_email(session: AsyncSession, email: str) -> Optional[User]:
    result = await session.execute(select(User).where(User.email == email))
    return result.scalar_one_or_none()


async def record_export(
    session: AsyncSession, user: User, fmt: str, file_name: Optional[str] = None
) -> ExportLog:
    entry = ExportLog(user_id=user.id, format=fmt, file_name=file_name)
    user.exports_used += 1
    session.add(entry)
    await session.flush()
    return entry


async def can_export(user: User):
    """Return (authorized, remaining_limit, message) for the free-export gate.

    Pro is always unlimited. A 7-Day Launch Pass is unlimited only while its
    expiry is in the future; an expired (or never-set) pass falls through to
    the free-plan logic.
    """
    if user.plan == "pro":
        return True, None, "unlimited"
    if (
        user.plan == "pass"
        and user.pass_expires_at
        and user.pass_expires_at > datetime.now(timezone.utc)
    ):
        return True, None, "unlimited"
    if user.exports_used < 1:
        return True, 1 - user.exports_used, "one free export remaining"
    return False, 0, "free export used -- upgrade to Pro or the 7-Day Launch Pass"


async def add_invoice(
    session: AsyncSession,
    user: User,
    order_id: str,
    amount: int,
    currency: str,
) -> Invoice:
    invoice = Invoice(
        user_id=user.id, order_id=order_id, amount=amount, currency=currency
    )
    session.add(invoice)
    await session.flush()
    return invoice


async def list_showcase(session: AsyncSession, limit: int = 50) -> list[ShowcaseItem]:
    result = await session.execute(
        select(ShowcaseItem).order_by(ShowcaseItem.created_at.desc()).limit(limit)
    )
    return list(result.scalars().all())


async def add_waitlist_entry(
    session: AsyncSession, email: str, tool: Optional[str] = None
) -> WaitlistEntry:
    entry = WaitlistEntry(email=email, tool=tool)
    session.add(entry)
    await session.flush()
    return entry
