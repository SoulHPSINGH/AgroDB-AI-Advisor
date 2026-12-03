from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import (
    ai,
    analytics,
    auth,
    calculator,
    crops,
    extras,
    farm_records,
    farmers,
    farms,
    recommendations,
    reports,
)
from app.core.config import get_settings
from app.core.database import close_mongo, get_db_mode, get_mongo_db, init_mongo
from app.core.logging_config import setup_logging
from app.services.seed_service import seed_database

settings = get_settings()
setup_logging(settings.DEBUG)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    logger.info("Starting %s (%s)", settings.APP_NAME, settings.APP_ENV)
    if get_db_mode() == "uninitialized":
        db = init_mongo()
        counts = seed_database(db)
        logger.info("MongoDB (%s) seed check completed: %s", get_db_mode(), counts)
    yield
    if get_db_mode() != "mongomock_test":
        close_mongo()
    logger.info("Shutting down %s", settings.APP_NAME)


app = FastAPI(
    title="AgroDB AI Advisor API",
    description="Smart Crop Recommendation & Farm Resource Management System (MongoDB + Groq AI)",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(farmers.router)
app.include_router(farms.router)
app.include_router(crops.router)
app.include_router(recommendations.router)
app.include_router(calculator.router)
app.include_router(farm_records.router)
app.include_router(ai.router)
app.include_router(analytics.router)
app.include_router(reports.router)
app.include_router(extras.router)


@app.get("/api/health", tags=["System"])
def health_check():
    db_ok = False
    try:
        db = get_mongo_db()
        db.command("ping")
        db_ok = True
    except Exception:
        db_ok = False

    return {
        "status": "ok" if db_ok else "degraded",
        "app": settings.APP_NAME,
        "database_connected": db_ok,
        "database_engine": "mongodb",
        "database_mode": get_db_mode(),
        "groq_configured": bool(settings.GROQ_API_KEY.strip()),
        "groq_model": settings.GROQ_MODEL,
        "groq_vision_model": settings.GROQ_VISION_MODEL,
        "demo_otp_enabled": settings.ENABLE_DEMO_OTP,
    }


@app.get("/", tags=["System"])
def root():
    return {
        "message": "AgroDB AI Advisor API (MongoDB + Groq AI) is running",
        "docs_url": "/docs",
        "health_url": "/api/health",
    }
