from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class RecommendationRequest(BaseModel):
    farmer_id: Optional[int] = None
    farm_id: Optional[int] = None
    land_area: float = Field(..., gt=0)
    area_unit: Literal["Hectare", "Acre"] = "Hectare"
    soil_type: str = Field(..., min_length=2, max_length=50)
    soil_ph: float = Field(default=6.8, ge=3.5, le=9.5)
    season: str = Field(..., min_length=2, max_length=40)
    irrigation_available: bool = True
    water_availability: Literal["Low", "Medium", "High"] = "Medium"
    location: str = Field(default="India", min_length=2, max_length=150)
    temperature: Optional[float] = Field(default=None, ge=-5, le=55)
    rainfall: Optional[float] = Field(default=None, ge=0, le=5000)
    save_top_recommendation: bool = False


class RecommendedCropItem(BaseModel):
    crop_id: int
    crop_name: str
    hindi_name: str
    suitable_soils: str
    season: str
    optimal_moisture: str
    compatibility_score: float
    soil_match_reason: str
    weather_suitability: str
    seed_requirement_kg: float
    nitrogen_kg: float
    phosphorus_kg: float
    potassium_kg: float
    water_requirement_mm: float
    water_requirement_liters: float
    estimated_yield_qtl: float
    estimated_cost_inr: float
    expected_revenue_inr: float
    estimated_net_profit_inr: float
    market_price_assumed_inr_per_qtl: float
    assumptions: Dict[str, Any]
    estimate_disclaimer: str


class RecommendationRunResponse(BaseModel):
    land_area_ha: float
    input_summary: Dict[str, Any]
    recommendations: List[RecommendedCropItem]
    saved_recommendation_id: Optional[int] = None


class SaveRecommendationRequest(BaseModel):
    farmer_id: Optional[int] = None
    farm_id: Optional[int] = None
    crop_id: int
    land_area_ha: float = Field(..., gt=0)
    soil_type: str
    soil_ph: float = 6.8
    season: str
    irrigation_available: bool = True
    water_availability: str = "Medium"
    location: str = "India"
    temperature_c: Optional[float] = None
    rainfall_mm: Optional[float] = None


class SavedRecommendationOut(BaseModel):
    recommendation_id: int
    farmer_id: Optional[int] = None
    farmer_name: Optional[str] = None
    farm_id: Optional[int] = None
    farm_name: Optional[str] = None
    crop_id: int
    crop_name: str
    hindi_name: str
    land_area_ha: float
    soil_type: str
    soil_ph: float
    season: str
    irrigation_available: bool
    water_availability: str
    location: str
    temperature_c: Optional[float] = None
    rainfall_mm: Optional[float] = None
    compatibility_score: float
    estimated_yield: float
    estimated_cost: float
    estimated_revenue: float
    estimated_profit: float
    assumptions: Dict[str, Any]
    created_at: datetime
