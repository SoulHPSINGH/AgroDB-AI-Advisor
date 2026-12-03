import re
from typing import Any, Dict, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pymongo.database import Database

from app.api.deps import get_current_user
from app.core.database import generate_qr_token, get_db, next_seq, strip_mongo_id, utc_now
from app.schemas.farmer import (
    FarmerCreate,
    FarmerProfileDetailOut,
    FarmerSummaryOut,
    FarmerUpdate,
    PaginatedFarmersResponse,
)

router = APIRouter(prefix="/api/farmers", tags=["Farmers"])


def _build_farmer_summary(db: Database, farmer: Dict[str, Any]) -> FarmerSummaryOut:
    farms = list(db.farms.find({"farmer_id": farmer["farmer_id"]}))
    farm_ids = [f["farm_id"] for f in farms]
    total_farms = len(farms)
    total_land_ha = (
        round(sum(f["land_area"] for f in farms), 2)
        if farms
        else round(farmer.get("total_land_declared") or 0.0, 2)
    )
    total_logs = db.farm_records.count_documents({"farm_id": {"$in": farm_ids}}) if farm_ids else 0
    return FarmerSummaryOut(
        farmer_id=farmer["farmer_id"],
        farmer_name=farmer["farmer_name"],
        phone=farmer["phone"],
        email=farmer.get("email"),
        village=farmer["village"],
        district=farmer["district"],
        state=farmer["state"],
        address=farmer.get("address"),
        primary_soil_type=farmer.get("primary_soil_type"),
        total_land_declared=farmer.get("total_land_declared"),
        kisan_tag=farmer.get("kisan_tag"),
        qr_token=farmer["qr_token"],
        total_farms=total_farms,
        total_land_ha=total_land_ha,
        total_crop_logs=total_logs,
        created_at=farmer["created_at"],
    )


