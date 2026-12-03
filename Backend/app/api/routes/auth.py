from datetime import datetime, timedelta, timezone
import random
from typing import Any, Dict
from fastapi import APIRouter, Depends, HTTPException, status
from pymongo.database import Database

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.core.database import get_db, next_seq, strip_mongo_id, utc_now
from app.core.security import create_access_token, hash_password, verify_password
from app.schemas.auth import (
    AuthTokenResponse,
    ChangePasswordRequest,
    DemoOTPResponse,
    ForgotPasswordRequest,
    GoogleLoginRequest,
    LoginRequest,
    OTPRequest,
    OTPVerifyRequest,
    ResetPasswordRequest,
    UserProfileUpdate,
    UserRegisterRequest,
    UserResponse,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def _issue_otp(db: Database, identifier: str, purpose: str) -> DemoOTPResponse:
    settings = get_settings()
    if not settings.ENABLE_DEMO_OTP:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="SMS OTP provider is not configured and demo OTP mode is disabled.",
        )
    otp_code = f"{random.randint(100000, 999999)}"
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=10)

    db.otp_challenges.update_one(
        {"identifier": identifier, "purpose": purpose},
        {
            "$set": {
                "otp_code": otp_code,
                "expires_at": expires_at,
                "verified": False,
                "created_at": utc_now(),
            }
        },
        upsert=True,
    )
    return DemoOTPResponse(
        message="Demo OTP generated (no real SMS sent; configure an SMS provider for production).",
        demo_mode=True,
        demo_otp=otp_code,
        expires_in_seconds=600,
    )


