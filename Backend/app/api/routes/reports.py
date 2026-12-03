import json
from typing import Any, Dict, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import Response
from pymongo.database import Database

from app.api.deps import get_current_user
from app.core.database import get_db
from app.schemas.report import (
    GeneratedReportOut,
    PaginatedReportsResponse,
    ReportGenerateRequest,
)
from app.services.report_service import create_report_record, render_report_pdf

router = APIRouter(prefix="/api/reports", tags=["Reports"])


def _report_to_out(r: Dict[str, Any]) -> GeneratedReportOut:
    return GeneratedReportOut(
        report_id=r["report_id"],
        report_code=r["report_code"],
        report_type=r["report_type"],
        title=r["title"],
        farmer_id=r.get("farmer_id"),
        farm_id=r.get("farm_id"),
        summary=json.loads(r["summary_json"]),
        created_at=r["created_at"],
    )


@router.get("", response_model=PaginatedReportsResponse)
def list_reports(
    report_type: Optional[str] = Query(default=None),
    limit: int = Query(default=30, ge=1, le=100),
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    q = {"report_type": report_type} if report_type else {}
    total = db.generated_reports.count_documents(q)
    items = list(db.generated_reports.find(q).sort("report_id", -1).limit(limit))
    return PaginatedReportsResponse(
        items=[_report_to_out(r) for r in items],
        total=total,
    )


@router.post("/generate", response_model=GeneratedReportOut, status_code=status.HTTP_201_CREATED)
def generate_report(
    payload: ReportGenerateRequest,
    db: Database = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    report = create_report_record(db, payload, user_id=current_user["user_id"])
    return _report_to_out(report)


@router.get("/{report_id}/pdf")
def download_report_pdf(
    report_id: int,
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    report = db.generated_reports.find_one({"report_id": report_id})
    if not report:
        raise HTTPException(status_code=404, detail="Report not found.")
    pdf_bytes = render_report_pdf(report)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{report["report_code"]}.pdf"'
        },
    )
