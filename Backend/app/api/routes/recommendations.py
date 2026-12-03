import json
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pymongo.database import Database

from app.api.deps import get_current_user
from app.core.database import get_db
from app.schemas.recommendation import (
    RecommendationRequest,
    RecommendationRunResponse,
    SaveRecommendationRequest,
    SavedRecommendationOut,
)
from app.services.recommendation_service import (
    evaluate_recommendations,
    save_specific_recommendation,
)

router = APIRouter(prefix="/api/recommendations", tags=["Recommendations"])


def _to_saved_out(rec: Dict[str, Any], db: Database) -> SavedRecommendationOut:
    crop = db.crops.find_one({"crop_id": rec["recommended_crop_id"]})
    farmer = db.farmers.find_one({"farmer_id": rec["farmer_id"]}) if rec.get("farmer_id") else None
    farm = db.farms.find_one({"farm_id": rec["farm_id"]}) if rec.get("farm_id") else None
    return SavedRecommendationOut(
        recommendation_id=rec["recommendation_id"],
        farmer_id=rec.get("farmer_id"),
        farmer_name=farmer["farmer_name"] if farmer else None,
        farm_id=rec.get("farm_id"),
        farm_name=farm["farm_name"] if farm else None,
        crop_id=rec["recommended_crop_id"],
        crop_name=crop["crop_name"] if crop else "Unknown",
        hindi_name=crop["hindi_name"] if crop else "",
        land_area_ha=rec["land_area_ha"],
        soil_type=rec["soil_type"],
        soil_ph=rec["soil_ph"],
        season=rec["season"],
        irrigation_available=rec["irrigation_available"],
        water_availability=rec["water_availability"],
        location=rec["location"],
        temperature_c=rec.get("temperature_c"),
        rainfall_mm=rec.get("rainfall_mm"),
        compatibility_score=rec["compatibility_score"],
        estimated_yield=rec["estimated_yield"],
        estimated_cost=rec["estimated_cost"],
        estimated_revenue=rec["estimated_revenue"],
        estimated_profit=rec["estimated_profit"],
        assumptions=json.loads(rec["assumptions_json"]),
        created_at=rec["created_at"],
    )


@router.post("", response_model=RecommendationRunResponse)
def recommend_crops(
    payload: RecommendationRequest,
    db: Database = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    return evaluate_recommendations(db, payload, user_id=current_user["user_id"])


@router.post("/save", response_model=SavedRecommendationOut, status_code=status.HTTP_201_CREATED)
def save_recommendation(
    payload: SaveRecommendationRequest,
    db: Database = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    try:
        rec = save_specific_recommendation(db, payload, user_id=current_user["user_id"])
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    return _to_saved_out(rec, db)


@router.get("", response_model=List[SavedRecommendationOut])
def list_saved_recommendations(
    farmer_id: Optional[int] = Query(default=None),
    limit: int = Query(default=25, ge=1, le=100),
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    q: Dict[str, Any] = {"farmer_id": farmer_id} if farmer_id is not None else {}
    recs = list(db.crop_recommendations.find(q).sort("recommendation_id", -1).limit(limit))
    return [_to_saved_out(r, db) for r in recs]


@router.get("/{recommendation_id}", response_model=SavedRecommendationOut)
def get_saved_recommendation(
    recommendation_id: int,
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    rec = db.crop_recommendations.find_one({"recommendation_id": recommendation_id})
    if not rec:
        raise HTTPException(status_code=404, detail="Recommendation not found.")
    return _to_saved_out(rec, db)
