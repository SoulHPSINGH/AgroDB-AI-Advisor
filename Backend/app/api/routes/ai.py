from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from pymongo.database import Database

from app.api.deps import get_current_user
from app.core.database import get_db, next_seq, utc_now
from app.schemas.ai import (
    AIAdvisoryOut,
    AIAdvisoryReportRequest,
    AIChatRequest,
    AIChatResponse,
)
from app.services.groq_service import run_groq_agronomist, transcribe_audio_with_groq

router = APIRouter(prefix="/api/ai", tags=["Groq AI Agronomist"])


def _advisory_to_out(adv: Dict[str, Any], db: Database) -> AIAdvisoryOut:
    farmer = db.farmers.find_one({"farmer_id": adv["farmer_id"]}) if adv.get("farmer_id") else None
    crop = db.crops.find_one({"crop_id": adv["crop_id"]}) if adv.get("crop_id") else None
    return AIAdvisoryOut(
        advisory_id=adv["advisory_id"],
        farmer_id=adv.get("farmer_id"),
        farmer_name=farmer["farmer_name"] if farmer else None,
        crop_id=adv.get("crop_id"),
        crop_name=crop["crop_name"] if crop else None,
        language=adv["language"],
        query_text=adv["query_text"],
        problem_identification=adv["problem_identification"],
        possible_causes=adv["possible_causes"],
        suggested_treatment=adv["suggested_treatment"],
        fertilizer_advice=adv["fertilizer_advice"],
        irrigation_advice=adv["irrigation_advice"],
        prevention_methods=adv["prevention_methods"],
        precautions=adv["precautions"],
        raw_response=adv["raw_response"],
        provider_mode=adv["provider_mode"],
        created_at=adv["created_at"],
    )


