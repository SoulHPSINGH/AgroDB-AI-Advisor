import json
from typing import Any, Dict, List, Optional, Tuple
from pymongo.database import Database

from app.core.database import next_seq, utc_now
from app.schemas.recommendation import (
    RecommendationRequest,
    RecommendationRunResponse,
    RecommendedCropItem,
    SaveRecommendationRequest,
)
from app.services.calculator_service import to_hectares


def _score_crop(crop: Dict[str, Any], req: RecommendationRequest) -> Tuple[float, str, str]:
    score = 0.0
    soil_notes = []
    weather_notes = []

    suitable_list = [s.strip().lower() for s in crop["suitable_soils"].split(",")]
    req_soil = req.soil_type.strip().lower()
    if any(req_soil in s or s in req_soil for s in suitable_list):
        score += 35.0
        soil_notes.append(f"Strong match for {req.soil_type} soil")
    else:
        score += 10.0
        soil_notes.append(f"Moderate adaptability for {req.soil_type} (best in {crop['suitable_soils']})")

    if crop["season"].strip().lower() == req.season.strip().lower():
        score += 30.0
        weather_notes.append(f"Primary {req.season} season crop")
    else:
        score += 6.0
        weather_notes.append(f"Off-season notice: typically grown in {crop['season']}")

    if crop["ph_min"] <= req.soil_ph <= crop["ph_max"]:
        score += 15.0
        soil_notes.append(f"Optimal pH range ({crop['ph_min']}-{crop['ph_max']})")
    else:
        delta = min(abs(req.soil_ph - crop["ph_min"]), abs(req.soil_ph - crop["ph_max"]))
        score += max(2.0, 15.0 - delta * 6.0)
        soil_notes.append(f"Soil pH {req.soil_ph} is outside ideal {crop['ph_min']}-{crop['ph_max']}")

    water_req = crop["water_requirement"]
    if req.irrigation_available:
        if req.water_availability == "High":
            score += 12.0
        elif req.water_availability == "Medium":
            score += 12.0 if water_req <= 750 else 6.0
        else:
            score += 12.0 if water_req <= 450 else 3.0
    else:
        score += 10.0 if water_req <= 450 else 1.0
        if water_req > 500:
            weather_notes.append("High irrigation demand without assured irrigation")

    if req.temperature is not None:
        if crop["temp_min"] <= req.temperature <= crop["temp_max"]:
            score += 4.0
            weather_notes.append(f"Temperature {req.temperature}°C within {crop['temp_min']}-{crop['temp_max']}°C")
        else:
            weather_notes.append(f"Temp {req.temperature}°C outside ideal {crop['temp_min']}-{crop['temp_max']}°C")
    else:
        score += 2.0

    if req.rainfall is not None:
        if crop["rainfall_min"] <= req.rainfall <= crop["rainfall_max"]:
            score += 4.0
            weather_notes.append(f"Rainfall {req.rainfall}mm fits {crop['rainfall_min']}-{crop['rainfall_max']}mm")
        else:
            weather_notes.append(f"Rainfall {req.rainfall}mm outside ideal {crop['rainfall_min']}-{crop['rainfall_max']}mm")
    else:
        score += 2.0

    final_score = round(min(99.0, max(15.0, score)), 1)
    return final_score, "; ".join(soil_notes), "; ".join(weather_notes)


