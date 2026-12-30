"""Authentication helpers.

Dev mode (``NIHCAS_MOCK_AUTH=true``) issues opaque bearer tokens stored in an
in-memory map -- good enough to exercise the full frontend/auth flow without
any OAuth client secrets. Real OAuth (Google / GitHub) is stubbed with a clear
error pointing at where to wire provider credentials.
"""

import os
import secrets
from typing import Dict, Optional

from fastapi import HTTPException, status

from .database import AsyncSessionLocal
from .models import User

# In-memory dev token store: token -> user id. Reset on restart.
TOKEN_STORE: Dict[str, str] = {}

MOCK_AUTH = os.environ.get("NIHCAS_MOCK_AUTH", "true").lower() == "true"


def issue_token(user_id: str) -> str:
    token = secrets.token_urlsafe(32)
    TOKEN_STORE[token] = user_id
    return token


def user_for_token(token: Optional[str]) -> Optional[str]:
    if not token:
        return None
    return TOKEN_STORE.get(token)


async def get_or_create_user(
    session, provider: str, email: Optional[str], handle: Optional[str] = None
) -> User:
    from sqlalchemy import select

    user = None
    if email:
        result = await session.execute(select(User).where(User.email == email))
        user = result.scalar_one_or_none()
    if user is None and handle:
        result = await session.execute(select(User).where(User.handle == handle))
        user = result.scalar_one_or_none()
    if user is None:
        user = User(
            email=email,
            handle=handle or f"user_{secrets.token_hex(4)}",
            provider=provider,
        )
        session.add(user)
        await session.flush()
    else:
        user.provider = provider
        if email and not user.email:
            user.email = email
        await session.flush()
    return user


class OAuthNotConfigured(HTTPException):
    def __init__(self, provider: str) -> None:
        super().__init__(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail=(
                f"OAuth for {provider} is not configured. "
                f"Set {provider.upper()}_CLIENT_ID and {provider.upper()}_CLIENT_SECRET, "
                "or run with NIHCAS_MOCK_AUTH=true."
            ),
        )
