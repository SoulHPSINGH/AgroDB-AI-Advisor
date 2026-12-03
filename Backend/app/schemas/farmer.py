from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, EmailStr, Field


class FarmerBase(BaseModel):
    farmer_name: str = Field(..., min_length=2, max_length=120)
    phone: str = Field(..., min_length=10, max_length=20)
    email: Optional[EmailStr] = None
    village: str = Field(..., min_length=1, max_length=100)
    district: str = Field(..., min_length=1, max_length=100)
    state: str = Field(..., min_length=1, max_length=100)
    address: Optional[str] = Field(default=None, max_length=255)
    primary_soil_type: Optional[str] = Field(default="Alluvial", max_length=50)
    total_land_declared: Optional[float] = Field(default=None, ge=0)
    kisan_tag: Optional[str] = Field(default=None, max_length=64)


class FarmerCreate(FarmerBase):
    pass


class FarmerUpdate(BaseModel):
    farmer_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    phone: Optional[str] = Field(default=None, min_length=10, max_length=20)
    email: Optional[EmailStr] = None
    village: Optional[str] = None
    district: Optional[str] = None
    state: Optional[str] = None
    address: Optional[str] = None
    primary_soil_type: Optional[str] = None
    total_land_declared: Optional[float] = Field(default=None, ge=0)
    kisan_tag: Optional[str] = None


class FarmerSummaryOut(BaseModel):
    farmer_id: int
    farmer_name: str
    phone: str
    email: Optional[str] = None
    village: str
    district: str
    state: str
    address: Optional[str] = None
    primary_soil_type: Optional[str] = None
    total_land_declared: Optional[float] = None
    kisan_tag: Optional[str] = None
    qr_token: str
    total_farms: int = 0
    total_land_ha: float = 0.0
    total_crop_logs: int = 0
    created_at: datetime

    model_config = {"from_attributes": True}


class FarmerProfileDetailOut(FarmerSummaryOut):
    total_estimated_production_qtl: float = 0.0
    total_estimated_revenue_inr: float = 0.0
    total_estimated_cost_inr: float = 0.0
    estimated_profit_inr: float = 0.0
    farms: List[dict] = []
    current_crops: List[dict] = []
    previous_crops: List[dict] = []
    ai_advisories: List[dict] = []


class PaginatedFarmersResponse(BaseModel):
    items: List[FarmerSummaryOut]
    total: int
    page: int
    limit: int
