from collections import defaultdict
from typing import Any, Dict
from fastapi import APIRouter, Depends, HTTPException, Query
from pymongo.database import Database

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.core.database import get_db, get_db_mode
from app.schemas.analytics import (
    CropDistributionResponse,
    DashboardSummaryResponse,
    NutrientAnalyticsResponse,
    ProfitAnalyticsResponse,
)

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


@router.get("/dashboard", response_model=DashboardSummaryResponse)
def get_dashboard_summary(
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    settings = get_settings()
    total_farmers = db.farmers.count_documents({})
    total_farms = db.farms.count_documents({})
    total_crops = db.crops.count_documents({})
    records = list(db.farm_records.find({}))
    total_farm_records = len(records)

    total_area = round(sum(r["cultivated_area"] for r in records), 2)
    total_prod = round(sum(r["estimated_yield"] for r in records), 2)
    total_cost = round(sum(r["total_cost"] for r in records), 2)
    total_rev = round(sum(r["estimated_revenue"] for r in records), 2)

    farms_map = {f["farm_id"]: f for f in db.farms.find({})}
    farmers_map = {f["farmer_id"]: f for f in db.farmers.find({})}
    crops_map = {c["crop_id"]: c for c in db.crops.find({})}

    recent_farmers_q = list(db.farmers.find({}).sort("farmer_id", -1).limit(5))
    recent_farmers = [
        {
            "farmer_id": f["farmer_id"],
            "farmer_name": f["farmer_name"],
            "location": f"{f['village']}, {f['district']}, {f['state']}",
            "primary_soil_type": f.get("primary_soil_type"),
            "kisan_tag": f.get("kisan_tag"),
            "total_farms": sum(1 for fm in farms_map.values() if fm["farmer_id"] == f["farmer_id"]),
        }
        for f in recent_farmers_q
    ]

    recent_records_q = list(db.farm_records.find({}).sort("record_id", -1).limit(5))
    recent_records = []
    for r in recent_records_q:
        farm = farms_map.get(r["farm_id"], {})
        farmer = farmers_map.get(farm.get("farmer_id", -1), {})
        crop = crops_map.get(r["crop_id"], {})
        recent_records.append({
            "record_id": r["record_id"],
            "farmer_name": farmer.get("farmer_name", "N/A"),
            "farm_name": farm.get("farm_name", "N/A"),
            "crop_name": crop.get("crop_name", "N/A"),
            "hindi_name": crop.get("hindi_name", ""),
            "season": r["season"],
            "cultivated_area": r["cultivated_area"],
            "status": r["status"],
            "sowing_date": str(r["sowing_date"]),
        })

    top_crops_q = list(db.crops.find({}).sort("crop_id", 1).limit(4))
    top_recommended_crops = [
        {
            "crop_id": c["crop_id"],
            "crop_name": c["crop_name"],
            "hindi_name": c["hindi_name"],
            "season": c["season"],
            "expected_yield": c["expected_yield"],
            "suitable_soils": c["suitable_soils"],
        }
        for c in top_crops_q
    ]

    recent_adv_q = list(db.ai_advisories.find({}).sort("advisory_id", -1).limit(3))
    recent_advisories = [
        {
            "advisory_id": a["advisory_id"],
            "query_text": a["query_text"],
            "problem_identification": a["problem_identification"],
            "language": a["language"],
            "provider_mode": a["provider_mode"],
            "created_at": a["created_at"].isoformat(),
        }
        for a in recent_adv_q
    ]

    db_mode = get_db_mode()
    db_label = (
        "MongoDB Ready"
        if db_mode == "mongodb"
        else f"MongoDB ({db_mode})"
    )

    return DashboardSummaryResponse(
        total_farmers=total_farmers,
        total_farms=total_farms,
        total_crops=total_crops,
        total_farm_records=total_farm_records,
        total_cultivated_area_ha=total_area,
        total_production_qtl=total_prod,
        total_expenses_inr=total_cost,
        estimated_revenue_inr=total_rev,
        estimated_profit_inr=round(total_rev - total_cost, 2),
        database_status=db_label,
        ai_provider_configured=bool(settings.GROQ_API_KEY.strip()),
        ai_provider_name="Groq AI",
        recent_farmers=recent_farmers,
        recent_records=recent_records,
        top_recommended_crops=top_recommended_crops,
        recent_advisories=recent_advisories,
    )


@router.get("/nutrients", response_model=NutrientAnalyticsResponse)
def get_nutrient_analytics(
    crop_id: int = Query(default=1),
    area_ha: float = Query(default=2.0, gt=0),
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    crop = db.crops.find_one({"crop_id": crop_id}) or db.crops.find_one({})
    if not crop:
        raise HTTPException(status_code=404, detail="No crops available in database.")

    n_kg = round(crop["nitrogen_rate"] * area_ha, 2)
    p_kg = round(crop["phosphorus_rate"] * area_ha, 2)
    k_kg = round(crop["potassium_rate"] * area_ha, 2)

    dap_kg = round(p_kg / 0.46, 2) if p_kg > 0 else 0.0
    n_from_dap = round(dap_kg * 0.18, 2)
    rem_n = round(max(0.0, n_kg - n_from_dap), 2)
    urea_kg = round(rem_n / 0.46, 2) if rem_n > 0 else 0.0
    mop_kg = round(k_kg / 0.60, 2) if k_kg > 0 else 0.0

    seed_kg = round(crop["seed_rate"] * area_ha, 2)
    water_liters = round(crop["water_requirement"] * 10000.0 * area_ha, 2)
    exp_yield = round(crop["expected_yield"] * area_ha, 2)
    est_cost = round(crop["base_cultivation_cost_per_ha"] * area_ha, 2)
    est_rev = round(exp_yield * crop["market_price_per_quintal"], 2)

    return NutrientAnalyticsResponse(
        crop_id=crop["crop_id"],
        crop_name=crop["crop_name"],
        hindi_name=crop["hindi_name"],
        area_ha=round(area_ha, 2),
        nitrogen_kg=n_kg,
        phosphorus_kg=p_kg,
        potassium_kg=k_kg,
        urea_kg=urea_kg,
        dap_kg=dap_kg,
        mop_kg=mop_kg,
        seed_kg=seed_kg,
        water_mm=crop["water_requirement"],
        water_liters=water_liters,
        expected_yield_qtl=exp_yield,
        estimated_cost_inr=est_cost,
        estimated_revenue_inr=est_rev,
        estimated_profit_inr=round(est_rev - est_cost, 2),
        disclaimer="Demonstration analytics based on sample dataset values, not universal prescriptions.",
    )


@router.get("/profit", response_model=ProfitAnalyticsResponse)
def get_profit_analytics(
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    records = list(db.farm_records.find({}))
    farms_map = {f["farm_id"]: f for f in db.farms.find({})}
    farmers_map = {f["farmer_id"]: f for f in db.farmers.find({})}
    crops_map = {c["crop_id"]: c for c in db.crops.find({})}

    crop_map = defaultdict(lambda: {"area": 0.0, "cost": 0.0, "revenue": 0.0, "yield_qtl": 0.0})
    season_map = defaultdict(lambda: {"area": 0.0, "cost": 0.0, "revenue": 0.0, "yield_qtl": 0.0})
    farmer_map = defaultdict(lambda: {"area": 0.0, "cost": 0.0, "revenue": 0.0, "yield_qtl": 0.0})

    for r in records:
        crop_name = crops_map.get(r["crop_id"], {}).get("crop_name", f"Crop #{r['crop_id']}")
        farm = farms_map.get(r["farm_id"], {})
        farmer_name = farmers_map.get(farm.get("farmer_id", -1), {}).get("farmer_name", "Unknown")

        for bucket, key in ((crop_map, crop_name), (season_map, r["season"]), (farmer_map, farmer_name)):
            bucket[key]["area"] += r["cultivated_area"]
            bucket[key]["cost"] += r["total_cost"]
            bucket[key]["revenue"] += r["estimated_revenue"]
            bucket[key]["yield_qtl"] += r["estimated_yield"]

    def _serialize(m):
        return [
            {
                "label": k,
                "area_ha": round(v["area"], 2),
                "cost_inr": round(v["cost"], 2),
                "revenue_inr": round(v["revenue"], 2),
                "profit_inr": round(v["revenue"] - v["cost"], 2),
                "yield_qtl": round(v["yield_qtl"], 2),
            }
            for k, v in m.items()
        ]

    total_cost = round(sum(r["total_cost"] for r in records), 2)
    total_rev = round(sum(r["estimated_revenue"] for r in records), 2)

    return ProfitAnalyticsResponse(
        by_crop=_serialize(crop_map),
        by_season=_serialize(season_map),
        by_farmer=_serialize(farmer_map),
        totals={
            "total_cost_inr": total_cost,
            "total_revenue_inr": total_rev,
            "total_profit_inr": round(total_rev - total_cost, 2),
        },
    )


@router.get("/crop-distribution", response_model=CropDistributionResponse)
def get_crop_distribution(
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    records = list(db.farm_records.find({}))
    farms = list(db.farms.find({}))
    crops_map = {c["crop_id"]: c for c in db.crops.find({})}

    crop_dist = defaultdict(float)
    season_prod = defaultdict(float)
    for r in records:
        c_name = crops_map.get(r["crop_id"], {}).get("crop_name", f"Crop #{r['crop_id']}")
        crop_dist[c_name] += r["cultivated_area"]
        season_prod[r["season"]] += r["estimated_yield"]

    soil_dist = defaultdict(float)
    for f in farms:
        soil_dist[f["soil_type"]] += f["land_area"]

    return CropDistributionResponse(
        crop_distribution=[{"name": k, "area_ha": round(v, 2)} for k, v in crop_dist.items()],
        soil_distribution=[{"name": k, "area_ha": round(v, 2)} for k, v in soil_dist.items()],
        seasonal_production=[{"season": k, "yield_qtl": round(v, 2)} for k, v in season_prod.items()],
    )
