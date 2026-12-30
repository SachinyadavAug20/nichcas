"""API routes for NIHCAS.

Endpoints:
  GET    /auth/me
  POST   /auth/google
  POST   /auth/github
  POST   /api/export/authorize
  POST   /api/billing/checkout
  POST   /api/billing/webhook
  GET    /api/showcase
  POST   /api/waitlist
"""

from datetime import datetime, timedelta, timezone
from uuid import uuid4

from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from .auth import MOCK_AUTH, get_or_create_user, issue_token, user_for_token
from .crud import (
    add_invoice,
    add_waitlist_entry,
    can_export,
    list_showcase,
    record_export,
)
from .database import AsyncSessionLocal, get_session
from .models import User
from .schemas import (
    CheckoutRequest,
    CheckoutResponse,
    ExportAuthorizeRequest,
    ExportAuthorizeResponse,
    OAuthStart,
    Token,
    UserOut,
    WaitlistRequest,
    WaitlistResponse,
    WebhookRequest,
    WebhookResponse,
)

router = APIRouter()


async def current_user(
    authorization: str | None = Header(default=None),
    session: AsyncSession = Depends(get_session),
) -> User:
    token = None
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1]
    user_id = user_for_token(token) if token else None
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="not signed in"
        )
    result = await session.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="user not found"
        )
    return user


async def _oauth_start(provider: str, body: OAuthStart) -> Token:
    if not MOCK_AUTH:
        raise OAuthNotConfigured(provider)
    email = body.email or f"{provider}_user@example.com"
    handle = f"{provider}_dev"
    async with AsyncSessionLocal() as session:
        user = await get_or_create_user(session, provider, email, handle)
        await session.commit()
    token = issue_token(str(user.id))
    return Token(access_token=token, token_type="bearer")


@router.get("/auth/me", response_model=UserOut)
async def auth_me(user: User = Depends(current_user)) -> UserOut:
    return UserOut.model_validate(user)


@router.post("/auth/google", response_model=Token)
async def auth_google(body: OAuthStart) -> Token:
    return await _oauth_start("google", body)


@router.post("/auth/github", response_model=Token)
async def auth_github(body: OAuthStart) -> Token:
    return await _oauth_start("github", body)


@router.post("/api/export/authorize", response_model=ExportAuthorizeResponse)
async def export_authorize(
    body: ExportAuthorizeRequest,
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> ExportAuthorizeResponse:
    authorized, limit, message = await can_export(user)
    if authorized:
        await record_export(session, user, body.format)
    return ExportAuthorizeResponse(
        authorized=authorized,
        exports_used=user.exports_used,
        exports_limit=limit,
        message=message,
    )


@router.post("/api/billing/checkout", response_model=CheckoutResponse)
async def billing_checkout(
    body: CheckoutRequest,
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> CheckoutResponse:
    order_id = f"NHC-{uuid4().hex[:8].upper()}"
    if body.plan == "pro":
        amount = 900 if body.currency == "USD" else 29900
    elif body.plan == "pass":
        amount = 1500
        body.currency = "USD"
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="unknown plan"
        )

    await add_invoice(session, user, order_id, amount, body.currency)
    user.plan = body.plan
    if body.plan == "pass":
        user.pass_expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    else:
        user.pass_expires_at = None
    await session.flush()
    return CheckoutResponse(
        order_id=order_id,
        plan=body.plan,
        amount=amount,
        currency=body.currency,
        checkout_url=(
            f"/checkout/success?plan={body.plan}"
            f"&currency={body.currency}&order={order_id}"
        ),
    )


@router.post("/api/billing/webhook", response_model=WebhookResponse)
async def billing_webhook(_body: WebhookRequest) -> WebhookResponse:
    # Stub: a real provider (Stripe / Lemon Squeezy) would POST here. We record
    # the event idempotently in a production build.
    return WebhookResponse(received=True)


@router.get("/api/showcase")
async def showcase(session: AsyncSession = Depends(get_session)):
    items = await list_showcase(session)
    return [
        {
            "id": str(item.id),
            "slug": item.slug,
            "title": item.title,
            "creator_handle": item.creator_handle,
            "image_url": item.image_url,
            "likes": item.likes,
            "created_at": item.created_at.isoformat() if item.created_at else None,
        }
        for item in items
    ]


@router.post("/api/waitlist", response_model=WaitlistResponse)
async def waitlist(
    body: WaitlistRequest, session: AsyncSession = Depends(get_session)
) -> WaitlistResponse:
    await add_waitlist_entry(session, body.email, body.tool)
    return WaitlistResponse(
        joined=True,
        email=body.email,
        message="You're on the NIHCAS waitlist.",
    )
