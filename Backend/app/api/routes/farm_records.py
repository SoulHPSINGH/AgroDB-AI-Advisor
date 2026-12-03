from typing import Any, Dict, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pymongo.database import Database

from app.api.deps import get_current_user
from app.core.database import get_db, next_seq, utc_now
from app.schemas.farm_record import (
    FarmRecordCreate,
    FarmRecordOut,
    FarmRecordUpdate,
    PaginatedFarmRecordsResponse,
)

router = APIRouter(prefix="/api/farm-records", tags=["Farm Records"])


def _hydrate_record(
    rec: Dict[str, Any],
    farms_map: Dict[int, Dict[str, Any]],
    farmers_map: Dict[int, Dict[str, Any]],
    crops_map: Dict[int, Dict[str, Any]],
) -> FarmRecordOut:
    farm = farms_map.get(rec["farm_id"], {})
    farmer = farmers_map.get(farm.get("farmer_id", -1), {})
    crop = crops_map.get(rec["crop_id"], {})
    return FarmRecordOut(
        record_id=rec["record_id"],
        farm_id=rec["farm_id"],
        farm_name=farm.get("farm_name"),
        farmer_id=farmer.get("farmer_id"),
        farmer_name=farmer.get("farmer_name"),
        soil_type=farm.get("soil_type"),
        crop_id=rec["crop_id"],
        crop_name=crop.get("crop_name"),
        hindi_name=crop.get("hindi_name"),
        season=rec["season"],
        cultivated_area=rec["cultivated_area"],
        sowing_date=rec["sowing_date"],
        harvest_date=rec.get("harvest_date"),
        estimated_yield=rec["estimated_yield"],
        total_cost=rec["total_cost"],
        estimated_revenue=rec["estimated_revenue"],
        estimated_profit=round(rec["estimated_revenue"] - rec["total_cost"], 2),
        status=rec["status"],
        notes=rec.get("notes"),
        created_at=rec["created_at"],
    )


