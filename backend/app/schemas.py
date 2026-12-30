"""Pydantic schemas for the NIHCAS API."""

from datetime import datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr


class UserBase(BaseModel):
    email: Optional[EmailStr] = None
    handle: Optional[str] = None
    provider: Optional[str] = None


class UserOut(UserBase):
    id: UUID
    plan: str
    pass_expires_at: Optional[datetime] = None
    exports_used: int
    member_since: datetime

    model_config = ConfigDict(from_attributes=True)


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class SessionOut(BaseModel):
    user: UserOut
    token: str


class OAuthStart(BaseModel):
    provider: str
    email: Optional[EmailStr] = None
    redirect: Optional[str] = None


class ExportAuthorizeRequest(BaseModel):
    format: str = "GLB"


class ExportAuthorizeResponse(BaseModel):
    authorized: bool
    exports_used: int
    exports_limit: Optional[int] = None
    message: Optional[str] = None


class CheckoutRequest(BaseModel):
    plan: str
    currency: str = "USD"


class CheckoutResponse(BaseModel):
    order_id: str
    plan: str
    amount: int
    currency: str
    checkout_url: str


class WebhookRequest(BaseModel):
    event: str
    data: dict


class WebhookResponse(BaseModel):
    received: bool


class ShowcaseItemOut(BaseModel):
    id: UUID
    slug: str
    title: str
    creator_handle: Optional[str] = None
    image_url: Optional[str] = None
    likes: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class WaitlistRequest(BaseModel):
    email: EmailStr
    tool: Optional[str] = None


class WaitlistResponse(BaseModel):
    joined: bool
    email: str
    message: str
