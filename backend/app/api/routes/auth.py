from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel, EmailStr, field_validator
from typing import Optional
import re

from app.core.database import get_db
from app.core.security import (
    verify_password,
    get_password_hash,
    create_access_token,
    create_refresh_token,
    get_current_user_id,
    decode_token,
)
from app.models.user import User, UserRole

router = APIRouter()


# ──────────────────────────────────────────────────────
# Pydantic Schemas
# ──────────────────────────────────────────────────────

class RegisterRequest(BaseModel):
    email: EmailStr
    username: str
    full_name: str
    password: str

    @field_validator("username")
    @classmethod
    def username_alphanumeric(cls, v: str) -> str:
        if not re.match(r"^[a-zA-Z0-9_]{3,30}$", v):
            raise ValueError("Username must be 3–30 chars, alphanumeric/underscore only")
        return v

    @field_validator("password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class UserResponse(BaseModel):
    id: str
    email: str
    username: str
    full_name: str
    role: UserRole
    is_active: bool

    class Config:
        from_attributes = True


class RefreshRequest(BaseModel):
    refresh_token: str


class DemoLoginRequest(BaseModel):
    role: UserRole = UserRole.USER


DEMO_ACCOUNTS = (
    {
        "email": "demo@example.com",
        "username": "demo_operator",
        "full_name": "Demo Operator",
        "password": "DemoPass123!",
        "role": UserRole.USER,
    },
    {
        "email": "admin@example.com",
        "username": "demo_admin",
        "full_name": "Demo Administrator",
        "password": "AdminPass123!",
        "role": UserRole.ADMIN,
    },
)


# ──────────────────────────────────────────────────────
# Helpers
# ──────────────────────────────────────────────────────

async def get_user_by_email(db, email: str) -> Optional[User]:
    doc = await db["users"].find_one({"email": email})
    return User.from_mongo(doc) if doc else None


async def get_user_by_id(db, user_id: str) -> Optional[User]:
    doc = await db["users"].find_one({"_id": user_id})
    return User.from_mongo(doc) if doc else None


async def seed_demo_users(db) -> None:
    """Ensure built-in demo accounts exist so login works out of the box."""
    for spec in DEMO_ACCOUNTS:
        existing = await get_user_by_email(db, spec["email"])
        if existing is None:
            user = User(
                email=spec["email"],
                username=spec["username"],
                full_name=spec["full_name"],
                hashed_password=get_password_hash(spec["password"]),
                role=spec["role"],
            )
            await db["users"].insert_one(user.to_mongo())


# ──────────────────────────────────────────────────────
# Routes
# ──────────────────────────────────────────────────────

@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def register(payload: RegisterRequest, db = Depends(get_db)):
    """
    Register a new user account.
    - Checks for duplicate email/username
    - Hashes password with bcrypt
    - Returns the created user (no password in response)
    """
    # Check duplicate email
    existing = await get_user_by_email(db, payload.email)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        )
    # Check duplicate username
    existing_username = await db["users"].find_one({"username": payload.username})
    if existing_username:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Username is already taken",
        )

    user = User(
        email=payload.email,
        username=payload.username,
        full_name=payload.full_name,
        hashed_password=get_password_hash(payload.password),
        role=UserRole.USER,
    )
    await db["users"].insert_one(user.to_mongo())
    return user


@router.post("/login", response_model=TokenResponse)
async def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db = Depends(get_db),
):
    """
    Authenticate with email + password.
    Returns a JWT access token + refresh token.
    """
    user = await get_user_by_email(db, form_data.username)  # username field = email
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been deactivated",
        )

    return TokenResponse(
        access_token=create_access_token(user.id),
        refresh_token=create_refresh_token(user.id),
    )


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(payload: RefreshRequest, db = Depends(get_db)):
    """Exchange a valid refresh token for a new access + refresh token pair."""
    token_data = decode_token(payload.refresh_token)
    if token_data.get("type") != "refresh":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token type",
        )
    user = await get_user_by_id(db, token_data["sub"])
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    return TokenResponse(
        access_token=create_access_token(user.id),
        refresh_token=create_refresh_token(user.id),
    )


@router.post("/demo", response_model=TokenResponse)
async def demo_login(
    payload: Optional[DemoLoginRequest] = None,
    db=Depends(get_db),
):
    """Issue JWT tokens for a built-in demo operator or admin account."""
    await seed_demo_users(db)
    target_role = payload.role if payload else UserRole.USER
    target_email = "admin@example.com" if target_role == UserRole.ADMIN else "demo@example.com"
    user = await get_user_by_email(db, target_email)
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Demo account is unavailable",
        )
    return TokenResponse(
        access_token=create_access_token(user.id),
        refresh_token=create_refresh_token(user.id),
    )


@router.get("/me", response_model=UserResponse)
async def get_me(
    current_user_id: str = Depends(get_current_user_id),
    db = Depends(get_db),
):
    """Return the currently authenticated user's profile."""
    user = await get_user_by_id(db, current_user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return user
