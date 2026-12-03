from typing import Any, Dict
from fastapi import APIRouter, Depends
from pymongo.database import Database

from app.api.deps import get_current_user
from app.core.database import get_db
from app.schemas.calculator import (
    NPKCalculatorRequest,
    NPKCalculatorResponse,
    ProfitCalculatorRequest,
    ProfitCalculatorResponse,
    SeedCalculatorRequest,
    SeedCalculatorResponse,
    WaterCalculatorRequest,
    WaterCalculatorResponse,
)
from app.services.calculator_service import (
    calculate_npk,
    calculate_profit,
    calculate_seed,
    calculate_water,
)

router = APIRouter(prefix="/api/calculator", tags=["Calculators"])


@router.post("/npk", response_model=NPKCalculatorResponse)
def npk_calculator(
    payload: NPKCalculatorRequest,
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    return calculate_npk(db, payload)


@router.post("/seed", response_model=SeedCalculatorResponse)
def seed_calculator(
    payload: SeedCalculatorRequest,
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    return calculate_seed(db, payload)


@router.post("/water", response_model=WaterCalculatorResponse)
def water_calculator(
    payload: WaterCalculatorRequest,
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    return calculate_water(db, payload)


@router.post("/profit", response_model=ProfitCalculatorResponse)
def profit_calculator(
    payload: ProfitCalculatorRequest,
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    return calculate_profit(db, payload)
