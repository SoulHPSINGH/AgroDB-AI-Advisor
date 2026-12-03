from datetime import datetime, timezone
import logging
from typing import Any, Dict, Optional
import uuid

from pymongo import ASCENDING, MongoClient, ReturnDocument
from pymongo.database import Database

from app.core.config import get_settings

logger = logging.getLogger(__name__)

_client: Optional[Any] = None
_db: Optional[Database] = None
_db_mode: str = "uninitialized"


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def generate_qr_token() -> str:
    return f"AGRO-QR-{uuid.uuid4().hex[:12].upper()}"


def init_mongo(override_client: Optional[Any] = None, db_name: Optional[str] = None) -> Database:
    """Initialize MongoDB client, verify connection, and ensure indexes."""
    global _client, _db, _db_mode
    settings = get_settings()
    target_db = db_name or settings.MONGODB_DB_NAME

    if override_client is not None:
        _client = override_client
        _db = _client[target_db]
        _db_mode = "mongomock_test"
        ensure_indexes(_db)
        return _db

    client = None
    try:
        client = MongoClient(settings.MONGODB_URL, serverSelectionTimeoutMS=2500)
        client.admin.command("ping")
        _client = client
        _db = client[target_db]
        _db_mode = "mongodb"
        logger.info("Connected to MongoDB at %s (db=%s)", settings.MONGODB_URL, target_db)
    except Exception as exc:
        if client is not None:
            try:
                client.close()
            except Exception:
                pass
        if settings.ALLOW_MONGOMOCK_FALLBACK and settings.APP_ENV == "development":
            import mongomock

            logger.warning(
                "MongoDB at %s unreachable (%s). Falling back to in-memory mongomock for local development.",
                settings.MONGODB_URL,
                exc,
            )
            _client = mongomock.MongoClient()
            _db = _client[target_db]
            _db_mode = "mongomock_dev_fallback"
        else:
            raise RuntimeError(f"Could not connect to MongoDB at {settings.MONGODB_URL}: {exc}") from exc

    ensure_indexes(_db)
    return _db


def get_mongo_db() -> Database:
    if _db is None:
        return init_mongo()
    return _db


def get_db():
    """FastAPI dependency returning the active MongoDB database."""
    yield get_mongo_db()


def get_db_mode() -> str:
    return _db_mode


def close_mongo() -> None:
    global _client, _db, _db_mode
    if _client is not None:
        try:
            _client.close()
        except Exception:
            pass
    _client = None
    _db = None
    _db_mode = "uninitialized"


def next_seq(db: Database, counter_name: str) -> int:
    """Atomically increment and return an integer sequence ID for a MongoDB collection."""
    doc = db.counters.find_one_and_update(
        {"_id": counter_name},
        {"$inc": {"seq": 1}},
        upsert=True,
        return_document=ReturnDocument.AFTER,
    )
    return int(doc["seq"])


def strip_mongo_id(doc: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if doc is None:
        return None
    cleaned = dict(doc)
    cleaned.pop("_id", None)
    return cleaned


def ensure_indexes(db: Database) -> None:
    db.users.create_index([("user_id", ASCENDING)], unique=True)
    db.users.create_index([("email", ASCENDING)], unique=True, sparse=True)
    db.users.create_index([("phone", ASCENDING)], unique=True, sparse=True)

    db.farmers.create_index([("farmer_id", ASCENDING)], unique=True)
    db.farmers.create_index([("phone", ASCENDING)], unique=True)
    db.farmers.create_index([("kisan_tag", ASCENDING)], unique=True, sparse=True)
    db.farmers.create_index([("qr_token", ASCENDING)], unique=True)

    db.farms.create_index([("farm_id", ASCENDING)], unique=True)
    db.farms.create_index([("farmer_id", ASCENDING)])

    db.crops.create_index([("crop_id", ASCENDING)], unique=True)
    db.crops.create_index([("crop_name", ASCENDING)], unique=True)

    db.farm_records.create_index([("record_id", ASCENDING)], unique=True)
    db.farm_records.create_index([("farm_id", ASCENDING), ("season", ASCENDING)])
    db.farm_records.create_index([("crop_id", ASCENDING)])

    db.crop_recommendations.create_index([("recommendation_id", ASCENDING)], unique=True)
    db.ai_advisories.create_index([("advisory_id", ASCENDING)], unique=True)
    db.fertilizer_inventory.create_index([("inventory_id", ASCENDING)], unique=True)
    db.irrigation_schedules.create_index([("schedule_id", ASCENDING)], unique=True)
    db.generated_reports.create_index([("report_id", ASCENDING)], unique=True)
    db.generated_reports.create_index([("report_code", ASCENDING)], unique=True)
    db.notifications.create_index([("notification_id", ASCENDING)], unique=True)
    db.otp_challenges.create_index([("identifier", ASCENDING), ("purpose", ASCENDING)], unique=True)
