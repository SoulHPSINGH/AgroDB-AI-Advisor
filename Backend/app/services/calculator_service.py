import re
from typing import Any, Dict, Optional
from pymongo.database import Database

from app.schemas.calculator import (
    NPKCalculatorRequest,
    NPKCalculatorResponse,
    ProfitCalculatorRequest,
    ProfitCalculatorResponse,
    SeedCalculatorRequest,
    SeedCalculatorResponse,
    WaterCalculatorRequest,
    WaterCalculatorResponse,
)

ACRE_TO_HECTARE = 0.404686

IRRIGATION_EFFICIENCY = {
    "Drip": 0.90,
    "Sprinkler": 0.75,
    "Furrow": 0.60,
    "Flood": 0.50,
    "Rainfed": 0.85,
}


def to_hectares(area: float, unit: str) -> float:
    if unit == "Acre":
        return round(area * ACRE_TO_HECTARE, 4)
    return round(area, 4)


def _resolve_crop(db: Database, crop_id: Optional[int], crop_name: Optional[str]) -> Optional[Dict[str, Any]]:
    if crop_id is not None:
        return db.crops.find_one({"crop_id": crop_id})
    if crop_name:
        pattern = re.compile(re.escape(crop_name.strip()), re.IGNORECASE)
        return db.crops.find_one({"crop_name": pattern})
    return None


def calculate_npk(db: Database, payload: NPKCalculatorRequest) -> NPKCalculatorResponse:
    crop = _resolve_crop(db, payload.crop_id, payload.crop_name)
    area_ha = to_hectares(payload.land_area, payload.area_unit)

    n_rate = payload.nitrogen_per_ha if payload.nitrogen_per_ha is not None else (crop["nitrogen_rate"] if crop else 120.0)
    p_rate = payload.phosphorus_per_ha if payload.phosphorus_per_ha is not None else (crop["phosphorus_rate"] if crop else 60.0)
    k_rate = payload.potassium_per_ha if payload.potassium_per_ha is not None else (crop["potassium_rate"] if crop else 40.0)
    resolved_name = crop["crop_name"] if crop else (payload.crop_name or "Custom Crop")

    total_n = round(n_rate * area_ha, 2)
    total_p = round(p_rate * area_ha, 2)
    total_k = round(k_rate * area_ha, 2)

    dap_kg = round(total_p / (payload.dap_p_pct / 100.0), 2) if total_p > 0 else 0.0
    n_from_dap = round(dap_kg * (payload.dap_n_pct / 100.0), 2)

    remaining_n = round(max(0.0, total_n - n_from_dap), 2)
    urea_kg = round(remaining_n / (payload.urea_n_pct / 100.0), 2) if remaining_n > 0 else 0.0
    mop_kg = round(total_k / (payload.mop_k_pct / 100.0), 2) if total_k > 0 else 0.0

    urea_bags = round(urea_kg / 50.0, 2)
    dap_bags = round(dap_kg / 50.0, 2)
    mop_bags = round(mop_kg / 50.0, 2)

    est_cost = round((urea_bags * 266.5) + (dap_bags * 1350.0) + (mop_bags * 1700.0), 2)

    return NPKCalculatorResponse(
        crop_name=resolved_name,
        land_area_ha=area_ha,
        total_nitrogen_kg=total_n,
        total_phosphorus_kg=total_p,
        total_potassium_kg=total_k,
        dap_required_kg=dap_kg,
        nitrogen_supplied_by_dap_kg=n_from_dap,
        remaining_nitrogen_kg=remaining_n,
        urea_required_kg=urea_kg,
        mop_required_kg=mop_kg,
        urea_bags_50kg=urea_bags,
        dap_bags_50kg=dap_bags,
        mop_bags_50kg=mop_bags,
        estimated_fertilizer_cost_inr=est_cost,
        calculation_notes=(
            f"DAP ({payload.dap_p_pct}% P2O5, {payload.dap_n_pct}% N) supplies {n_from_dap} kg N; "
            f"subtracted from {total_n} kg total N before computing Urea ({payload.urea_n_pct}% N) to avoid double-counting. "
            "Verify against local soil health card before field application."
        ),
    )


