import base64
import json
import logging
from typing import List, Optional, Tuple

from app.core.config import get_settings
from app.schemas.ai import ChatHistoryMessage, StructuredAdvisoryPayload

logger = logging.getLogger(__name__)


SYSTEM_INSTRUCTION = """You are AgroDB AI Smart Agronomist & Crop Doctor powered by Groq AI, helping Indian farmers, agronomists, and agriculture students.
Rules:
1. Respond in the requested language: 'en' (English), 'hi' (Devanagari Hindi), or 'hinglish' (Hindi written in Roman script mixed with simple agricultural English).
2. Never claim a definitive plant disease diagnosis from insufficient symptoms or unclear photos. State uncertainty clearly and ask clarifying questions (crop stage, leaf pattern, soil moisture, recent sprays).
3. Always provide safe, practical, step-by-step guidance following Indian agricultural best practices (KVK / ICAR guidelines) and emphasize safety precautions before chemical sprays.
4. Return STRICT JSON with keys:
   reply, problem_identification, possible_causes, suggested_treatment, fertilizer_advice, irrigation_advice, prevention_methods, precautions.
"""


def _build_fallback_advisory(
    message: str,
    language: str,
    crop_name: Optional[str],
    has_image: bool,
    reason: str,
) -> Tuple[str, StructuredAdvisoryPayload, str]:
    crop_label = crop_name or ("फसल" if language == "hi" else "crop")
    msg_lower = message.lower()

    if language == "hi":
        if "पीला" in message or "yellow" in msg_lower:
            payload = StructuredAdvisoryPayload(
                problem_identification=f"{crop_label} में पत्तियों का पीलापन (सटीक कारण बिना खेत निरीक्षण के निश्चित नहीं कहा जा सकता)।",
                possible_causes="1) नाइट्रोजन या जस्ता (Zinc) की कमी, 2) अधिक पानी या जलभराव, 3) जड़ गलन या शुरुआती रस चूसक कीट।",
                suggested_treatment="खेत से अतिरिक्त पानी निकालें। पत्तियों व जड़ों की जांच कर नजदीकी KVK या कृषि अधिकारी की पुष्टि के बाद ही जिंक सल्फेट (21%) या उचित उपचार करें।",
                fertilizer_advice="मृदा स्वास्थ्य कार्ड (Soil Health Card) के अनुसार संतुलित NPK दें; बिना जांच के अतिरिक्त यूरिया न डालें।",
                irrigation_advice="हल्की सिंचाई करें और खेत में पानी जमा न होने दें।",
                prevention_methods="बुवाई से पहले बीज उपचार, उचित जल निकासी और संतुलित सूक्ष्म पोषक तत्व प्रबंधन अपनाएं।",
                precautions="बिना सटीक पहचान के रसायनों को आपस में मिलाकर छिड़काव न करें; सुरक्षा उपकरण पहनें।",
            )
        elif "कीड़े" in message or "pest" in msg_lower or "insect" in msg_lower:
            payload = StructuredAdvisoryPayload(
                problem_identification=f"{crop_label} में संभावित कीट प्रकोप (प्रजाति की पुष्टि के लिए पत्तियों के निचले हिस्से और तने की जांच जरूरी है)।",
                possible_causes="माहू (Aphids), सफेद मक्खी, इल्ली (Caterpillar) या रस चूसक कीट मौसम में नमी व तापमान बदलाव के कारण।",
                suggested_treatment="पीले चिपचिपे ट्रैप (Yellow Sticky Traps) लगाएं। शुरुआती अवस्था में नीम तेल (Azadirachtin 1500 ppm) का छिड़काव लाभकारी हो सकता है। अधिक प्रकोप पर KVK की अनुशंसित दवा चुनें।",
                fertilizer_advice="अत्यधिक नाइट्रोजन देने से बचें क्योंकि कोमल पत्तियों पर कीट जल्दी आकर्षित होते हैं।",
                irrigation_advice="संतुलित नमी बनाए रखें; दोपहर की तेज धूप में छिड़काव न करें।",
                prevention_methods="खेत की मेड़ों से खरपतवार हटाएं, फेरोमोन ट्रैप और फसल चक्र अपनाएं।",
                precautions="मधुमक्खियों के समय (फूल अवस्था) में कठोर कीटनाशक से बचें और लेबल निर्देशों का पालन करें।",
            )
        else:
            payload = StructuredAdvisoryPayload(
                problem_identification=f"{crop_label} से संबंधित कृषि प्रश्न (अधिक विवरण या स्पष्ट फोटो मिलने पर सटीक आकलन संभव होगा)।",
                possible_causes="पोषक तत्व असंतुलन, सिंचाई समय का अंतर, मौसम तनाव या प्रारंभिक कीट/रोग लक्षण हो सकते हैं।",
                suggested_treatment="फसल की अवस्था, मिट्टी की नमी और प्रभावित भाग (पत्ती/तना/जड़) की जांच कर स्थानीय कृषि विज्ञान केंद्र (KVK) से मार्गदर्शन लें।",
                fertilizer_advice="फसल के अनुसार अनुशंसित NPK और सूक्ष्म पोषक तत्व विभाजित खुराक में दें।",
                irrigation_advice="क्रांतिक अवस्थाओं (जैसे गेहूं में CRI, फूल और दाना भराव) पर हल्की व समयबद्ध सिंचाई करें।",
                prevention_methods="प्रमाणित बीज, बीज उपचार और नियमित खेत निगरानी अपनाएं।",
                precautions="यह डेमो ऑफ़लाइन सलाह मोड है; कोई भी रासायनिक उपचार विशेषज्ञ पुष्टि के बाद करें।",
            )
        reply = (
            f"**[डेमो सलाह मोड — Groq API कॉन्फ़िगर नहीं है]**\n\n"
            f"**समस्या पहचान:** {payload.problem_identification}\n"
            f"**संभावित कारण:** {payload.possible_causes}\n"
            f"**सुझाया गया उपचार:** {payload.suggested_treatment}\n"
            f"**उर्वरक सलाह:** {payload.fertilizer_advice}\n"
            f"**सिंचाई सलाह:** {payload.irrigation_advice}\n"
            f"**रोकथाम:** {payload.prevention_methods}\n"
            f"**सावधानियाँ:** {payload.precautions}"
        )
    elif language == "hinglish":
        payload = StructuredAdvisoryPayload(
            problem_identification=f"{crop_label} ki samasya ka prarambhik aakalan (exact diagnosis ke liye khet aur pattiyon ki clear details zaroori hain).",
            possible_causes="Nitrogen/Zinc deficiency, zyada pani (waterlogging), ya shuruati pest/fungal stress ho sakta hai.",
            suggested_treatment="Pehle drainage check karein aur affected leaves ki bottom side dekhein. Agar zarurat ho toh Neem oil spray ya KVK agronomist ki salah se targeted treatment karein.",
            fertilizer_advice="Soil Health Card ke hisab se balanced NPK dein; bina check kiye extra Urea na daalein.",
            irrigation_advice="Halki aur timely irrigation rakhein; khet mein pani jama na hone dein.",
            prevention_methods="Certified seeds, seed treatment, aur weekly crop scouting follow karein.",
            precautions="Demo offline fallback mode active hai. Chemical spray se pehle label aur local expert se verify karein.",
        )
        reply = (
            f"**[Demo Fallback Mode — Groq API Configured Nahi Hai]**\n\n"
            f"**Problem Identification:** {payload.problem_identification}\n"
            f"**Possible Causes:** {payload.possible_causes}\n"
            f"**Suggested Treatment:** {payload.suggested_treatment}\n"
            f"**Fertilizer Advice:** {payload.fertilizer_advice}\n"
            f"**Irrigation Advice:** {payload.irrigation_advice}\n"
            f"**Prevention:** {payload.prevention_methods}\n"
            f"**Precautions:** {payload.precautions}"
        )
    else:
        img_note = " An image was attached; live multimodal vision requires a configured GROQ_API_KEY." if has_image else ""
        payload = StructuredAdvisoryPayload(
            problem_identification=f"Preliminary review for {crop_label} based on user query (cannot confirm an exact disease without field inspection or live AI image analysis).{img_note}",
            possible_causes="Potential nutrient deficiency (N, Zn, Fe), irrigation/drainage imbalance, weather stress, or early pest/pathogen pressure.",
            suggested_treatment="Inspect lower leaves, stems, and roots. Correct waterlogging if present, consider Neem-based (Azadirachtin) IPM for mild pests, and consult your nearest KVK before applying fungicides/pesticides.",
            fertilizer_advice="Follow soil-test-based balanced NPK application in split doses rather than excess nitrogen alone.",
            irrigation_advice="Irrigate at critical growth stages with proper drainage to prevent root stress.",
            prevention_methods="Use certified treated seeds, follow crop rotation, and scout weekly for early symptoms.",
            precautions="Safe demo fallback response: configure GROQ_API_KEY in Backend/.env for live Groq AI analysis. Always verify treatments locally.",
        )
        reply = (
            f"**[Demo Fallback Mode — Live Groq API Unavailable]**\n\n"
            f"**Problem Identification:** {payload.problem_identification}\n"
            f"**Possible Causes:** {payload.possible_causes}\n"
            f"**Suggested Treatment:** {payload.suggested_treatment}\n"
            f"**Fertilizer Advice:** {payload.fertilizer_advice}\n"
            f"**Irrigation Advice:** {payload.irrigation_advice}\n"
            f"**Prevention Methods:** {payload.prevention_methods}\n"
            f"**Precautions:** {payload.precautions}"
        )

    return reply, payload, reason


