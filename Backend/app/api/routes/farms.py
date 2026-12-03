import re
from typing import Any, Dict, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pymongo.database import Database

from app.api.deps import get_current_user
from app.core.database import get_db, next_seq, utc_now
from app.schemas.farm import (
    FarmCreate,
    FarmDetailOut,
    FarmOut,
    FarmUpdate,
    PaginatedFarmsResponse,
)

router = APIRouter(prefix="/api/farms", tags=["Farms"])


def _farm_to_out(db: Database, farm: Dict[str, Any]) -> FarmOut:
    farmer = db.farmers.find_one({"farmer_id": farm["farmer_id"]})
    records = list(db.farm_records.find({"farm_id": farm["farm_id"]}))
    active_rec = next((r for r in records if r.get("status") in ("Active", "Planned")), None)
    active_crop = db.crops.find_one({"crop_id": active_rec["crop_id"]}) if active_rec else None
    return FarmOut(
        farm_id=farm["farm_id"],
        farmer_id=farm["farmer_id"],
        farmer_name=farmer["farmer_name"] if farmer else None,
        farm_name=farm["farm_name"],
        land_area=farm["land_area"],
        soil_type=farm["soil_type"],
        irrigation_type=farm["irrigation_type"],
        location=farm["location"],
        notes=farm.get("notes"),
        current_crop=active_crop["crop_name"] if active_crop else None,
        total_records=len(records),
        created_at=farm["created_at"],
    )


@router.get("", response_model=PaginatedFarmsResponse)
def list_farms(
    farmer_id: Optional[int] = Query(default=None),
    soil_type: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    query: Dict[str, Any] = {}
    if farmer_id is not None:
        query["farmer_id"] = farmer_id
    if soil_type:
        query["soil_type"] = re.compile(re.escape(soil_type.strip()), re.IGNORECASE)
    if search:
        rx = re.compile(re.escape(search.strip()), re.IGNORECASE)
        query["$or"] = [{"farm_name": rx}, {"location": rx}]

    total = db.farms.count_documents(query)
    farms = list(db.farms.find(query).sort("farm_id", -1).skip((page - 1) * limit).limit(limit))
    return PaginatedFarmsResponse(
        items=[_farm_to_out(db, f) for f in farms],
        total=total,
        page=page,
        limit=limit,
    )


@router.post("", response_model=FarmOut, status_code=status.HTTP_201_CREATED)
def create_farm(
    payload: FarmCreate,
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    if not db.farmers.find_one({"farmer_id": payload.farmer_id}):
        raise HTTPException(status_code=404, detail="Selected farmer does not exist.")

    doc = {
        **payload.model_dump(),
        "farm_id": next_seq(db, "farms"),
        "created_at": utc_now(),
    }
    db.farms.insert_one(doc)
    return _farm_to_out(db, doc)


@router.get("/{farm_id}", response_model=FarmDetailOut)
def get_farm(
    farm_id: int,
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    farm = db.farms.find_one({"farm_id": farm_id})
    if not farm:
        raise HTTPException(status_code=404, detail="Farm not found.")

    base = _farm_to_out(db, farm)
    records = list(db.farm_records.find({"farm_id": farm_id}).sort("sowing_date", -1))
    crops_by_id = {c["crop_id"]: c for c in db.crops.find({})}

    history = [
        {
            "record_id": r["record_id"],
            "crop_id": r["crop_id"],
            "crop_name": crops_by_id.get(r["crop_id"], {}).get("crop_name"),
            "hindi_name": crops_by_id.get(r["crop_id"], {}).get("hindi_name"),
            "season": r["season"],
            "cultivated_area": r["cultivated_area"],
            "sowing_date": str(r["sowing_date"]),
            "harvest_date": str(r["harvest_date"]) if r.get("harvest_date") else None,
            "estimated_yield": r["estimated_yield"],
            "total_cost": r["total_cost"],
            "estimated_revenue": r["estimated_revenue"],
            "status": r["status"],
        }
        for r in records
    ]

    return FarmDetailOut(
        **base.model_dump(),
        total_cultivated_area_ha=round(sum(r["cultivated_area"] for r in records), 2),
        total_production_qtl=round(sum(r["estimated_yield"] for r in records), 2),
        total_expenses_inr=round(sum(r["total_cost"] for r in records), 2),
        total_revenue_inr=round(sum(r["estimated_revenue"] for r in records), 2),
        crop_history=history,
    )


@router.put("/{farm_id}", response_model=FarmOut)
def update_farm(
    farm_id: int,
    payload: FarmUpdate,
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    farm = db.farms.find_one({"farm_id": farm_id})
    if not farm:
        raise HTTPException(status_code=404, detail="Farm not found.")

    updates = payload.model_dump(exclude_unset=True)
    if "farmer_id" in updates and updates["farmer_id"] is not None:
        if not db.farmers.find_one({"farmer_id": updates["farmer_id"]}):
            raise HTTPException(status_code=404, detail="Target farmer not found.")

    if updates:
        db.farms.update_one({"farm_id": farm_id}, {"$set": updates})
    updated = db.farms.find_one({"farm_id": farm_id})
    return _farm_to_out(db, updated)  # type: ignore[arg-type]


@router.delete("/{farm_id}")
def delete_farm(
    farm_id: int,
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    if not db.farms.find_one({"farm_id": farm_id}):
        raise HTTPException(status_code=404, detail="Farm not found.")
    db.farm_records.delete_many({"farm_id": farm_id})
    db.irrigation_schedules.delete_many({"farm_id": farm_id})
    db.farms.delete_one({"farm_id": farm_id})
    return {"message": "Farm deleted successfully.", "farm_id": farm_id}
