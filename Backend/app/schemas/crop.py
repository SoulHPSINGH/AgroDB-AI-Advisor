from typing import List, Optional
from pydantic import BaseModel, Field


class CropBase(BaseModel):
    crop_name: str = Field(..., min_length=2, max_length=100)
    hindi_name: str = Field(..., min_length=1, max_length=100)
    suitable_soils: str = Field(..., min_length=2, max_length=255)
    season: str = Field(..., min_length=2, max_length=40)
    optimal_moisture: str = Field(..., min_length=2, max_length=50)
    ph_min: float = Field(default=5.5, ge=3.0, le=10.0)
    ph_max: float = Field(default=7.8, ge=3.0, le=10.0)
    temp_min: float = Field(default=12.0)
    temp_max: float = Field(default=36.0)
    rainfall_min: float = Field(default=350.0, ge=0)
    rainfall_max: float = Field(default=1400.0, ge=0)
    seed_rate: float = Field(..., gt=0, description="kg/ha")
    seed_price_per_kg: float = Field(default=65.0, ge=0)
    nitrogen_rate: float = Field(..., ge=0, description="kg/ha")
    phosphorus_rate: float = Field(..., ge=0, description="kg/ha")
    potassium_rate: float = Field(..., ge=0, description="kg/ha")
    water_requirement: float = Field(..., gt=0, description="mm/season")
    expected_yield: float = Field(..., gt=0, description="quintals/ha")
    market_price_per_quintal: float = Field(default=2275.0, ge=0)
    base_cultivation_cost_per_ha: float = Field(default=32000.0, ge=0)
    duration_days: int = Field(default=120, gt=0)


class CropCreate(CropBase):
    pass


class CropUpdate(BaseModel):
    crop_name: Optional[str] = None
    hindi_name: Optional[str] = None
    suitable_soils: Optional[str] = None
    season: Optional[str] = None
    optimal_moisture: Optional[str] = None
    ph_min: Optional[float] = None
    ph_max: Optional[float] = None
    temp_min: Optional[float] = None
    temp_max: Optional[float] = None
    rainfall_min: Optional[float] = None
    rainfall_max: Optional[float] = None
    seed_rate: Optional[float] = Field(default=None, gt=0)
    seed_price_per_kg: Optional[float] = Field(default=None, ge=0)
    nitrogen_rate: Optional[float] = Field(default=None, ge=0)
    phosphorus_rate: Optional[float] = Field(default=None, ge=0)
    potassium_rate: Optional[float] = Field(default=None, ge=0)
    water_requirement: Optional[float] = Field(default=None, gt=0)
    expected_yield: Optional[float] = Field(default=None, gt=0)
    market_price_per_quintal: Optional[float] = Field(default=None, ge=0)
    base_cultivation_cost_per_ha: Optional[float] = Field(default=None, ge=0)
    duration_days: Optional[int] = Field(default=None, gt=0)


class CropOut(CropBase):
    crop_id: int
    data_disclaimer: str = (
        "Sample reference dataset values for agricultural planning; verify local soil-test and KVK guidelines."
    )

    model_config = {"from_attributes": True}


class PaginatedCropsResponse(BaseModel):
    items: List[CropOut]
    total: int
    page: int
    limit: int