def evaluate_recommendations(
    db: Database,
    req: RecommendationRequest,
    user_id: Optional[int] = None,
) -> RecommendationRunResponse:
    area_ha = to_hectares(req.land_area, req.area_unit)
    crops = list(db.crops.find({}))

    scored_items: List[RecommendedCropItem] = []
    for crop in crops:
        score, soil_reason, weather_reason = _score_crop(crop, req)
        seed_kg = round(crop["seed_rate"] * area_ha, 2)
        n_kg = round(crop["nitrogen_rate"] * area_ha, 2)
        p_kg = round(crop["phosphorus_rate"] * area_ha, 2)
        k_kg = round(crop["potassium_rate"] * area_ha, 2)
        water_liters = round(crop["water_requirement"] * 10000.0 * area_ha, 2)
        est_yield = round(crop["expected_yield"] * area_ha, 2)
        est_cost = round(crop["base_cultivation_cost_per_ha"] * area_ha, 2)
        est_revenue = round(est_yield * crop["market_price_per_quintal"], 2)
        est_profit = round(est_revenue - est_cost, 2)

        assumptions = {
            "yield_per_ha_qtl": crop["expected_yield"],
            "market_price_inr_per_qtl": crop["market_price_per_quintal"],
            "base_cost_per_ha_inr": crop["base_cultivation_cost_per_ha"],
            "seed_rate_kg_per_ha": crop["seed_rate"],
            "npk_kg_per_ha": [crop["nitrogen_rate"], crop["phosphorus_rate"], crop["potassium_rate"]],
            "water_mm": crop["water_requirement"],
        }

        scored_items.append(
            RecommendedCropItem(
                crop_id=crop["crop_id"],
                crop_name=crop["crop_name"],
                hindi_name=crop["hindi_name"],
                suitable_soils=crop["suitable_soils"],
                season=crop["season"],
                optimal_moisture=crop["optimal_moisture"],
                compatibility_score=score,
                soil_match_reason=soil_reason,
                weather_suitability=weather_reason,
                seed_requirement_kg=seed_kg,
                nitrogen_kg=n_kg,
                phosphorus_kg=p_kg,
                potassium_kg=k_kg,
                water_requirement_mm=crop["water_requirement"],
                water_requirement_liters=water_liters,
                estimated_yield_qtl=est_yield,
                estimated_cost_inr=est_cost,
                expected_revenue_inr=est_revenue,
                estimated_net_profit_inr=est_profit,
                market_price_assumed_inr_per_qtl=crop["market_price_per_quintal"],
                assumptions=assumptions,
                estimate_disclaimer=(
                    "Estimated values based on sample crop reference rates and planning assumptions; "
                    "actual yield, input cost, and mandi prices vary by field conditions."
                ),
            )
        )

    scored_items.sort(key=lambda item: item.compatibility_score, reverse=True)
    top_items = scored_items[:6]

    saved_id = None
    if req.save_top_recommendation and top_items:
        top = top_items[0]
        rec_id = next_seq(db, "crop_recommendations")
        db.crop_recommendations.insert_one({
            "recommendation_id": rec_id,
            "user_id": user_id,
            "farmer_id": req.farmer_id,
            "farm_id": req.farm_id,
            "recommended_crop_id": top.crop_id,
            "land_area_ha": area_ha,
            "soil_type": req.soil_type,
            "soil_ph": req.soil_ph,
            "season": req.season,
            "irrigation_available": req.irrigation_available,
            "water_availability": req.water_availability,
            "location": req.location,
            "temperature_c": req.temperature,
            "rainfall_mm": req.rainfall,
            "compatibility_score": top.compatibility_score,
            "estimated_yield": top.estimated_yield_qtl,
            "estimated_cost": top.estimated_cost_inr,
            "estimated_revenue": top.expected_revenue_inr,
            "estimated_profit": top.estimated_net_profit_inr,
            "assumptions_json": json.dumps(top.assumptions),
            "created_at": utc_now(),
        })
        saved_id = rec_id

    return RecommendationRunResponse(
        land_area_ha=area_ha,
        input_summary={
            "soil_type": req.soil_type,
            "soil_ph": req.soil_ph,
            "season": req.season,
            "irrigation_available": req.irrigation_available,
            "water_availability": req.water_availability,
            "location": req.location,
            "temperature": req.temperature,
            "rainfall": req.rainfall,
        },
        recommendations=top_items,
        saved_recommendation_id=saved_id,
    )


def save_specific_recommendation(
    db: Database,
    payload: SaveRecommendationRequest,
    user_id: Optional[int] = None,
) -> Dict[str, Any]:
    crop = db.crops.find_one({"crop_id": payload.crop_id})
    if not crop:
        raise ValueError("Crop not found")

    fake_req = RecommendationRequest(
        farmer_id=payload.farmer_id,
        farm_id=payload.farm_id,
        land_area=payload.land_area_ha,
        area_unit="Hectare",
        soil_type=payload.soil_type,
        soil_ph=payload.soil_ph,
        season=payload.season,
        irrigation_available=payload.irrigation_available,
        water_availability=payload.water_availability if payload.water_availability in ("Low", "Medium", "High") else "Medium",
        location=payload.location,
        temperature=payload.temperature_c,
        rainfall=payload.rainfall_mm,
    )
    score, _, _ = _score_crop(crop, fake_req)
    est_yield = round(crop["expected_yield"] * payload.land_area_ha, 2)
    est_cost = round(crop["base_cultivation_cost_per_ha"] * payload.land_area_ha, 2)
    est_revenue = round(est_yield * crop["market_price_per_quintal"], 2)
    est_profit = round(est_revenue - est_cost, 2)

    rec_id = next_seq(db, "crop_recommendations")
    doc = {
        "recommendation_id": rec_id,
        "user_id": user_id,
        "farmer_id": payload.farmer_id,
        "farm_id": payload.farm_id,
        "recommended_crop_id": crop["crop_id"],
        "land_area_ha": payload.land_area_ha,
        "soil_type": payload.soil_type,
        "soil_ph": payload.soil_ph,
        "season": payload.season,
        "irrigation_available": payload.irrigation_available,
        "water_availability": payload.water_availability,
        "location": payload.location,
        "temperature_c": payload.temperature_c,
        "rainfall_mm": payload.rainfall_mm,
        "compatibility_score": score,
        "estimated_yield": est_yield,
        "estimated_cost": est_cost,
        "estimated_revenue": est_revenue,
        "estimated_profit": est_profit,
        "assumptions_json": json.dumps({
            "yield_per_ha_qtl": crop["expected_yield"],
            "market_price_inr_per_qtl": crop["market_price_per_quintal"],
            "base_cost_per_ha_inr": crop["base_cultivation_cost_per_ha"],
            "note": "Sample reference assumption; not guaranteed.",
        }),
        "created_at": utc_now(),
    }
    db.crop_recommendations.insert_one(doc)
    return doc
