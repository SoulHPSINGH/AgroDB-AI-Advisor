from datetime import date, datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel


ReportType = Literal[
    "farmer_report",
    "farm_report",
    "crop_recommendation_report",
    "npk_report",
    "water_usage_report",
    "production_report",
    "profit_loss_report",
    "ai_advisory_report",
]


class ReportGenerateRequest(BaseModel):
    report_type: ReportType
    farmer_id: Optional[int] = None
    farm_id: Optional[int] = None
    crop_id: Optional[int] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    area_ha: Optional[float] = 1.0
    title: Optional[str] = None


class GeneratedReportOut(BaseModel):
    report_id: int
    report_code: str
    report_type: str
    title: str
    farmer_id: Optional[int] = None
    farm_id: Optional[int] = None
    summary: Dict[str, Any]
    created_at: datetime


class PaginatedReportsResponse(BaseModel):
    items: List[GeneratedReportOut]
    total: int
