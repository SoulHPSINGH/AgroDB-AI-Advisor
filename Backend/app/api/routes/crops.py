import re
from typing import Any, Dict, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pymongo.database import Database

from app.api.deps import get_current_user, require_roles
from app.core.database import get_db, next_seq, strip_mongo_id
from app.schemas.crop import CropCreate, CropOut, CropUpdate, PaginatedCropsResponse

router = APIRouter(prefix="/api/crops", tags=["Crops"])


@router.get("", response_model=PaginatedCropsResponse)
def list_crops(
    search: Optional[str] = Query(default=None),
    soil: Optional[str] = Query(default=None),
    season: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=50, ge=1, le=100),
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    query: Dict[str, Any] = {}
    if search:
        rx = re.compile(re.escape(search.strip()), re.IGNORECASE)
        query["$or"] = [{"crop_name": rx}, {"hindi_name": rx}]
    if soil:
        query["suitable_soils"] = re.compile(re.escape(soil.strip()), re.IGNORECASE)
    if season:
        query["season"] = re.compile(re.escape(season.strip()), re.IGNORECASE)

    total = db.crops.count_documents(query)
    crops = list(db.crops.find(query).sort("crop_id", 1).skip((page - 1) * limit).limit(limit))
    return PaginatedCropsResponse(
        items=[CropOut.model_validate(strip_mongo_id(c)) for c in crops],
        total=total,
        page=page,
        limit=limit,
    )


@router.post("", response_model=CropOut, status_code=status.HTTP_201_CREATED)
def create_crop(
    payload: CropCreate,
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(require_roles("admin", "agronomist")),
):
    rx = re.compile(f"^{re.escape(payload.crop_name.strip())}$", re.IGNORECASE)
    if db.crops.find_one({"crop_name": rx}):
        raise HTTPException(status_code=409, detail="Crop with this name already exists.")
    doc = {**payload.model_dump(), "crop_id": next_seq(db, "crops")}
    db.crops.insert_one(doc)
    return CropOut.model_validate(strip_mongo_id(doc))


@router.get("/{crop_id}", response_model=CropOut)
def get_crop(
    crop_id: int,
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    crop = db.crops.find_one({"crop_id": crop_id})
    if not crop:
        raise HTTPException(status_code=404, detail="Crop not found.")
    return CropOut.model_validate(strip_mongo_id(crop))


@router.put("/{crop_id}", response_model=CropOut)
def update_crop(
    crop_id: int,
    payload: CropUpdate,
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(require_roles("admin", "agronomist")),
):
    if not db.crops.find_one({"crop_id": crop_id}):
        raise HTTPException(status_code=404, detail="Crop not found.")
    updates = payload.model_dump(exclude_unset=True)
    if updates:
        db.crops.update_one({"crop_id": crop_id}, {"$set": updates})
    updated = strip_mongo_id(db.crops.find_one({"crop_id": crop_id}))
    return CropOut.model_validate(updated)


@router.delete("/{crop_id}")
def delete_crop(
    crop_id: int,
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(require_roles("admin")),
):
    if not db.crops.find_one({"crop_id": crop_id}):
        raise HTTPException(status_code=404, detail="Crop not found.")
    if db.farm_records.find_one({"crop_id": crop_id}):
        raise HTTPException(
            status_code=409,
            detail="Cannot delete crop referenced by existing farm records (referential integrity).",
        )
    db.crops.delete_one({"crop_id": crop_id})
    return {"message": "Crop deleted successfully.", "crop_id": crop_id}