def calculate_seed(db: Database, payload: SeedCalculatorRequest) -> SeedCalculatorResponse:
    crop = _resolve_crop(db, payload.crop_id, payload.crop_name)
    area_ha = to_hectares(payload.land_area, payload.area_unit)

    seed_rate = payload.seed_rate_kg_per_ha if payload.seed_rate_kg_per_ha is not None else (crop["seed_rate"] if crop else 100.0)
    seed_price = payload.seed_price_per_kg if payload.seed_price_per_kg is not None else (crop["seed_price_per_kg"] if crop else 50.0)
    resolved_name = crop["crop_name"] if crop else (payload.crop_name or "Custom Crop")

    total_seed = round(seed_rate * area_ha, 2)
    buffer_seed = round(total_seed * 1.05, 2)
    est_cost = round(total_seed * seed_price, 2)

    return SeedCalculatorResponse(
        crop_name=resolved_name,
        land_area_ha=area_ha,
        seed_rate_kg_per_ha=round(seed_rate, 2),
        total_seed_kg=total_seed,
        seed_price_per_kg=round(seed_price, 2),
        estimated_seed_cost_inr=est_cost,
        recommended_buffer_kg=buffer_seed,
        notes="Includes 5% germination/gap-filling buffer recommendation. Prices are sample planning estimates.",
    )


def calculate_water(db: Database, payload: WaterCalculatorRequest) -> WaterCalculatorResponse:
    crop = _resolve_crop(db, payload.crop_id, payload.crop_name)
    area_ha = to_hectares(payload.cultivated_area, payload.area_unit)

    water_mm = payload.crop_water_requirement_mm if payload.crop_water_requirement_mm is not None else (crop["water_requirement"] if crop else 450.0)
    days = payload.duration_days if payload.duration_days is not None else (crop["duration_days"] if crop else 120)
    resolved_name = crop["crop_name"] if crop else (payload.crop_name or "Custom Crop")

    efficiency = IRRIGATION_EFFICIENCY.get(payload.irrigation_method, 0.65)
    net_liters = round(water_mm * 10000.0 * area_ha, 2)
    gross_liters = round(net_liters / efficiency, 2)
    daily_liters = round(gross_liters / max(1, days), 2)

    return WaterCalculatorResponse(
        crop_name=resolved_name,
        cultivated_area_ha=area_ha,
        irrigation_method=payload.irrigation_method,
        efficiency_percent=round(efficiency * 100.0, 1),
        crop_water_mm=round(water_mm, 2),
        net_water_liters=net_liters,
        gross_water_liters=gross_liters,
        daily_water_liters=daily_liters,
        net_water_cubic_meters=round(net_liters / 1000.0, 2),
        gross_water_cubic_meters=round(gross_liters / 1000.0, 2),
        notes=f"Calculated over {days} crop days assuming {int(efficiency * 100)}% {payload.irrigation_method} efficiency (1 mm/ha = 10,000 L).",
    )


def calculate_profit(db: Database, payload: ProfitCalculatorRequest) -> ProfitCalculatorResponse:
    crop = _resolve_crop(db, payload.crop_id, payload.crop_name)
    area_ha = to_hectares(payload.land_area, payload.area_unit)
    resolved_name = crop["crop_name"] if crop else (payload.crop_name or "Custom Crop")

    total_yield = round(payload.expected_yield_qtl_per_ha * area_ha, 2)
    gross_revenue = round(total_yield * payload.market_price_per_qtl, 2)

    breakdown = {
        "seed_cost": round(payload.seed_cost, 2),
        "fertilizer_cost": round(payload.fertilizer_cost, 2),
        "labour_cost": round(payload.labour_cost, 2),
        "irrigation_cost": round(payload.irrigation_cost, 2),
        "transportation_cost": round(payload.transportation_cost, 2),
        "other_expenses": round(payload.other_expenses, 2),
    }
    total_expenses = round(sum(breakdown.values()), 2)
    net_profit = round(gross_revenue - total_expenses, 2)
    profit_per_ha = round(net_profit / area_ha, 2) if area_ha > 0 else 0.0
    roi_pct = round((net_profit / total_expenses) * 100.0, 2) if total_expenses > 0 else 0.0
    break_even_yield = round(total_expenses / payload.market_price_per_qtl, 2) if payload.market_price_per_qtl > 0 else 0.0

    return ProfitCalculatorResponse(
        crop_name=resolved_name,
        land_area_ha=area_ha,
        total_expected_yield_qtl=total_yield,
        gross_revenue_inr=gross_revenue,
        total_expenses_inr=total_expenses,
        net_profit_inr=net_profit,
        profit_per_hectare_inr=profit_per_ha,
        roi_percentage=roi_pct,
        break_even_yield_qtl=break_even_yield,
        expense_breakdown=breakdown,
        disclaimer="Financial outputs are planning estimates based on user-supplied yield and market price assumptions, not guaranteed returns.",
    )
