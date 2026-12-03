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


def _detect_crop_topic(msg_lower: str, crop_name: Optional[str]) -> str:
    if crop_name:
        return crop_name
    checks = [
        ("wheat|gehu|gehun|गेहूं|गेहूँ", "Wheat (गेहूं)"),
        ("paddy|rice|dhan|धान|चावल", "Rice / Paddy (धान)"),
        ("sugarcane|ganna|गन्ना", "Sugarcane (गन्ना)"),
        ("maize|corn|makka|मक्का", "Maize (मक्का)"),
        ("mustard|sarson|सरसों", "Mustard (सरसों)"),
        ("cotton|kapas|कपास", "Cotton (कपास)"),
        ("potato|aloo|आलू", "Potato (आलू)"),
        ("chickpea|gram|chana|चना", "Chickpea (चना)"),
        ("millet|bajra|बाजरा", "Pearl Millet (बाजरा)"),
        ("groundnut|peanut|mungfali|मूंगफली", "Groundnut (मूंगफली)"),
        ("soybean|soya|सोयाबीन", "Soybean (सोयाबीन)"),
    ]
    import re
    for rx, label in checks:
        if re.search(rx, msg_lower):
            return label
    return ""


def _build_fallback_advisory(
    message: str,
    language: str,
    crop_name: Optional[str],
    has_image: bool,
    reason: str,
) -> Tuple[str, StructuredAdvisoryPayload, str]:
    import re
    msg_lower = message.lower()
    detected_crop = _detect_crop_topic(msg_lower, crop_name)
    crop_label = detected_crop or ("फसल" if language == "hi" else "crop")

    is_yellow = bool(re.search(r"पीला|yellow|rust|peel|chlorosis", msg_lower))
    is_pest = bool(re.search(r"कीड़े|कीट|pest|insect|borer|aphid|माहू|इल्ली|सुंडी|whitefly|keede", msg_lower))
    is_fert = bool(re.search(r"खाद|उर्वरक|fertilizer|npk|urea|dap|यूरिया|पोटाश|yield|पैदावार|khad", msg_lower))
    is_water = bool(re.search(r"पानी|सिंचाई|water|irrigation|drip|sprinkler|sinchai", msg_lower))
    is_blight = bool(re.search(r"blight|झुलसा|dhabba|धब्बा|fungus|galन|rot", msg_lower))

    if language == "hi":
        if is_yellow:
            payload = StructuredAdvisoryPayload(
                problem_identification=f"{crop_label} में पत्तियों का पीलापन / रतुआ लक्षण (खेत निरीक्षण या नजदीकी फोटो से अंतिम पुष्टि करें)।",
                possible_causes="1) नाइट्रोजन या जिंक (Zinc) की कमी, 2) अधिक सिंचाई / जलभराव, 3) गेहूं में पीला रतुआ (Yellow Rust) फफूंद।",
                suggested_treatment="अतिरिक्त पानी निकालें। 2% यूरिया (20 ग्राम/लीटर) + जिंक सल्फेट (5 ग्राम/लीटर) का छिड़काव करें। यदि पत्तियों पर पीली धारियां झड़ें तो Propiconazole 25% EC (1 मिली/लीटर) का स्प्रे KVK सलाह से करें।",
                fertilizer_advice="मृदा परीक्षण के अनुसार विभाजित खुराक में NPK (गेहूं के लिए 120:60:40 किग्रा/हेक्टेयर) दें।",
                irrigation_advice="खेत में पानी न भरने दें; हल्की और समयबद्ध सिंचाई करें।",
                prevention_methods="रोग-रोधी किस्में (जैसे HD-3226, DBW-187), बीज उपचार और मेड़ों की जल निकासी अपनाएं।",
                precautions="फफूंदनाशी छिड़काव के समय मास्क व दस्ताने पहनें और सुबह/शाम ठंडे समय में स्प्रे करें।",
            )
        elif is_pest:
            payload = StructuredAdvisoryPayload(
                problem_identification=f"{crop_label} में कीट / रस चूसक प्रकोप (माहू, सफेद मक्खी या तना छेदक की जांच करें)।",
                possible_causes="नमी और तापमान में उतार-चढ़ाव से माहू (Aphids), सफेद मक्खी, या तना छेदक/इल्ली का बढ़ना।",
                suggested_treatment="प्रति एकड़ 6-8 पीले चिपचिपे ट्रैप लगाएं। शुरुआती स्तर पर नीम तेल (Azadirachtin 1500 ppm @ 3-5 मिली/लीटर) का छिड़काव करें। गंभीर प्रकोप पर KVK द्वारा अनुशंसित Imidacloprid 17.8% SL (0.5 मिली/लीटर) या Chlorantraniliprole का उपयोग करें।",
                fertilizer_advice="अतिरिक्त यूरिया न डालें; अधिक कोमल हरियाली कीटों को आकर्षित करती है।",
                irrigation_advice="संतुलित नमी रखें और तेज धूप में कोई भी छिड़काव न करें।",
                prevention_methods="खेत की मेड़ों से खरपतवार साफ रखें, फेरोमोन ट्रैप लगाएं और फसल चक्र अपनाएं।",
                precautions="फूल आने की अवस्था में शाम के समय ही स्प्रे करें ताकि मधुमक्खियों को नुकसान न हो।",
            )
        elif is_fert:
            payload = StructuredAdvisoryPayload(
                problem_identification=f"{crop_label} के लिए संतुलित उर्वरक (NPK) एवं पैदावार बढ़ाने की योजना।",
                possible_causes="असंतुलित यूरिया प्रयोग या फास्फोरस/पोटाश व सूक्ष्म पोषक तत्वों की कमी से पैदावार घटती है।",
                suggested_treatment="बुवाई के समय पूरा फास्फोरस (DAP) और पोटाश (MOP) तथा 50% नाइट्रोजन (Urea) दें। शेष नाइट्रोजन 21-25 दिन (CRI) और 45 दिन पर टॉप-ड्रेसिंग में दें।",
                fertilizer_advice="NPK कैलकुलेटर में अपना रकबा डालें — यह DAP से मिलने वाली नाइट्रोजन घटाकर सटीक Urea + DAP + MOP बोरियां बताता है।",
                irrigation_advice="टॉप-ड्रेसिंग हमेशा हल्की सिंचाई के बाद या पहले नमी वाली मिट्टी में करें।",
                prevention_methods="हर 2 साल में मृदा स्वास्थ्य कार्ड जांच और 5 टन/हेक्टेयर सड़ी गोबर की खाद (FYM) डालें।",
                precautions="अधिक मात्रा में यूरिया एक साथ न डालें; इससे पौधे गिरने (lodging) और कीट का खतरा बढ़ता है।",
            )
        elif is_water:
            payload = StructuredAdvisoryPayload(
                problem_identification=f"{crop_label} के लिए स्मार्ट सिंचाई और जल बचत प्रबंधन।",
                possible_causes="फ्लड सिंचाई (60% दक्षता) से लगभग 40% पानी वाष्पीकरण व रिसाव में व्यर्थ होता है।",
                suggested_treatment="स्प्रिंकलर (75% दक्षता) या ड्रिप माइक्रो-सिंचाई (90% दक्षता) अपनाकर 20-33% तक पानी और बिजली बचाएं।",
                fertilizer_advice="ड्रिप सिस्टम में पानी में घुलनशील NPK (19:19:19) फर्टिगेशन से देने पर 25% अधिक लाभ मिलता है।",
                irrigation_advice="क्रांतिक अवस्थाओं (अंकुरण, कल्ले निकलना, फूल और दाना भराव) पर सिंचाई कभी न चूकें।",
                prevention_methods="खेत समतलीकरण (Laser Land Leveling) और पलवार (Mulching) से नमी सुरक्षित रखें।",
                precautions="भरी दोपहर की बजाय सुबह या शाम सिंचाई करें ताकि वाष्पीकरण हानि कम हो।",
            )
        elif is_blight:
            payload = StructuredAdvisoryPayload(
                problem_identification=f"{crop_label} में झुलसा (Blight) या पत्ती धब्बा फफूंद संक्रमण के लक्षण।",
                possible_causes="कोहरे, अधिक नमी (>80%) और ठंडे मौसम में Phytophthora या Alternaria फफूंद तेजी से फैलता है।",
                suggested_treatment="प्रारंभिक रोकथाम के लिए Mancozeb 75% WP (2.5 ग्राम/लीटर) का छिड़काव करें। लक्षण बढ़ने पर Cymoxanil 8% + Mancozeb 64% WP (2.5 ग्राम/लीटर) KVK परामर्श से दें।",
                fertilizer_advice="पोटाश की संतुलित मात्रा पौधों की रोग प्रतिरोधक क्षमता बढ़ाती है।",
                irrigation_advice="कोहरे वाले दिनों में शाम को सिंचाई या ओवरहेड स्प्रिंकलर रोक दें।",
                prevention_methods="रोगमुक्त प्रमाणित बीज, कार्बेन्डाजिम/ट्राइकोडर्मा बीज उपचार और फसल अवशेष नष्ट करें।",
                precautions="रोगग्रस्त पत्तियों को तोड़कर खेत से बाहर नष्ट करें।",
            )
        else:
            payload = StructuredAdvisoryPayload(
                problem_identification=f"{crop_label} कृषि सलाह — आपका प्रश्न: '{message[:100]}'",
                possible_causes="फसल अवस्था, मिट्टी की नमी, पोषक तत्व (N-P-K / जिंक) या मौसमी कीट-रोग प्रभाव हो सकता है।",
                suggested_treatment="सटीक निदान के लिए पत्तियों का रंग, पौधे की उम्र और सिंचाई स्थिति देखें। Crop Advisor में अपनी मिट्टी व रकबा चुनकर सटीक NPK, बीज व सिंचाई प्लान भी देखें।",
                fertilizer_advice="अनुशंसित NPK की विभाजित खुराक और आवश्यकतानुसार जिंक/सल्फर दें।",
                irrigation_advice="क्रांतिक वृद्धि चरणों में हल्की सिंचाई करें और जलभराव से बचें।",
                prevention_methods="प्रमाणित बीज, ट्राइकोडर्मा (5 ग्राम/किग्रा) बीज उपचार और साप्ताहिक खेत निरीक्षण अपनाएं।",
                precautions="लाइव AI विज़न विश्लेषण के लिए Backend/.env में GROQ_API_KEY जोड़ें।",
            )
        reply = (
            f"**समस्या पहचान:** {payload.problem_identification}\n"
            f"**संभावित कारण:** {payload.possible_causes}\n"
            f"**सुझाया गया उपचार:** {payload.suggested_treatment}\n"
            f"**उर्वरक सलाह:** {payload.fertilizer_advice}\n"
            f"**सिंचाई सलाह:** {payload.irrigation_advice}\n"
            f"**रोकथाम:** {payload.prevention_methods}\n"
            f"**सावधानियाँ:** {payload.precautions}"
        )
    elif language == "hinglish":
        if is_yellow:
            payload = StructuredAdvisoryPayload(
                problem_identification=f"{crop_label} mein pattiyon ka peela-pan / rust symptom.",
                possible_causes="Nitrogen ya Zinc ki kami, khet mein paani rukna, ya Yellow Rust fungus.",
                suggested_treatment="Extra paani nikaalein. 2% Urea (20g/L) + Zinc Sulphate (5g/L) ka spray karein. Agar peeli dhariyan dikhein to KVK advice se Propiconazole 25% EC (1 ml/L) spray karein.",
                fertilizer_advice="Soil Health Card ke hisab se balanced NPK split doses mein dein.",
                irrigation_advice="Halki aur timely sinchai rakhein; waterlogging bilkul na hone dein.",
                prevention_methods="Disease-resistant seeds aur beej upchar (seed treatment) apnayein.",
                precautions="Spray hamesha subah ya shaam ko karein aur mask/gloves pehnein.",
            )
        elif is_pest:
            payload = StructuredAdvisoryPayload(
                problem_identification=f"{crop_label} mein keet (aphids, whitefly, ya stem borer) ka sanket.",
                possible_causes="Nami aur temperature badlav se sucking pests ya caterpillar badhte hain.",
                suggested_treatment="Yellow sticky traps (6-8/acre) lagayein aur Neem oil (1500 ppm @ 4 ml/L) spray karein. Zyada attack par KVK recommended insecticide use karein.",
                fertilizer_advice="Extra Urea na daalein kyunki soft leaves pests ko attract karti hain.",
                irrigation_advice="Balanced moisture rakhein aur tez dhoop mein spray na karein.",
                prevention_methods="Medon se kharpatwar hatayein aur pheromone traps use karein.",
                precautions="Flowering stage mein madhumakkhi bachane ke liye shaam ko spray karein.",
            )
        else:
            payload = StructuredAdvisoryPayload(
                problem_identification=f"{crop_label} ke liye Krishi Salah — Query: '{message[:100]}'",
                possible_causes="Nutrient (NPK/Zinc) kami, irrigation gap, ya seasonal weather/pest stress ho sakta hai.",
                suggested_treatment="Khet ki mitti ki nami aur pattiyon ke nichle hisse ki jaanch karein. AgroDB ke NPK, Seed aur Water Calculators se exact matra check karein.",
                fertilizer_advice="Split doses mein balanced NPK dein; sirf Urea par depend na rahein.",
                irrigation_advice="Critical stages par Drip (90% eff.) ya Sprinkler (75% eff.) se sinchai karein.",
                prevention_methods="Certified seeds, Trichoderma seed treatment (5g/kg) aur weekly scouting follow karein.",
                precautions="Live Groq AI deep vision ke liye Backend/.env mein GROQ_API_KEY set kar sakte hain.",
            )
        reply = (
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
        if is_yellow:
            payload = StructuredAdvisoryPayload(
                problem_identification=f"Leaf yellowing / chlorosis or rust risk in {crop_label}.{img_note}",
                possible_causes="Nitrogen or Zinc deficiency, root waterlogging, or Stripe/Yellow Rust fungus.",
                suggested_treatment="Drain excess standing water. Apply a foliar spray of 2% Urea (20 g/L) + Zinc Sulphate (5 g/L). If yellow powdery stripes appear, consult KVK for Propiconazole 25% EC (1 ml/L).",
                fertilizer_advice="Apply split-dose NPK as per soil test rather than excess single-dose nitrogen.",
                irrigation_advice="Provide light scheduled irrigation only at critical stages and prevent waterlogging.",
                prevention_methods="Select rust-resistant varieties, treat seeds before sowing, and ensure field drainage.",
                precautions="Wear protective gear while spraying and avoid spraying during peak afternoon heat.",
            )
        elif is_pest:
            payload = StructuredAdvisoryPayload(
                problem_identification=f"Potential insect/pest pressure in {crop_label}.{img_note}",
                possible_causes="Warm humid conditions favoring aphids, whiteflies, leaf folders, or borers.",
                suggested_treatment="Install 6–8 yellow sticky traps/acre. Start with Neem oil (Azadirachtin 1500 ppm @ 3–5 ml/L). If threshold is exceeded, apply KVK-approved targeted insecticide.",
                fertilizer_advice="Avoid excess nitrogen top-dressing which encourages succulent pest-prone growth.",
                irrigation_advice="Maintain moderate soil moisture and spray during calm morning/evening hours.",
                prevention_methods="Keep field bunds weed-free, install pheromone traps, and rotate crops.",
                precautions="Protect pollinators by avoiding harsh sprays during flowering.",
            )
        elif is_fert:
            payload = StructuredAdvisoryPayload(
                problem_identification=f"Balanced NPK & yield optimization advisory for {crop_label}.{img_note}",
                possible_causes="Unbalanced Urea usage or Phosphorus/Potassium/micronutrient gaps.",
                suggested_treatment="Apply full P (DAP) and K (MOP) with 50% N as basal dose, and split remaining N across vegetative and pre-flowering stages. Use AgroDB's NPK Calculator for exact 50 kg bag counts.",
                fertilizer_advice="Subtract DAP-supplied Nitrogen (18%) before calculating Urea (46% N) to avoid over-application.",
                irrigation_advice="Follow top-dressing with light irrigation for optimal root uptake.",
                prevention_methods="Conduct soil testing every 2 years and incorporate organic FYM/compost.",
                precautions="Excess nitrogen increases lodging and fungal susceptibility.",
            )
        elif is_water:
            payload = StructuredAdvisoryPayload(
                problem_identification=f"Precision irrigation & water conservation guidance for {crop_label}.{img_note}",
                possible_causes="Conventional flood irrigation (60% efficiency) loses up to 40% water to runoff and deep percolation.",
                suggested_treatment="Adopt Sprinkler (75% efficiency) or Drip Micro-Irrigation (90% efficiency) to cut gross water demand by 20–33%.",
                fertilizer_advice="Use water-soluble NPK fertigation with drip systems to boost nutrient use efficiency.",
                irrigation_advice="Prioritize moisture at CRI/tillering, flowering, and grain/pod filling stages.",
                prevention_methods="Use laser land leveling and crop residue mulching to reduce soil evaporation.",
                precautions="Irrigate early morning or evening to minimize evaporation losses.",
            )
        else:
            payload = StructuredAdvisoryPayload(
                problem_identification=f"Agronomic advisory for {crop_label}: '{message[:100]}'.{img_note}",
                possible_causes="Potential nutrient imbalance (N, P, K, Zn), irrigation timing gap, weather stress, or early pest/pathogen pressure.",
                suggested_treatment="Inspect lower leaves, stems, and root zone moisture. Use AgroDB's Smart Crop Advisor & Calculators for exact seed, NPK, and water budgets, and consult your nearest KVK for chemical doses.",
                fertilizer_advice="Follow soil-test-based balanced NPK application in split doses.",
                irrigation_advice="Irrigate at critical growth stages with proper drainage.",
                prevention_methods="Use certified treated seeds, follow crop rotation, and scout weekly.",
                precautions="Configure GROQ_API_KEY in Backend/.env for live Groq LLM + vision diagnosis.",
            )
        reply = (
            f"**Problem Identification:** {payload.problem_identification}\n"
            f"**Possible Causes:** {payload.possible_causes}\n"
            f"**Suggested Treatment:** {payload.suggested_treatment}\n"
            f"**Fertilizer Advice:** {payload.fertilizer_advice}\n"
            f"**Irrigation Advice:** {payload.irrigation_advice}\n"
            f"**Prevention Methods:** {payload.prevention_methods}\n"
            f"**Precautions:** {payload.precautions}"
        )

    return reply, payload, reason


def transcribe_audio_with_groq(
    audio_bytes: bytes,
    filename: str = "voice.webm",
    language: str = "hi",
) -> Tuple[Optional[str], str, Optional[str]]:
    """Transcribe recorded audio using Groq Whisper when GROQ_API_KEY is configured."""
    settings = get_settings()
    if not settings.GROQ_API_KEY.strip():
        return (
            None,
            "unavailable",
            "Server-side audio transcription requires GROQ_API_KEY in Backend/.env. Use Chrome/Edge Web Speech mic or type your query.",
        )
    try:
        from groq import Groq

        client = Groq(api_key=settings.GROQ_API_KEY.strip())
        lang_code = "hi" if language == "hi" else "en"
        transcription = client.audio.transcriptions.create(
            file=(filename, audio_bytes),
            model="whisper-large-v3-turbo",
            language=lang_code,
            response_format="json",
        )
        text = getattr(transcription, "text", None) or (transcription.get("text") if isinstance(transcription, dict) else "")
        return (str(text).strip(), "groq_whisper", None)
    except Exception as exc:
        logger.warning("Groq Whisper transcription failed: %s", exc)
        return None, "error", f"Audio transcription failed ({type(exc).__name__})."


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
