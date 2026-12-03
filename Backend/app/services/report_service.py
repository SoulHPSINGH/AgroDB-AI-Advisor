from io import BytesIO
import json
from typing import Any, Dict, Optional
import uuid

from pymongo.database import Database
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.core.database import next_seq, utc_now
from app.schemas.report import ReportGenerateRequest


def build_report_summary(db: Database, req: ReportGenerateRequest) -> Dict[str, Any]:
    farmer = db.farmers.find_one({"farmer_id": req.farmer_id}) if req.farmer_id else None
    farm = db.farms.find_one({"farm_id": req.farm_id}) if req.farm_id else None
    crop = db.crops.find_one({"crop_id": req.crop_id}) if req.crop_id else None

    query: Dict[str, Any] = {}
    if farm:
        query["farm_id"] = farm["farm_id"]
    elif farmer:
        farm_ids = [f["farm_id"] for f in db.farms.find({"farmer_id": farmer["farmer_id"]})]
        query["farm_id"] = {"$in": farm_ids}

    if req.start_date or req.end_date:
        date_filter: Dict[str, str] = {}
        if req.start_date:
            date_filter["$gte"] = req.start_date.isoformat()
        if req.end_date:
            date_filter["$lte"] = req.end_date.isoformat()
        query["sowing_date"] = date_filter

    records = list(db.farm_records.find(query))

    area = req.area_ha or (farm["land_area"] if farm else 1.0)
    total_area = round(sum(r["cultivated_area"] for r in records), 2)
    total_yield = round(sum(r["estimated_yield"] for r in records), 2)
    total_cost = round(sum(r["total_cost"] for r in records), 2)
    total_rev = round(sum(r["estimated_revenue"] for r in records), 2)

    sections = []
    if farmer:
        sections.append({
            "heading": "Farmer Details",
            "rows": [
                ["Farmer Name", farmer["farmer_name"]],
                ["Location", f"{farmer['village']}, {farmer['district']}, {farmer['state']}"],
                ["Kisan Tag", farmer.get("kisan_tag") or "N/A"],
                ["Primary Soil", farmer.get("primary_soil_type") or "N/A"],
            ],
        })
    if farm:
        sections.append({
            "heading": "Farm Details",
            "rows": [
                ["Farm Name", farm["farm_name"]],
                ["Area (Hectares)", f"{farm['land_area']} ha"],
                ["Soil & Irrigation", f"{farm['soil_type']} / {farm['irrigation_type']}"],
                ["Location", farm["location"]],
            ],
        })

    if req.report_type == "npk_report" and crop:
        n_kg = round(crop["nitrogen_rate"] * area, 2)
        p_kg = round(crop["phosphorus_rate"] * area, 2)
        k_kg = round(crop["potassium_rate"] * area, 2)
        dap = round(p_kg / 0.46, 2)
        rem_n = round(max(0.0, n_kg - dap * 0.18), 2)
        urea = round(rem_n / 0.46, 2)
        mop = round(k_kg / 0.60, 2)
        sections.append({
            "heading": f"NPK & Fertilizer Plan ({crop['crop_name']}, {area} ha)",
            "rows": [
                ["Total Nitrogen / Phosphorus / Potassium", f"{n_kg} / {p_kg} / {k_kg} kg"],
                ["DAP (18-46-0)", f"{dap} kg"],
                ["Urea (46% N, after DAP credit)", f"{urea} kg"],
                ["MOP (0-0-60)", f"{mop} kg"],
            ],
        })
    elif req.report_type == "water_usage_report" and crop:
        net_l = round(crop["water_requirement"] * 10000.0 * area, 2)
        sections.append({
            "heading": f"Water Requirement Summary ({crop['crop_name']}, {area} ha)",
            "rows": [
                ["Crop Water Depth", f"{crop['water_requirement']} mm"],
                ["Net Water Volume", f"{net_l:,.0f} Liters"],
                ["Duration", f"{crop['duration_days']} days"],
            ],
        })
    elif req.report_type == "ai_advisory_report":
        adv_q = {"farmer_id": farmer["farmer_id"]} if farmer else {}
        adv = db.ai_advisories.find_one(adv_q, sort=[("advisory_id", -1)])
        if adv:
            sections.append({
                "heading": "Latest AI Agronomic Advisory",
                "rows": [
                    ["Query", adv["query_text"]],
                    ["Problem", adv["problem_identification"]],
                    ["Treatment", adv["suggested_treatment"]],
                    ["Fertilizer Advice", adv["fertilizer_advice"]],
                    ["Precautions", adv["precautions"]],
                ],
            })
    elif req.report_type == "crop_recommendation_report":
        rec_q = {"farmer_id": farmer["farmer_id"]} if farmer else {}
        rec = db.crop_recommendations.find_one(rec_q, sort=[("recommendation_id", -1)])
        if rec:
            rec_crop = db.crops.find_one({"crop_id": rec["recommended_crop_id"]})
            sections.append({
                "heading": "Saved Crop Recommendation",
                "rows": [
                    ["Recommended Crop", rec_crop["crop_name"] if rec_crop else str(rec["recommended_crop_id"])],
                    ["Compatibility Score", f"{rec['compatibility_score']}%"],
                    ["Soil / Season", f"{rec['soil_type']} / {rec['season']}"],
                    ["Estimated Profit", f"INR {rec['estimated_profit']:,.2f}"],
                ],
            })

    sections.append({
        "heading": "Cultivation & Financial Summary (Filtered Records)",
        "rows": [
            ["Matching Farm Records", str(len(records))],
            ["Total Cultivated Area", f"{total_area} ha"],
            ["Estimated Production", f"{total_yield} quintals"],
            ["Total Cultivation Cost", f"INR {total_cost:,.2f}"],
            ["Estimated Revenue", f"INR {total_rev:,.2f}"],
            ["Estimated Net Profit", f"INR {total_rev - total_cost:,.2f}"],
        ],
    })

    return {
        "report_type": req.report_type,
        "filters": {
            "farmer_id": req.farmer_id,
            "farm_id": req.farm_id,
            "crop_id": req.crop_id,
            "start_date": str(req.start_date) if req.start_date else None,
            "end_date": str(req.end_date) if req.end_date else None,
        },
        "metrics": {
            "record_count": len(records),
            "total_area_ha": total_area,
            "total_yield_qtl": total_yield,
            "total_cost_inr": total_cost,
            "estimated_revenue_inr": total_rev,
            "estimated_profit_inr": round(total_rev - total_cost, 2),
        },
        "sections": sections,
        "disclaimer": "Estimates are computed from MongoDB records and sample agronomic rates; verify locally before financial decisions.",
    }


