from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pymongo.database import Database

from app.api.deps import get_current_user, require_roles
from app.core.config import get_settings
from app.core.database import get_db, get_db_mode, next_seq, strip_mongo_id, utc_now
from app.schemas.auth import UserResponse
from app.schemas.extras import (
    AdminUserUpdate,
    FertilizerInventoryCreate,
    FertilizerInventoryOut,
    FertilizerInventoryUpdate,
    IrrigationScheduleCreate,
    IrrigationScheduleOut,
    IrrigationScheduleUpdate,
    NotificationOut,
)
from app.services.market_service import get_live_market_prices
from app.services.weather_service import get_weather_for_location, search_weather_locations

router = APIRouter(prefix="/api", tags=["Additional Modules"])


@router.get("/weather")
async def weather_dashboard(
    city: Optional[str] = Query(default=None),
    lat: Optional[float] = Query(default=None, ge=-90, le=90),
    lon: Optional[float] = Query(default=None, ge=-180, le=180),
    auto_ip: bool = Query(default=True),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    if (lat is None) != (lon is None):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Both 'lat' and 'lon' must be provided together.",
        )
    try:
        return await get_weather_for_location(city=city, lat=lat, lon=lon, auto_ip=auto_ip)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))


@router.get("/weather/locations")
async def weather_location_search(
    q: str = Query(..., min_length=2),
    limit: int = Query(default=5, ge=1, le=10),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    return {"items": await search_weather_locations(query=q, limit=limit)}


@router.get("/market-prices")
async def market_prices_dashboard(
    state: Optional[str] = Query(default=None),
    refresh: bool = Query(default=False),
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    crops = list(db.crops.find({}).sort("crop_id", 1))
    return await get_live_market_prices(crops=crops, state=state, force_refresh=refresh)


@router.get("/inventory", response_model=List[FertilizerInventoryOut])
def list_inventory(
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    items = list(db.fertilizer_inventory.find({}).sort("inventory_id", -1))
    return [FertilizerInventoryOut.model_validate(strip_mongo_id(i)) for i in items]


@router.post("/inventory", response_model=FertilizerInventoryOut, status_code=status.HTTP_201_CREATED)
def create_inventory_item(
    payload: FertilizerInventoryCreate,
    db: Database = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    doc = {
        "inventory_id": next_seq(db, "fertilizer_inventory"),
        "user_id": current_user["user_id"],
        "fertilizer_name": payload.fertilizer_name,
        "stock_quantity_kg": payload.stock_quantity_kg,
        "purchase_price_inr": payload.purchase_price_inr,
        "supplier": payload.supplier,
        "purchase_date": payload.purchase_date.isoformat(),
        "usage_notes": payload.usage_notes,
        "created_at": utc_now(),
    }
    db.fertilizer_inventory.insert_one(doc)
    return FertilizerInventoryOut.model_validate(strip_mongo_id(doc))


@router.put("/inventory/{inventory_id}", response_model=FertilizerInventoryOut)
def update_inventory_item(
    inventory_id: int,
    payload: FertilizerInventoryUpdate,
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    if not db.fertilizer_inventory.find_one({"inventory_id": inventory_id}):
        raise HTTPException(status_code=404, detail="Inventory item not found.")
    updates = payload.model_dump(exclude_unset=True)
    if "purchase_date" in updates and updates["purchase_date"] is not None:
        updates["purchase_date"] = updates["purchase_date"].isoformat()
    if updates:
        db.fertilizer_inventory.update_one({"inventory_id": inventory_id}, {"$set": updates})
    updated = strip_mongo_id(db.fertilizer_inventory.find_one({"inventory_id": inventory_id}))
    return FertilizerInventoryOut.model_validate(updated)


@router.delete("/inventory/{inventory_id}")
def delete_inventory_item(
    inventory_id: int,
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    res = db.fertilizer_inventory.delete_one({"inventory_id": inventory_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Inventory item not found.")
    return {"message": "Inventory item deleted."}


def _sched_to_out(s: Dict[str, Any], db: Database) -> IrrigationScheduleOut:
    farm = db.farms.find_one({"farm_id": s["farm_id"]})
    crop = db.crops.find_one({"crop_id": s["crop_id"]})
    return IrrigationScheduleOut(
        schedule_id=s["schedule_id"],
        farm_id=s["farm_id"],
        farm_name=farm["farm_name"] if farm else None,
        crop_id=s["crop_id"],
        crop_name=crop["crop_name"] if crop else None,
        irrigation_date=s["irrigation_date"],
        water_quantity_liters=s["water_quantity_liters"],
        reminder_enabled=s["reminder_enabled"],
        status=s["status"],
        notes=s.get("notes"),
        created_at=s["created_at"],
    )


@router.get("/irrigation-schedules", response_model=List[IrrigationScheduleOut])
def list_irrigation_schedules(
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    items = list(db.irrigation_schedules.find({}).sort("irrigation_date", 1))
    return [_sched_to_out(s, db) for s in items]


@router.post("/irrigation-schedules", response_model=IrrigationScheduleOut, status_code=status.HTTP_201_CREATED)
def create_irrigation_schedule(
    payload: IrrigationScheduleCreate,
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    if not db.farms.find_one({"farm_id": payload.farm_id}):
        raise HTTPException(status_code=404, detail="Farm not found.")
    if not db.crops.find_one({"crop_id": payload.crop_id}):
        raise HTTPException(status_code=404, detail="Crop not found.")
    doc = {
        "schedule_id": next_seq(db, "irrigation_schedules"),
        "farm_id": payload.farm_id,
        "crop_id": payload.crop_id,
        "irrigation_date": payload.irrigation_date.isoformat(),
        "water_quantity_liters": payload.water_quantity_liters,
        "reminder_enabled": payload.reminder_enabled,
        "status": payload.status,
        "notes": payload.notes,
        "created_at": utc_now(),
    }
    db.irrigation_schedules.insert_one(doc)
    return _sched_to_out(doc, db)


@router.put("/irrigation-schedules/{schedule_id}", response_model=IrrigationScheduleOut)
def update_irrigation_schedule(
    schedule_id: int,
    payload: IrrigationScheduleUpdate,
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    if not db.irrigation_schedules.find_one({"schedule_id": schedule_id}):
        raise HTTPException(status_code=404, detail="Schedule not found.")
    updates = payload.model_dump(exclude_unset=True)
    if "irrigation_date" in updates and updates["irrigation_date"] is not None:
        updates["irrigation_date"] = updates["irrigation_date"].isoformat()
    if updates:
        db.irrigation_schedules.update_one({"schedule_id": schedule_id}, {"$set": updates})
    updated = db.irrigation_schedules.find_one({"schedule_id": schedule_id})
    return _sched_to_out(updated, db)  # type: ignore[arg-type]


@router.delete("/irrigation-schedules/{schedule_id}")
def delete_irrigation_schedule(
    schedule_id: int,
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    res = db.irrigation_schedules.delete_one({"schedule_id": schedule_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Schedule not found.")
    return {"message": "Irrigation schedule deleted."}


@router.get("/notifications", response_model=List[NotificationOut])
def list_notifications(
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    items = list(db.notifications.find({}).sort("notification_id", -1).limit(30))
    return [NotificationOut.model_validate(strip_mongo_id(n)) for n in items]


@router.put("/notifications/{notification_id}/read", response_model=NotificationOut)
def mark_notification_read(
    notification_id: int,
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    if not db.notifications.find_one({"notification_id": notification_id}):
        raise HTTPException(status_code=404, detail="Notification not found.")
    db.notifications.update_one({"notification_id": notification_id}, {"$set": {"is_read": True}})
    updated = strip_mongo_id(db.notifications.find_one({"notification_id": notification_id}))
    return NotificationOut.model_validate(updated)


@router.get("/admin/users", response_model=List[UserResponse])
def admin_list_users(
    db: Database = Depends(get_db),
    _admin: Dict[str, Any] = Depends(require_roles("admin")),
):
    users = list(db.users.find({}).sort("user_id", 1))
    return [UserResponse.model_validate(strip_mongo_id(u)) for u in users]


@router.put("/admin/users/{user_id}", response_model=UserResponse)
def admin_update_user(
    user_id: int,
    payload: AdminUserUpdate,
    db: Database = Depends(get_db),
    _admin: Dict[str, Any] = Depends(require_roles("admin")),
):
    if not db.users.find_one({"user_id": user_id}):
        raise HTTPException(status_code=404, detail="User not found.")
    updates: Dict[str, Any] = {}
    if payload.role is not None:
        if payload.role not in ("farmer", "agronomist", "admin"):
            raise HTTPException(status_code=400, detail="Invalid role.")
        updates["role"] = payload.role
    if payload.is_active is not None:
        updates["is_active"] = payload.is_active
    if updates:
        db.users.update_one({"user_id": user_id}, {"$set": updates})
    updated = strip_mongo_id(db.users.find_one({"user_id": user_id}))
    return UserResponse.model_validate(updated)


@router.get("/admin/stats")
def admin_database_stats(
    db: Database = Depends(get_db),
    _admin: Dict[str, Any] = Depends(require_roles("admin")),
):
    settings = get_settings()
    return {
        "users": db.users.count_documents({}),
        "farmers": db.farmers.count_documents({}),
        "farms": db.farms.count_documents({}),
        "crops": db.crops.count_documents({}),
        "farm_records": db.farm_records.count_documents({}),
        "fertilizer_inventory": db.fertilizer_inventory.count_documents({}),
        "irrigation_schedules": db.irrigation_schedules.count_documents({}),
        "database_engine": f"MongoDB ({get_db_mode()})",
        "groq_configured": bool(settings.GROQ_API_KEY.strip()),
        "groq_model": settings.GROQ_MODEL,
        "demo_otp_enabled": settings.ENABLE_DEMO_OTP,
    }
