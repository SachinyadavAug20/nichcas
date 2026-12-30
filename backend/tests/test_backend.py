"""Pytest suite for the NIHCAS backend.

Runs against a file-backed SQLite database so no external services are needed.
"""

import uuid
from datetime import datetime, timedelta, timezone

import pytest
from httpx import ASGITransport, AsyncClient

from app.database import AsyncSessionLocal, engine, init_db
from app.main import app
from app.models import Base, User


@pytest.fixture(scope="session")
def anyio_backend():
    return "asyncio"


@pytest.fixture(autouse=True, scope="session")
async def prepare_database():
    await init_db()
    yield
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)


@pytest.fixture
async def session():
    async with AsyncSessionLocal() as session:
        yield session


@pytest.fixture
async def client():
    transport = ASGITransport(app=app)
    async with AsyncClient(
        transport=transport, base_url="http://testserver"
    ) as client:
        yield client


async def _make_user(
    session,
    email="a@example.com",
    handle="maker_a",
    plan="free",
    exports_used=0,
    pass_expires_at=None,
):
    user = User(
        email=email,
        handle=handle,
        provider="demo",
        plan=plan,
        exports_used=exports_used,
        pass_expires_at=pass_expires_at,
    )
    session.add(user)
    await session.flush()
    await session.commit()
    return user


@pytest.mark.asyncio
async def test_health(client):
    resp = await client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"


@pytest.mark.asyncio
async def test_auth_me_requires_login(client):
    resp = await client.get("/auth/me")
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_google_mock_then_me(client, session):
    resp = await client.post(
        "/auth/google",
        json={"provider": "google", "email": "alice@example.com"},
    )
    assert resp.status_code == 200, resp.text
    token = resp.json()["access_token"]
    resp = await client.get(
        "/auth/me", headers={"Authorization": f"Bearer {token}"}
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["email"] == "alice@example.com"
    assert data["plan"] == "free"


@pytest.mark.asyncio
async def test_export_authorize_free_gate(session):
    user = await _make_user(
        session, email="bob@example.com", handle="bob", exports_used=0
    )
    from app.crud import can_export

    authorized, limit, message = await can_export(user)
    assert authorized is True
    assert limit == 1

    user.exports_used = 1
    await session.flush()
    authorized, limit, message = await can_export(user)
    assert authorized is False
    assert limit == 0


@pytest.mark.asyncio
async def test_export_authorize_unlimited_for_pro(session):
    user = await _make_user(
        session, email="pro@example.com", handle="pro_user", plan="pro"
    )
    from app.crud import can_export

    authorized, limit, message = await can_export(user)
    assert authorized is True
    assert limit is None


@pytest.mark.asyncio
async def test_pass_expires(session):
    from app.crud import can_export

    user = await _make_user(
        session,
        email="pass@example.com",
        handle="pass_user",
        plan="pass",
        exports_used=1,
        pass_expires_at=datetime.now(timezone.utc) - timedelta(days=1),
    )
    authorized, _, _ = await can_export(user)
    assert authorized is False  # expired pass and no free export left


@pytest.mark.asyncio
async def test_pass_active(session):
    from app.crud import can_export

    user = await _make_user(
        session,
        email="pass2@example.com",
        handle="pass_user2",
        plan="pass",
        pass_expires_at=datetime.now(timezone.utc) + timedelta(days=6),
    )
    authorized, _, _ = await can_export(user)
    assert authorized is True


@pytest.mark.asyncio
async def test_checkout_creates_invoice(client, session):
    resp = await client.post(
        "/auth/google",
        json={"provider": "google", "email": "checkout@example.com"},
    )
    token = resp.json()["access_token"]

    resp = await client.post(
        "/api/billing/checkout",
        json={"plan": "pass", "currency": "USD"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 200, resp.text
    data = resp.json()
    assert data["plan"] == "pass"
    assert data["amount"] == 1500
    assert data["currency"] == "USD"
    assert "order_id" in data


@pytest.mark.asyncio
async def test_showcase_and_waitlist(client, session):
    resp = await client.get("/api/showcase")
    assert resp.status_code == 200
    assert isinstance(resp.json(), list)

    resp = await client.post(
        "/api/waitlist",
        json={"email": "wait@example.com", "tool": "svg-3d"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["joined"] is True
    assert data["email"] == "wait@example.com"


@pytest.mark.asyncio
async def test_webhook(client):
    resp = await client.post(
        "/api/billing/webhook",
        json={"event": "checkout.completed", "data": {}},
    )
    assert resp.status_code == 200
    assert resp.json()["received"] is True
