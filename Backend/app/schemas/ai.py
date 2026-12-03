from datetime import datetime
from typing import List, Literal, Optional
from pydantic import BaseModel, Field


class ChatHistoryMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class AIChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)
    language: Literal["en", "hi", "hinglish"] = "en"
    farmer_id: Optional[int] = None
    crop_id: Optional[int] = None
    crop_name: Optional[str] = None
    history: List[ChatHistoryMessage] = []
    save_advisory: bool = False


class StructuredAdvisoryPayload(BaseModel):
    problem_identification: str
    possible_causes: str
    suggested_treatment: str
    fertilizer_advice: str
    irrigation_advice: str
    prevention_methods: str
    precautions: str


class AIChatResponse(BaseModel):
    reply: str
    language: str
    provider_mode: Literal["groq", "demo_fallback"]
    model_name: str
    configuration_notice: Optional[str] = None
    structured_advisory: StructuredAdvisoryPayload
    saved_advisory_id: Optional[int] = None


class AIAdvisoryReportRequest(BaseModel):
    farmer_id: Optional[int] = None
    crop_id: Optional[int] = None
    crop_name: Optional[str] = None
    problem_description: str = Field(..., min_length=3, max_length=4000)
    language: Literal["en", "hi", "hinglish"] = "en"


class AIAdvisoryOut(BaseModel):
    advisory_id: int
    farmer_id: Optional[int] = None
    farmer_name: Optional[str] = None
    crop_id: Optional[int] = None
    crop_name: Optional[str] = None
    language: str
    query_text: str
    problem_identification: str
    possible_causes: str
    suggested_treatment: str
    fertilizer_advice: str
    irrigation_advice: str
    prevention_methods: str
    precautions: str
    raw_response: str
    provider_mode: str
    created_at: datetime

    model_config = {"from_attributes": True}