@router.get("", response_model=PaginatedFarmRecordsResponse)
def list_farm_records(
    search: Optional[str] = Query(default=None),
    season: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    farmer_id: Optional[int] = Query(default=None),
    farm_id: Optional[int] = Query(default=None),
    sort_by: str = Query(default="sowing_date_desc"),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    farms_map = {f["farm_id"]: f for f in db.farms.find({})}
    farmers_map = {f["farmer_id"]: f for f in db.farmers.find({})}
    crops_map = {c["crop_id"]: c for c in db.crops.find({})}

    all_recs = [_hydrate_record(r, farms_map, farmers_map, crops_map) for r in db.farm_records.find({})]

    if search:
        term = search.strip().lower()
        all_recs = [
            r for r in all_recs
            if term in (r.farmer_name or "").lower()
            or term in (r.farm_name or "").lower()
            or term in (r.crop_name or "").lower()
            or term in (r.hindi_name or "").lower()
            or term in (r.soil_type or "").lower()
        ]
    if season:
        s_term = season.strip().lower()
        all_recs = [r for r in all_recs if s_term in r.season.lower()]
    if status_filter:
        st_term = status_filter.strip().lower()
        all_recs = [r for r in all_recs if st_term in r.status.lower()]
    if farmer_id is not None:
        all_recs = [r for r in all_recs if r.farmer_id == farmer_id]
    if farm_id is not None:
        all_recs = [r for r in all_recs if r.farm_id == farm_id]

    if sort_by == "sowing_date_asc":
        all_recs.sort(key=lambda r: r.sowing_date)
    elif sort_by == "area_desc":
        all_recs.sort(key=lambda r: r.cultivated_area, reverse=True)
    elif sort_by == "revenue_desc":
        all_recs.sort(key=lambda r: r.estimated_revenue, reverse=True)
    else:
        all_recs.sort(key=lambda r: r.record_id, reverse=True)

    total = len(all_recs)
    start = (page - 1) * limit
    return PaginatedFarmRecordsResponse(
        items=all_recs[start : start + limit],
        total=total,
        page=page,
        limit=limit,
    )


@router.post("", response_model=FarmRecordOut, status_code=status.HTTP_201_CREATED)
def create_farm_record(
    payload: FarmRecordCreate,
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    farm = db.farms.find_one({"farm_id": payload.farm_id})
    if not farm:
        raise HTTPException(status_code=404, detail="Selected farm not found.")
    crop = db.crops.find_one({"crop_id": payload.crop_id})
    if not crop:
        raise HTTPException(status_code=404, detail="Selected crop not found.")

    est_yield = (
        payload.estimated_yield
        if payload.estimated_yield is not None
        else round(crop["expected_yield"] * payload.cultivated_area, 2)
    )
    total_cost = (
        payload.total_cost
        if payload.total_cost is not None
        else round(crop["base_cultivation_cost_per_ha"] * payload.cultivated_area, 2)
    )
    est_rev = (
        payload.estimated_revenue
        if payload.estimated_revenue is not None
        else round(est_yield * crop["market_price_per_quintal"], 2)
    )

    doc = {
        "record_id": next_seq(db, "farm_records"),
        "farm_id": payload.farm_id,
        "crop_id": payload.crop_id,
        "season": payload.season,
        "cultivated_area": payload.cultivated_area,
        "sowing_date": payload.sowing_date.isoformat(),
        "harvest_date": payload.harvest_date.isoformat() if payload.harvest_date else None,
        "estimated_yield": est_yield,
        "total_cost": total_cost,
        "estimated_revenue": est_rev,
        "status": payload.status,
        "notes": payload.notes,
        "created_at": utc_now(),
    }
    db.farm_records.insert_one(doc)
    farmer = db.farmers.find_one({"farmer_id": farm["farmer_id"]})
    return _hydrate_record(
        doc,
        {farm["farm_id"]: farm},
        {farmer["farmer_id"]: farmer} if farmer else {},
        {crop["crop_id"]: crop},
    )


@router.get("/{record_id}", response_model=FarmRecordOut)
def get_farm_record(
    record_id: int,
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    rec = db.farm_records.find_one({"record_id": record_id})
    if not rec:
        raise HTTPException(status_code=404, detail="Farm record not found.")
    farm = db.farms.find_one({"farm_id": rec["farm_id"]})
    farmer = db.farmers.find_one({"farmer_id": farm["farmer_id"]}) if farm else None
    crop = db.crops.find_one({"crop_id": rec["crop_id"]})
    return _hydrate_record(
        rec,
        {farm["farm_id"]: farm} if farm else {},
        {farmer["farmer_id"]: farmer} if farmer else {},
        {crop["crop_id"]: crop} if crop else {},
    )


@router.put("/{record_id}", response_model=FarmRecordOut)
def update_farm_record(
    record_id: int,
    payload: FarmRecordUpdate,
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    if not db.farm_records.find_one({"record_id": record_id}):
        raise HTTPException(status_code=404, detail="Farm record not found.")

    updates = payload.model_dump(exclude_unset=True)
    if "farm_id" in updates and updates["farm_id"] is not None:
        if not db.farms.find_one({"farm_id": updates["farm_id"]}):
            raise HTTPException(status_code=404, detail="Target farm not found.")
    if "crop_id" in updates and updates["crop_id"] is not None:
        if not db.crops.find_one({"crop_id": updates["crop_id"]}):
            raise HTTPException(status_code=404, detail="Target crop not found.")
    if "sowing_date" in updates and updates["sowing_date"] is not None:
        updates["sowing_date"] = updates["sowing_date"].isoformat()
    if "harvest_date" in updates and updates["harvest_date"] is not None:
        updates["harvest_date"] = updates["harvest_date"].isoformat()

    if updates:
        db.farm_records.update_one({"record_id": record_id}, {"$set": updates})
    return get_farm_record(record_id, db, _user)


@router.delete("/{record_id}")
def delete_farm_record(
    record_id: int,
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    res = db.farm_records.delete_one({"record_id": record_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Farm record not found.")
    return {"message": "Farm record deleted successfully.", "record_id": record_id}