def run_groq_agronomist(
    message: str,
    language: str = "en",
    crop_name: Optional[str] = None,
    history: Optional[List[ChatHistoryMessage]] = None,
    image_bytes: Optional[bytes] = None,
    image_mime_type: Optional[str] = None,
) -> Tuple[str, StructuredAdvisoryPayload, str, str, Optional[str]]:
    """
    Execute agricultural reasoning via Groq AI SDK.
    Returns: (reply_text, structured_advisory, provider_mode, model_name, configuration_notice)
    """
    settings = get_settings()
    has_image = image_bytes is not None and bool(image_mime_type)
    model_name = settings.GROQ_VISION_MODEL if has_image else (settings.GROQ_MODEL or "llama-3.3-70b-versatile")

    if not settings.GROQ_API_KEY.strip():
        notice = (
            "GROQ_API_KEY is not configured in Backend/.env. "
            "Showing safe educational demo fallback instead of a live Groq AI response."
        )
        reply, structured, _ = _build_fallback_advisory(
            message=message,
            language=language,
            crop_name=crop_name,
            has_image=has_image,
            reason=notice,
        )
        return reply, structured, "demo_fallback", model_name, notice

    try:
        from groq import Groq

        client = Groq(api_key=settings.GROQ_API_KEY.strip())

        context_lines = []
        if history:
            for item in history[-6:]:
                context_lines.append(f"{item.role.upper()}: {item.content}")
        history_block = "\n".join(context_lines)

        prompt_text = (
            f"Requested Language: {language}\n"
            f"Crop Context: {crop_name or 'Not specified'}\n"
            f"Conversation History:\n{history_block or 'None'}\n\n"
            f"Farmer/Agronomist Question: {message}\n\n"
            "Respond strictly as JSON with keys: "
            "reply, problem_identification, possible_causes, suggested_treatment, "
            "fertilizer_advice, irrigation_advice, prevention_methods, precautions."
        )

        if has_image and image_bytes and image_mime_type:
            b64 = base64.b64encode(image_bytes).decode("ascii")
            user_content: object = [
                {"type": "text", "text": prompt_text},
                {"type": "image_url", "image_url": {"url": f"data:{image_mime_type};base64,{b64}"}},
            ]
        else:
            user_content = prompt_text

        completion = client.chat.completions.create(
            model=model_name,
            messages=[
                {"role": "system", "content": SYSTEM_INSTRUCTION},
                {"role": "user", "content": user_content},
            ],
            temperature=0.3,
            response_format={"type": "json_object"},
        )

        raw_text = (completion.choices[0].message.content or "").strip()
        data = json.loads(raw_text)

        structured = StructuredAdvisoryPayload(
            problem_identification=str(data.get("problem_identification", "")),
            possible_causes=str(data.get("possible_causes", "")),
            suggested_treatment=str(data.get("suggested_treatment", "")),
            fertilizer_advice=str(data.get("fertilizer_advice", "")),
            irrigation_advice=str(data.get("irrigation_advice", "")),
            prevention_methods=str(data.get("prevention_methods", "")),
            precautions=str(data.get("precautions", "")),
        )
        reply = str(data.get("reply") or structured.suggested_treatment)
        return reply, structured, "groq", model_name, None

    except Exception as exc:
        logger.warning("Groq API call failed; using safe fallback: %s", exc)
        notice = f"Groq API request failed ({type(exc).__name__}). Showing safe fallback guidance."
        reply, structured, _ = _build_fallback_advisory(
            message=message,
            language=language,
            crop_name=crop_name,
            has_image=has_image,
            reason=notice,
        )
        return reply, structured, "demo_fallback", model_name, notice