@router.post("/register", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
def register_user(payload: UserRegisterRequest, db: Database = Depends(get_db)):
    if not payload.email and not payload.phone:
        raise HTTPException(status_code=400, detail="Either email or phone number is required.")

    norm_email = payload.email.lower() if payload.email else None
    norm_phone = payload.phone.strip() if payload.phone else None

    if norm_email and db.users.find_one({"email": norm_email}):
        raise HTTPException(status_code=409, detail="Email is already registered.")
    if norm_phone and db.users.find_one({"phone": norm_phone}):
        raise HTTPException(status_code=409, detail="Mobile number is already registered.")

    user_id = next_seq(db, "users")
    doc: Dict[str, Any] = {
        "user_id": user_id,
        "full_name": payload.full_name.strip(),
        "email": norm_email,
        "phone": norm_phone,
        "password_hash": hash_password(payload.password),
        "role": payload.role,
        "state": payload.state,
        "district": payload.district,
        "village": payload.village,
        "preferred_language": payload.preferred_language,
        "is_active": True,
        "created_at": utc_now(),
    }
    db.users.insert_one(doc)
    clean_user = strip_mongo_id(doc)
    token = create_access_token(subject=str(user_id), role=payload.role)
    return AuthTokenResponse(access_token=token, user=UserResponse.model_validate(clean_user))


@router.post("/login", response_model=AuthTokenResponse)
def login_user(payload: LoginRequest, db: Database = Depends(get_db)):
    if not payload.email and not payload.phone:
        raise HTTPException(status_code=400, detail="Provide email or phone to log in.")

    if payload.email:
        user = db.users.find_one({"email": payload.email.strip().lower()})
    else:
        user = db.users.find_one({"phone": payload.phone.strip()})

    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials.")
    if not user.get("is_active", True):
        raise HTTPException(status_code=403, detail="Account is disabled.")

    clean_user = strip_mongo_id(user)
    token = create_access_token(subject=str(user["user_id"]), role=user["role"])
    return AuthTokenResponse(access_token=token, user=UserResponse.model_validate(clean_user))


@router.post("/guest-demo", response_model=AuthTokenResponse)
def guest_demo_login(role: str = "agronomist", db: Database = Depends(get_db)):
    target_role = role if role in ("farmer", "agronomist", "admin") else "agronomist"
    user = db.users.find_one({"role": target_role}) or db.users.find_one({})
    if not user:
        raise HTTPException(status_code=404, detail="No seeded demo account found.")
    clean_user = strip_mongo_id(user)
    token = create_access_token(
        subject=str(user["user_id"]), role=user["role"], extra_claims={"demo": True}
    )
    return AuthTokenResponse(access_token=token, user=UserResponse.model_validate(clean_user))


@router.post("/request-otp", response_model=DemoOTPResponse)
def request_otp(payload: OTPRequest, db: Database = Depends(get_db)):
    phone = payload.phone.strip()
    if not db.users.find_one({"phone": phone}):
        raise HTTPException(status_code=404, detail="No user registered with this mobile number.")
    return _issue_otp(db, phone, payload.purpose)


@router.post("/verify-otp", response_model=AuthTokenResponse)
def verify_otp(payload: OTPVerifyRequest, db: Database = Depends(get_db)):
    phone = payload.phone.strip()
    challenge = db.otp_challenges.find_one({"identifier": phone, "purpose": payload.purpose})
    if not challenge or challenge["otp_code"] != payload.otp_code.strip():
        raise HTTPException(status_code=400, detail="Invalid OTP code.")

    exp = challenge["expires_at"]
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if datetime.now(timezone.utc) > exp:
        raise HTTPException(status_code=400, detail="OTP has expired. Request a new OTP.")

    user = db.users.find_one({"phone": phone})
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")

    db.otp_challenges.update_one(
        {"identifier": phone, "purpose": payload.purpose}, {"$set": {"verified": True}}
    )
    clean_user = strip_mongo_id(user)
    token = create_access_token(subject=str(user["user_id"]), role=user["role"])
    return AuthTokenResponse(access_token=token, user=UserResponse.model_validate(clean_user))


@router.post("/forgot-password", response_model=DemoOTPResponse)
def forgot_password(payload: ForgotPasswordRequest, db: Database = Depends(get_db)):
    ident = payload.identifier.strip()
    user = db.users.find_one({"$or": [{"email": ident.lower()}, {"phone": ident}]})
    if not user:
        raise HTTPException(status_code=404, detail="Account not found for given email or mobile.")
    return _issue_otp(db, ident.lower() if "@" in ident else ident, "reset_password")


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Database = Depends(get_db)):
    ident = payload.identifier.strip()
    norm_ident = ident.lower() if "@" in ident else ident
    challenge = db.otp_challenges.find_one({"identifier": norm_ident, "purpose": "reset_password"})
    if not challenge or challenge["otp_code"] != payload.otp_code.strip():
        raise HTTPException(status_code=400, detail="Invalid reset OTP code.")

    exp = challenge["expires_at"]
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if datetime.now(timezone.utc) > exp:
        raise HTTPException(status_code=400, detail="Reset OTP expired.")

    user = db.users.find_one({"$or": [{"email": ident.lower()}, {"phone": ident}]})
    if not user:
        raise HTTPException(status_code=404, detail="Account not found.")

    db.users.update_one(
        {"user_id": user["user_id"]},
        {"$set": {"password_hash": hash_password(payload.new_password)}},
    )
    db.otp_challenges.update_one(
        {"identifier": norm_ident, "purpose": "reset_password"}, {"$set": {"verified": True}}
    )
    return {"message": "Password reset successfully."}


@router.post("/google", response_model=AuthTokenResponse)
def google_login(payload: GoogleLoginRequest, db: Database = Depends(get_db)):
    settings = get_settings()
    if not settings.google_client_ids_list:
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail="Google Sign-In is not configured (set GOOGLE_CLIENT_IDS in Backend/.env).",
        )
    raise HTTPException(
        status_code=status.HTTP_501_NOT_IMPLEMENTED,
        detail="Google Sign-In requires google-auth library configuration.",
    )


@router.get("/me", response_model=UserResponse)
def get_me(current_user: Dict[str, Any] = Depends(get_current_user)):
    return UserResponse.model_validate(current_user)


@router.put("/me", response_model=UserResponse)
def update_me(
    payload: UserProfileUpdate,
    current_user: Dict[str, Any] = Depends(get_current_user),
    db: Database = Depends(get_db),
):
    updates = payload.model_dump(exclude_unset=True)
    if updates:
        db.users.update_one({"user_id": current_user["user_id"]}, {"$set": updates})
    updated = strip_mongo_id(db.users.find_one({"user_id": current_user["user_id"]}))
    return UserResponse.model_validate(updated)


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
    db: Database = Depends(get_db),
):
    if not verify_password(payload.current_password, current_user["password_hash"]):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    db.users.update_one(
        {"user_id": current_user["user_id"]},
        {"$set": {"password_hash": hash_password(payload.new_password)}},
    )
    return {"message": "Password changed successfully."}