@router.get("", response_model=PaginatedFarmersResponse)
def list_farmers(
    search: Optional[str] = Query(default=None),
    soil_type: Optional[str] = Query(default=None),
    state: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    query: Dict[str, Any] = {}
    if search:
        rx = re.compile(re.escape(search.strip()), re.IGNORECASE)
        query["$or"] = [
            {"farmer_name": rx},
            {"phone": rx},
            {"village": rx},
            {"district": rx},
            {"state": rx},
            {"kisan_tag": rx},
        ]
    if soil_type:
        query["primary_soil_type"] = re.compile(re.escape(soil_type.strip()), re.IGNORECASE)
    if state:
        query["state"] = re.compile(re.escape(state.strip()), re.IGNORECASE)

    total = db.farmers.count_documents(query)
    farmers = list(
        db.farmers.find(query)
        .sort("farmer_id", -1)
        .skip((page - 1) * limit)
        .limit(limit)
    )
    return PaginatedFarmersResponse(
        items=[_build_farmer_summary(db, f) for f in farmers],
        total=total,
        page=page,
        limit=limit,
    )


@router.post("", response_model=FarmerSummaryOut, status_code=status.HTTP_201_CREATED)
def create_farmer(
    payload: FarmerCreate,
    db: Database = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    if db.farmers.find_one({"phone": payload.phone.strip()}):
        raise HTTPException(status_code=409, detail="Farmer with this phone number already exists.")
    if payload.kisan_tag and db.farmers.find_one({"kisan_tag": payload.kisan_tag.strip()}):
        raise HTTPException(status_code=409, detail="Kisan tag already exists.")

    doc = {
        "farmer_id": next_seq(db, "farmers"),
        "user_id": current_user["user_id"],
        "farmer_name": payload.farmer_name.strip(),
        "phone": payload.phone.strip(),
        "email": payload.email,
        "village": payload.village.strip(),
        "district": payload.district.strip(),
        "state": payload.state.strip(),
        "address": payload.address,
        "primary_soil_type": payload.primary_soil_type or "Alluvial",
        "total_land_declared": payload.total_land_declared,
        "kisan_tag": payload.kisan_tag.strip() if payload.kisan_tag else None,
        "qr_token": generate_qr_token(),
        "created_at": utc_now(),
    }
    db.farmers.insert_one(doc)
    return _build_farmer_summary(db, doc)


@router.get("/qr/{qr_token}")
def lookup_farmer_by_qr(
    qr_token: str,
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    farmer = db.farmers.find_one({"qr_token": qr_token})
    if not farmer:
        raise HTTPException(status_code=404, detail="Farmer QR token not recognized.")
    return {
        "farmer_id": farmer["farmer_id"],
        "farmer_name": farmer["farmer_name"],
        "district": farmer["district"],
        "state": farmer["state"],
        "kisan_tag": farmer.get("kisan_tag"),
        "qr_token": farmer["qr_token"],
    }


@router.get("/{farmer_id}", response_model=FarmerProfileDetailOut)
def get_farmer_profile(
    farmer_id: int,
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    farmer = db.farmers.find_one({"farmer_id": farmer_id})
    if not farmer:
        raise HTTPException(status_code=404, detail="Farmer not found.")

    summary = _build_farmer_summary(db, farmer)
    farms = [strip_mongo_id(f) for f in db.farms.find({"farmer_id": farmer_id})]
    farms_by_id = {f["farm_id"]: f for f in farms if f}
    crops_by_id = {c["crop_id"]: c for c in db.crops.find({})}

    records = (
        list(db.farm_records.find({"farm_id": {"$in": list(farms_by_id.keys())}}).sort("sowing_date", -1))
        if farms_by_id
        else []
    )

    current_crops = []
    previous_crops = []
    total_prod = 0.0
    total_rev = 0.0
    total_cost = 0.0

    for rec in records:
        farm = farms_by_id.get(rec["farm_id"], {})
        crop = crops_by_id.get(rec["crop_id"], {})
        total_prod += rec["estimated_yield"]
        total_rev += rec["estimated_revenue"]
        total_cost += rec["total_cost"]
        row = {
            "record_id": rec["record_id"],
            "farm_id": rec["farm_id"],
            "farm_name": farm.get("farm_name"),
            "crop_id": rec["crop_id"],
            "crop_name": crop.get("crop_name"),
            "hindi_name": crop.get("hindi_name"),
            "season": rec["season"],
            "cultivated_area": rec["cultivated_area"],
            "sowing_date": str(rec["sowing_date"]),
            "harvest_date": str(rec["harvest_date"]) if rec.get("harvest_date") else None,
            "estimated_yield": rec["estimated_yield"],
            "total_cost": rec["total_cost"],
            "estimated_revenue": rec["estimated_revenue"],
            "status": rec["status"],
        }
        if rec["status"] in ("Active", "Planned"):
            current_crops.append(row)
        else:
            previous_crops.append(row)

    advisories = list(
        db.ai_advisories.find({"farmer_id": farmer_id}).sort("advisory_id", -1).limit(10)
    )

    return FarmerProfileDetailOut(
        **summary.model_dump(),
        total_estimated_production_qtl=round(total_prod, 2),
        total_estimated_revenue_inr=round(total_rev, 2),
        total_estimated_cost_inr=round(total_cost, 2),
        estimated_profit_inr=round(total_rev - total_cost, 2),
        farms=[
            {
                "farm_id": f["farm_id"],
                "farm_name": f["farm_name"],
                "land_area": f["land_area"],
                "soil_type": f["soil_type"],
                "irrigation_type": f["irrigation_type"],
                "location": f["location"],
            }
            for f in farms
            if f
        ],
        current_crops=current_crops,
        previous_crops=previous_crops,
        ai_advisories=[
            {
                "advisory_id": a["advisory_id"],
                "query_text": a["query_text"],
                "problem_identification": a["problem_identification"],
                "suggested_treatment": a["suggested_treatment"],
                "language": a["language"],
                "created_at": a["created_at"].isoformat(),
            }
            for a in advisories
        ],
    )


@router.put("/{farmer_id}", response_model=FarmerSummaryOut)
def update_farmer(
    farmer_id: int,
    payload: FarmerUpdate,
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    farmer = db.farmers.find_one({"farmer_id": farmer_id})
    if not farmer:
        raise HTTPException(status_code=404, detail="Farmer not found.")

    updates = payload.model_dump(exclude_unset=True)
    if "phone" in updates and updates["phone"]:
        if db.farmers.find_one({"phone": updates["phone"], "farmer_id": {"$ne": farmer_id}}):
            raise HTTPException(status_code=409, detail="Another farmer already uses this phone number.")
    if "kisan_tag" in updates and updates["kisan_tag"]:
        if db.farmers.find_one({"kisan_tag": updates["kisan_tag"], "farmer_id": {"$ne": farmer_id}}):
            raise HTTPException(status_code=409, detail="Another farmer already uses this Kisan tag.")

    if updates:
        db.farmers.update_one({"farmer_id": farmer_id}, {"$set": updates})
    updated = db.farmers.find_one({"farmer_id": farmer_id})
    return _build_farmer_summary(db, updated)  # type: ignore[arg-type]


@router.delete("/{farmer_id}", status_code=status.HTTP_200_OK)
def delete_farmer(
    farmer_id: int,
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    farmer = db.farmers.find_one({"farmer_id": farmer_id})
    if not farmer:
        raise HTTPException(status_code=404, detail="Farmer not found.")
    farm_ids = [f["farm_id"] for f in db.farms.find({"farmer_id": farmer_id})]
    if farm_ids:
        db.farm_records.delete_many({"farm_id": {"$in": farm_ids}})
        db.irrigation_schedules.delete_many({"farm_id": {"$in": farm_ids}})
        db.farms.delete_many({"farmer_id": farmer_id})
    db.farmers.delete_one({"farmer_id": farmer_id})
    return {"message": "Farmer deleted successfully.", "farmer_id": farmer_id}