def create_report_record(
    db: Database,
    req: ReportGenerateRequest,
    user_id: Optional[int] = None,
) -> Dict[str, Any]:
    summary = build_report_summary(db, req)
    code = f"AGRO-RPT-{uuid.uuid4().hex[:8].upper()}"
    title = req.title or req.report_type.replace("_", " ").title()
    doc = {
        "report_id": next_seq(db, "generated_reports"),
        "report_code": code,
        "report_type": req.report_type,
        "title": title,
        "farmer_id": req.farmer_id,
        "farm_id": req.farm_id,
        "created_by_user_id": user_id,
        "summary_json": json.dumps(summary),
        "created_at": utc_now(),
    }
    db.generated_reports.insert_one(doc)
    return doc


def render_report_pdf(report: Dict[str, Any]) -> bytes:
    """Render a real multi-section PDF document using ReportLab."""
    buffer = BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, title=report["title"])
    styles = getSampleStyleSheet()
    elements = []

    elements.append(Paragraph("<b>AgroDB AI Advisor</b>", styles["Title"]))
    elements.append(Paragraph(f"<b>{report['title']}</b>", styles["Heading2"]))
    created_str = report["created_at"].strftime("%Y-%m-%d %H:%M UTC")
    elements.append(
        Paragraph(
            f"Report ID: {report['report_code']} | Type: {report['report_type']} | Generated: {created_str}",
            styles["Normal"],
        )
    )
    elements.append(Spacer(1, 14))

    summary = json.loads(report["summary_json"])
    for section in summary.get("sections", []):
        elements.append(Paragraph(f"<b>{section['heading']}</b>", styles["Heading3"]))
        rows = [["Field", "Value"]] + [
            [Paragraph(str(k), styles["Normal"]), Paragraph(str(v), styles["Normal"])]
            for k, v in section.get("rows", [])
        ]
        table = Table(rows, colWidths=[180, 320])
        table.setStyle(
            TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#064E3B")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("BACKGROUND", (0, 1), (-1, -1), colors.HexColor("#F8FAFC")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("PADDING", (0, 0), (-1, -1), 6),
            ])
        )
        elements.append(table)
        elements.append(Spacer(1, 12))

    disclaimer = summary.get("disclaimer", "")
    if disclaimer:
        elements.append(Paragraph(f"<i>Note: {disclaimer}</i>", styles["Normal"]))

    doc.build(elements)
    pdf_bytes = buffer.getvalue()
    buffer.close()
    return pdf_bytes
