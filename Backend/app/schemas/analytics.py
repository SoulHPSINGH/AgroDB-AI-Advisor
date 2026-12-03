from typing import List, Optional
from pydantic import BaseModel


class DashboardSummaryResponse(BaseModel):
    total_farmers: int
    total_farms: int
    total_crops: int
    total_farm_records: int
    total_cultivated_area_ha: float
    total_production_qtl: float
    total_expenses_inr: float
    estimated_revenue_inr: float
    estimated_profit_inr: float
    database_status: str
    ai_provider_configured: bool
    ai_provider_name: str = "Groq AI"
    recent_farmers: List[dict]
    recent_records: List[dict]
    top_recommended_crops: List[dict]
    recent_advisories: List[dict]


class NutrientAnalyticsResponse(BaseModel):
    crop_id: int
    crop_name: str
    hindi_name: str
    area_ha: float
    nitrogen_kg: float
    phosphorus_kg: float
    potassium_kg: float
    urea_kg: float
    dap_kg: float
    mop_kg: float
    seed_kg: float
    water_mm: float
    water_liters: float
    expected_yield_qtl: float
    estimated_cost_inr: float
    estimated_revenue_inr: float
    estimated_profit_inr: float
    disclaimer: str


class ProfitAnalyticsResponse(BaseModel):
    by_crop: List[dict]
    by_season: List[dict]
    by_farmer: List[dict]
    totals: dict


class CropDistributionResponse(BaseModel):
    crop_distribution: List[dict]
    soil_distribution: List[dict]
    seasonal_production: List[dict]
