from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field


class FarmBase(BaseModel):
    farmer_id: int
    farm_name: str = Field(..., min_length=2, max_length=120)
    land_area: float = Field(..., gt=0, description="Land area in Hectares")
    soil_type: str = Field(..., min_length=2, max_length=50)
    irrigation_type: str = Field(..., min_length=2, max_length=50)
    location: str = Field(..., min_length=2, max_length=200)
    notes: Optional[str] = None


class FarmCreate(FarmBase):
    pass


class FarmUpdate(BaseModel):
    farmer_id: Optional[int] = None
    farm_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    land_area: Optional[float] = Field(default=None, gt=0)
    soil_type: Optional[str] = None
    irrigation_type: Optional[str] = None
    location: Optional[str] = None
    notes: Optional[str] = None


class FarmOut(BaseModel):
    farm_id: int
    farmer_id: int
    farmer_name: Optional[str] = None
    farm_name: str
    land_area: float
    soil_type: str
    irrigation_type: str
    location: str
    notes: Optional[str] = None
    current_crop: Optional[str] = None
    total_records: int = 0
    created_at: datetime

    model_config = {"from_attributes": True}


class FarmDetailOut(FarmOut):
    total_cultivated_area_ha: float = 0.0
    total_production_qtl: float = 0.0
    total_expenses_inr: float = 0.0
    total_revenue_inr: float = 0.0
    crop_history: List[dict] = []


class PaginatedFarmsResponse(BaseModel):
    items: List[FarmOut]
    total: int
    page: int
    limit: int
