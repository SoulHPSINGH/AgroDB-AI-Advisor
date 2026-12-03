from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, EmailStr, Field


UserRole = Literal["farmer", "agronomist", "admin"]


class UserRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: Optional[EmailStr] = None
    phone: Optional[str] = Field(default=None, min_length=10, max_length=20)
    password: str = Field(..., min_length=6, max_length=128)
    state: Optional[str] = Field(default=None, max_length=100)
    district: Optional[str] = Field(default=None, max_length=100)
    village: Optional[str] = Field(default=None, max_length=100)
    role: UserRole = "farmer"
    preferred_language: Literal["en", "hi"] = "en"


class LoginRequest(BaseModel):
    email: Optional[str] = None
    phone: Optional[str] = None
    password: str = Field(..., min_length=1)


class OTPRequest(BaseModel):
    phone: str = Field(..., min_length=10, max_length=20)
    purpose: Literal["login", "reset_password"] = "login"


class OTPVerifyRequest(BaseModel):
    phone: str = Field(..., min_length=10, max_length=20)
    otp_code: str = Field(..., min_length=6, max_length=6)
    purpose: Literal["login", "reset_password"] = "login"


class ForgotPasswordRequest(BaseModel):
    identifier: str = Field(..., min_length=3, max_length=255)


class ResetPasswordRequest(BaseModel):
    identifier: str = Field(..., min_length=3, max_length=255)
    otp_code: str = Field(..., min_length=6, max_length=6)
    new_password: str = Field(..., min_length=6, max_length=128)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=6, max_length=128)


class GoogleLoginRequest(BaseModel):
    id_token: str = Field(..., min_length=10)


class UserProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    preferred_language: Optional[Literal["en", "hi"]] = None
    state: Optional[str] = None
    district: Optional[str] = None
    village: Optional[str] = None


class UserResponse(BaseModel):
    user_id: int
    full_name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    role: str
    state: Optional[str] = None
    district: Optional[str] = None
    village: Optional[str] = None
    preferred_language: str
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class AuthTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class DemoOTPResponse(BaseModel):
    message: str
    demo_mode: bool
    demo_otp: Optional[str] = None
    expires_in_seconds: int