@router.post("/chat", response_model=AIChatResponse)
def ai_chat(
    payload: AIChatRequest,
    db: Database = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    crop_name = payload.crop_name
    if payload.crop_id and not crop_name:
        crop = db.crops.find_one({"crop_id": payload.crop_id})
        if crop:
            crop_name = crop["crop_name"]

    reply, structured, provider_mode, model_name, notice = run_groq_agronomist(
        message=payload.message,
        language=payload.language,
        crop_name=crop_name,
        history=payload.history,
    )

    saved_id = None
    if payload.save_advisory:
        adv_id = next_seq(db, "ai_advisories")
        db.ai_advisories.insert_one({
            "advisory_id": adv_id,
            "user_id": current_user["user_id"],
            "farmer_id": payload.farmer_id,
            "crop_id": payload.crop_id,
            "language": payload.language,
            "query_text": payload.message,
            "problem_identification": structured.problem_identification,
            "possible_causes": structured.possible_causes,
            "suggested_treatment": structured.suggested_treatment,
            "fertilizer_advice": structured.fertilizer_advice,
            "irrigation_advice": structured.irrigation_advice,
            "prevention_methods": structured.prevention_methods,
            "precautions": structured.precautions,
            "raw_response": reply,
            "provider_mode": provider_mode,
            "created_at": utc_now(),
        })
        saved_id = adv_id

    return AIChatResponse(
        reply=reply,
        language=payload.language,
        provider_mode=provider_mode,  # type: ignore[arg-type]
        model_name=model_name,
        configuration_notice=notice,
        structured_advisory=structured,
        saved_advisory_id=saved_id,
    )


@router.post("/crop-diagnosis", response_model=AIChatResponse)
async def crop_diagnosis(
    message: str = Form(default="Please analyze this crop symptom / image."),
    language: str = Form(default="en"),
    crop_name: Optional[str] = Form(default=None),
    farmer_id: Optional[int] = Form(default=None),
    crop_id: Optional[int] = Form(default=None),
    save_advisory: bool = Form(default=True),
    image: Optional[UploadFile] = File(default=None),
    db: Database = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    img_bytes = await image.read() if image else None
    img_mime = image.content_type if image else None

    reply, structured, provider_mode, model_name, notice = run_groq_agronomist(
        message=message,
        language=language,
        crop_name=crop_name,
        image_bytes=img_bytes,
        image_mime_type=img_mime,
    )

    saved_id = None
    if save_advisory:
        adv_id = next_seq(db, "ai_advisories")
        db.ai_advisories.insert_one({
            "advisory_id": adv_id,
            "user_id": current_user["user_id"],
            "farmer_id": farmer_id,
            "crop_id": crop_id,
            "language": language,
            "query_text": message,
            "problem_identification": structured.problem_identification,
            "possible_causes": structured.possible_causes,
            "suggested_treatment": structured.suggested_treatment,
            "fertilizer_advice": structured.fertilizer_advice,
            "irrigation_advice": structured.irrigation_advice,
            "prevention_methods": structured.prevention_methods,
            "precautions": structured.precautions,
            "raw_response": reply,
            "provider_mode": provider_mode,
            "created_at": utc_now(),
        })
        saved_id = adv_id

    return AIChatResponse(
        reply=reply,
        language=language,
        provider_mode=provider_mode,  # type: ignore[arg-type]
        model_name=model_name,
        configuration_notice=notice,
        structured_advisory=structured,
        saved_advisory_id=saved_id,
    )


@router.post("/advisory-report", response_model=AIAdvisoryOut, status_code=status.HTTP_201_CREATED)
def generate_ai_advisory_report(
    payload: AIAdvisoryReportRequest,
    db: Database = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    crop_name = payload.crop_name
    if payload.crop_id and not crop_name:
        crop = db.crops.find_one({"crop_id": payload.crop_id})
        if crop:
            crop_name = crop["crop_name"]

    reply, structured, provider_mode, _model_name, _notice = run_groq_agronomist(
        message=payload.problem_description,
        language=payload.language,
        crop_name=crop_name,
    )

    adv_doc = {
        "advisory_id": next_seq(db, "ai_advisories"),
        "user_id": current_user["user_id"],
        "farmer_id": payload.farmer_id,
        "crop_id": payload.crop_id,
        "language": payload.language,
        "query_text": payload.problem_description,
        "problem_identification": structured.problem_identification,
        "possible_causes": structured.possible_causes,
        "suggested_treatment": structured.suggested_treatment,
        "fertilizer_advice": structured.fertilizer_advice,
        "irrigation_advice": structured.irrigation_advice,
        "prevention_methods": structured.prevention_methods,
        "precautions": structured.precautions,
        "raw_response": reply,
        "provider_mode": provider_mode,
        "created_at": utc_now(),
    }
    db.ai_advisories.insert_one(adv_doc)
    return _advisory_to_out(adv_doc, db)


@router.post("/transcribe")
async def transcribe_voice(
    language: str = Form(default="hi"),
    audio: UploadFile = File(...),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    audio_bytes = await audio.read()
    text, mode, notice = transcribe_audio_with_groq(
        audio_bytes=audio_bytes,
        filename=audio.filename or "voice.webm",
        language=language,
    )
    return {
        "text": text or "",
        "provider_mode": mode,
        "notice": notice,
    }


@router.get("/advisories", response_model=List[AIAdvisoryOut])
def list_advisories(
    farmer_id: Optional[int] = Query(default=None),
    limit: int = Query(default=25, ge=1, le=100),
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    q: Dict[str, Any] = {"farmer_id": farmer_id} if farmer_id is not None else {}
    items = list(db.ai_advisories.find(q).sort("advisory_id", -1).limit(limit))
    return [_advisory_to_out(a, db) for a in items]


@router.get("/advisories/{advisory_id}", response_model=AIAdvisoryOut)
def get_advisory(
    advisory_id: int,
    db: Database = Depends(get_db),
    _user: Dict[str, Any] = Depends(get_current_user),
):
    adv = db.ai_advisories.find_one({"advisory_id": advisory_id})
    if not adv:
        raise HTTPException(status_code=404, detail="AI Advisory not found.")
    return _advisory_to_out(adv, db)
