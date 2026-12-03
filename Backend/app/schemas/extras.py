from datetime import date, datetime
from typing import List, Optional
from pydantic import BaseModel, Field


class FertilizerInventoryCreate(BaseModel):
    fertilizer_name: str = Field(..., min_length=2, max_length=100)
    stock_quantity_kg: float = Field(..., ge=0)
    purchase_price_inr: float = Field(..., ge=0)
    supplier: str = Field(..., min_length=2, max_length=120)
    purchase_date: date
    usage_notes: Optional[str] = None


class FertilizerInventoryUpdate(BaseModel):
    fertilizer_name: Optional[str] = None
    stock_quantity_kg: Optional[float] = Field(default=None, ge=0)
    purchase_price_inr: Optional[float] = Field(default=None, ge=0)
    supplier: Optional[str] = None
    purchase_date: Optional[date] = None
    usage_notes: Optional[str] = None


class FertilizerInventoryOut(BaseModel):
    inventory_id: int
    fertilizer_name: str
    stock_quantity_kg: float
    purchase_price_inr: float
    supplier: str
    purchase_date: date
    usage_notes: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class IrrigationScheduleCreate(BaseModel):
    farm_id: int
    crop_id: int
    irrigation_date: date
    water_quantity_liters: float = Field(..., gt=0)
    reminder_enabled: bool = True
    status: str = "Scheduled"
    notes: Optional[str] = None


class IrrigationScheduleUpdate(BaseModel):
    irrigation_date: Optional[date] = None
    water_quantity_liters: Optional[float] = Field(default=None, gt=0)
    reminder_enabled: Optional[bool] = None
    status: Optional[str] = None
    notes: Optional[str] = None


class IrrigationScheduleOut(BaseModel):
    schedule_id: int
    farm_id: int
    farm_name: Optional[str] = None
    crop_id: int
    crop_name: Optional[str] = None
    irrigation_date: date
    water_quantity_liters: float
    reminder_enabled: bool
    status: str
    notes: Optional[str] = None
    created_at: datetime


class NotificationOut(BaseModel):
    notification_id: int
    category: str
    title: str
    message: str
    is_read: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class AdminUserUpdate(BaseModel):
    role: Optional[str] = None
    is_active: Optional[bool] = None
