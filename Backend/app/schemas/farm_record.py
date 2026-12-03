from datetime import date, datetime
from typing import List, Optional
from pydantic import BaseModel, Field


class FarmRecordBase(BaseModel):
    farm_id: int
    crop_id: int
    season: str = Field(..., min_length=2, max_length=40)
    cultivated_area: float = Field(..., gt=0)
    sowing_date: date
    harvest_date: Optional[date] = None
    estimated_yield: Optional[float] = Field(default=None, ge=0)
    total_cost: Optional[float] = Field(default=None, ge=0)
    estimated_revenue: Optional[float] = Field(default=None, ge=0)
    status: str = Field(default="Active", max_length=30)
    notes: Optional[str] = None


class FarmRecordCreate(FarmRecordBase):
    pass


class FarmRecordUpdate(BaseModel):
    farm_id: Optional[int] = None
    crop_id: Optional[int] = None
    season: Optional[str] = None
    cultivated_area: Optional[float] = Field(default=None, gt=0)
    sowing_date: Optional[date] = None
    harvest_date: Optional[date] = None
    estimated_yield: Optional[float] = Field(default=None, ge=0)
    total_cost: Optional[float] = Field(default=None, ge=0)
    estimated_revenue: Optional[float] = Field(default=None, ge=0)
    status: Optional[str] = None
    notes: Optional[str] = None


class FarmRecordOut(BaseModel):
    record_id: int
    farm_id: int
    farm_name: Optional[str] = None
    farmer_id: Optional[int] = None
    farmer_name: Optional[str] = None
    soil_type: Optional[str] = None
    crop_id: int
    crop_name: Optional[str] = None
    hindi_name: Optional[str] = None
    season: str
    cultivated_area: float
    sowing_date: date
    harvest_date: Optional[date] = None
    estimated_yield: float
    total_cost: float
    estimated_revenue: float
    estimated_profit: float = 0.0
    status: str
    notes: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class PaginatedFarmRecordsResponse(BaseModel):
    items: List[FarmRecordOut]
    total: int
    page: int
    limit: int
