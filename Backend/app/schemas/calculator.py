from typing import Literal, Optional
from pydantic import BaseModel, Field


class NPKCalculatorRequest(BaseModel):
    crop_id: Optional[int] = None
    crop_name: Optional[str] = None
    land_area: float = Field(..., gt=0)
    area_unit: Literal["Hectare", "Acre"] = "Hectare"
    nitrogen_per_ha: Optional[float] = Field(default=None, ge=0)
    phosphorus_per_ha: Optional[float] = Field(default=None, ge=0)
    potassium_per_ha: Optional[float] = Field(default=None, ge=0)
    urea_n_pct: float = Field(default=46.0, gt=0, le=100)
    dap_n_pct: float = Field(default=18.0, ge=0, le=100)
    dap_p_pct: float = Field(default=46.0, gt=0, le=100)
    mop_k_pct: float = Field(default=60.0, gt=0, le=100)


class NPKCalculatorResponse(BaseModel):
    crop_name: str
    land_area_ha: float
    total_nitrogen_kg: float
    total_phosphorus_kg: float
    total_potassium_kg: float
    dap_required_kg: float
    nitrogen_supplied_by_dap_kg: float
    remaining_nitrogen_kg: float
    urea_required_kg: float
    mop_required_kg: float
    urea_bags_50kg: float
    dap_bags_50kg: float
    mop_bags_50kg: float
    estimated_fertilizer_cost_inr: float
    calculation_notes: str


class SeedCalculatorRequest(BaseModel):
    crop_id: Optional[int] = None
    crop_name: Optional[str] = None
    land_area: float = Field(..., gt=0)
    area_unit: Literal["Hectare", "Acre"] = "Hectare"
    seed_rate_kg_per_ha: Optional[float] = Field(default=None, gt=0)
    seed_price_per_kg: Optional[float] = Field(default=None, ge=0)


class SeedCalculatorResponse(BaseModel):
    crop_name: str
    land_area_ha: float
    seed_rate_kg_per_ha: float
    total_seed_kg: float
    seed_price_per_kg: float
    estimated_seed_cost_inr: float
    recommended_buffer_kg: float
    notes: str


class WaterCalculatorRequest(BaseModel):
    crop_id: Optional[int] = None
    crop_name: Optional[str] = None
    cultivated_area: float = Field(..., gt=0)
    area_unit: Literal["Hectare", "Acre"] = "Hectare"
    irrigation_method: Literal["Drip", "Sprinkler", "Flood", "Furrow", "Rainfed"] = "Flood"
    crop_water_requirement_mm: Optional[float] = Field(default=None, gt=0)
    duration_days: Optional[int] = Field(default=None, gt=0)


class WaterCalculatorResponse(BaseModel):
    crop_name: str
    cultivated_area_ha: float
    irrigation_method: str
    efficiency_percent: float
    crop_water_mm: float
    net_water_liters: float
    gross_water_liters: float
    daily_water_liters: float
    net_water_cubic_meters: float
    gross_water_cubic_meters: float
    notes: str


class ProfitCalculatorRequest(BaseModel):
    crop_id: Optional[int] = None
    crop_name: Optional[str] = None
    land_area: float = Field(..., gt=0)
    area_unit: Literal["Hectare", "Acre"] = "Hectare"
    expected_yield_qtl_per_ha: float = Field(..., gt=0)
    market_price_per_qtl: float = Field(..., gt=0)
    seed_cost: float = Field(default=0, ge=0)
    fertilizer_cost: float = Field(default=0, ge=0)
    labour_cost: float = Field(default=0, ge=0)
    irrigation_cost: float = Field(default=0, ge=0)
    transportation_cost: float = Field(default=0, ge=0)
    other_expenses: float = Field(default=0, ge=0)


class ProfitCalculatorResponse(BaseModel):
    crop_name: str
    land_area_ha: float
    total_expected_yield_qtl: float
    gross_revenue_inr: float
    total_expenses_inr: float
    net_profit_inr: float
    profit_per_hectare_inr: float
    roi_percentage: float
    break_even_yield_qtl: float
    expense_breakdown: dict
    disclaimer: str
