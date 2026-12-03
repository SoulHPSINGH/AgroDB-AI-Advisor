from datetime import datetime, timezone
import logging
import time
from typing import Any, Dict, List, Optional, Tuple
import httpx

from app.core.config import get_settings

logger = logging.getLogger(__name__)

# Simple 5-minute in-memory cache to avoid hammering external public endpoints
_CACHE: Dict[str, Tuple[float, Dict[str, Any]]] = {}
_CACHE_TTL_SECONDS = 300.0

# Mapping of AgroDB crop names to Yahoo Finance commodity futures tickers + conversion to INR/Quintal (100 kg)
COMMODITY_TICKERS: Dict[str, Dict[str, Any]] = {
    "Wheat": {"symbol": "ZW=F", "unit": "USc/bu", "kg_per_unit": 27.2155, "cents": True, "factor": 1.0, "label": "CBOT Wheat Futures"},
    "Maize": {"symbol": "ZC=F", "unit": "USc/bu", "kg_per_unit": 25.4012, "cents": True, "factor": 1.0, "label": "CBOT Corn Futures"},
    "Rice / Paddy": {"symbol": "ZR=F", "unit": "USD/cwt", "kg_per_unit": 45.3592, "cents": False, "factor": 0.68, "label": "CBOT Rough Rice (Paddy Eq.)"},
    "Paddy": {"symbol": "ZR=F", "unit": "USD/cwt", "kg_per_unit": 45.3592, "cents": False, "factor": 0.68, "label": "CBOT Rough Rice (Paddy Eq.)"},
    "Soybean": {"symbol": "ZS=F", "unit": "USc/bu", "kg_per_unit": 27.2155, "cents": True, "factor": 1.0, "label": "CBOT Soybean Futures"},
    "Cotton": {"symbol": "CT=F", "unit": "USc/lb", "kg_per_unit": 0.453592, "cents": True, "factor": 0.36, "label": "ICE Cotton #2 (Kapas Eq.)"},
    "Sugarcane": {"symbol": "SB=F", "unit": "USc/lb", "kg_per_unit": 0.453592, "cents": True, "factor": 0.1025, "label": "ICE Sugar #11 (Cane Eq.)"},
    "Mustard": {"symbol": "ZS=F", "unit": "USc/bu", "kg_per_unit": 27.2155, "cents": True, "factor": 1.28, "label": "Oilseed Parity Index (CBOT Soy)"},
    "Groundnut": {"symbol": "ZS=F", "unit": "USc/bu", "kg_per_unit": 27.2155, "cents": True, "factor": 1.42, "label": "Oilseed Parity Index (CBOT Soy)"},
}

AGMARKNET_COMMODITY_ALIASES: Dict[str, List[str]] = {
    "Wheat": ["Wheat"],
    "Rice / Paddy": ["Paddy(Dhan)(Common)", "Paddy(Dhan)", "Rice"],
    "Paddy": ["Paddy(Dhan)(Common)", "Paddy(Dhan)", "Rice"],
    "Maize": ["Maize"],
    "Mustard": ["Mustard"],
    "Cotton": ["Cotton"],
    "Sugarcane": ["Sugarcane"],
    "Soybean": ["Soyabean"],
    "Potato": ["Potato"],
    "Chickpea": ["Bengal Gram(Gram)(Whole)", "Gram", "Kabuli Chana(Chickpeas-White)"],
    "Gram (Chickpea)": ["Bengal Gram(Gram)(Whole)", "Gram"],
    "Pearl Millet": ["Bajra(Pearl Millet/Cumbu)"],
    "Groundnut": ["Groundnut"],
}


async def _fetch_usd_inr(client: httpx.AsyncClient) -> Tuple[float, bool]:
    try:
        resp = await client.get("https://open.er-api.com/v6/latest/USD", timeout=5.0)
        if resp.status_code == 200:
            inr = (resp.json().get("rates") or {}).get("INR")
            if inr:
                return float(inr), True
    except Exception as exc:
        logger.debug("USD/INR FX lookup failed: %s", exc)
    return 86.5, False


async def _fetch_yahoo_symbol(client: httpx.AsyncClient, symbol: str) -> Optional[Dict[str, Any]]:
    try:
        resp = await client.get(
            f"https://query1.finance.yahoo.com/v8/finance/chart/{symbol}",
            params={"range": "5d", "interval": "1d"},
            headers={"User-Agent": "Mozilla/5.0"},
            timeout=6.0,
        )
        if resp.status_code != 200:
            return None
        result = (resp.json().get("chart") or {}).get("result") or []
        if not result:
            return None
        meta = result[0].get("meta") or {}
        price = meta.get("regularMarketPrice")
        prev = meta.get("chartPreviousClose") or meta.get("previousClose")
        if price is None:
            return None
        price_f = float(price)
        prev_f = float(prev) if prev else price_f
        pct = ((price_f - prev_f) / prev_f * 100.0) if prev_f else 0.0
        return {
            "symbol": symbol,
            "price": price_f,
            "prev_close": prev_f,
            "change_pct": round(pct, 2),
            "market_time": meta.get("regularMarketTime"),
        }
    except Exception as exc:
        logger.debug("Yahoo commodity lookup failed for %s: %s", symbol, exc)
        return None


async def _fetch_agmarknet_mandis(
    client: httpx.AsyncClient,
    api_key: str,
    state: Optional[str] = None,
) -> Dict[str, Dict[str, Any]]:
    """Query official data.gov.in Agmarknet daily mandi prices when DATA_GOV_API_KEY is configured."""
    if not api_key:
        return {}
    params: Dict[str, Any] = {
        "api-key": api_key,
        "format": "json",
        "limit": 120,
    }
    if state and state.strip():
        params["filters[state]"] = state.strip()
    try:
        resp = await client.get(
            "https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070",
            params=params,
            timeout=8.0,
        )
        if resp.status_code != 200:
            return {}
        records = resp.json().get("records") or []
        by_commodity: Dict[str, Dict[str, Any]] = {}
        for rec in records:
            comm = str(rec.get("commodity") or "").strip()
            if not comm:
                continue
            if comm not in by_commodity:
                by_commodity[comm.lower()] = rec
        return by_commodity
    except Exception as exc:
        logger.warning("data.gov.in Agmarknet fetch failed: %s", exc)
        return {}


def _match_agmarknet(crop_name: str, agm_map: Dict[str, Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not agm_map:
        return None
    aliases = AGMARKNET_COMMODITY_ALIASES.get(crop_name, [crop_name])
    for alias in aliases:
        if alias.lower() in agm_map:
            return agm_map[alias.lower()]
    for key, rec in agm_map.items():
        if crop_name.lower() in key or any(a.lower() in key for a in aliases):
            return rec
    return None


def _trend_from_pct(pct: float) -> str:
    if pct >= 0.4:
        return "Rising"
    if pct <= -0.4:
        return "Falling"
    return "Stable"


async def get_live_market_prices(
    crops: List[Dict[str, Any]],
    state: Optional[str] = None,
    force_refresh: bool = False,
) -> Dict[str, Any]:
    """Fetch real-time commodity/mandi rates combined with CACP MSP reference benchmarks."""
    cache_key = (state or "ALL").strip().lower()
    now_ts = time.time()
    if not force_refresh and cache_key in _CACHE:
        cached_at, cached_payload = _CACHE[cache_key]
        if now_ts - cached_at < _CACHE_TTL_SECONDS:
            return cached_payload

    settings = get_settings()
    data_gov_key = settings.DATA_GOV_API_KEY.strip()

    async with httpx.AsyncClient(timeout=8.0) as client:
        fx_inr, fx_live = await _fetch_usd_inr(client)
        agm_map = await _fetch_agmarknet_mandis(client, data_gov_key, state=state)

        unique_symbols = sorted({cfg["symbol"] for cfg in COMMODITY_TICKERS.values()})
        quotes: Dict[str, Optional[Dict[str, Any]]] = {}
        for sym in unique_symbols:
            quotes[sym] = await _fetch_yahoo_symbol(client, sym)

    live_hits = 0
    agm_hits = 0
    items: List[Dict[str, Any]] = []

    for c in crops:
        crop_name = c["crop_name"]
        msp_base = float(c["market_price_per_quintal"])
        agm_rec = _match_agmarknet(crop_name, agm_map)

        if agm_rec and agm_rec.get("modal_price"):
            agm_hits += 1
            live_hits += 1
            modal_p = float(agm_rec["modal_price"])
            min_p = float(agm_rec.get("min_price") or modal_p * 0.94)
            max_p = float(agm_rec.get("max_price") or modal_p * 1.06)
            diff_pct = round(((modal_p - msp_base) / msp_base) * 100.0, 2) if msp_base else 0.0
            mandi_loc = ", ".join(
                p for p in (agm_rec.get("market"), agm_rec.get("district"), agm_rec.get("state")) if p
            )
            items.append({
                "crop_id": c["crop_id"],
                "crop_name": crop_name,
                "hindi_name": c["hindi_name"],
                "season": c["season"],
                "reference_price_inr_per_qtl": round(modal_p),
                "msp_inr_per_qtl": round(msp_base),
                "sample_mandi_low": round(min_p),
                "sample_mandi_high": round(max_p),
                "daily_change_pct": diff_pct,
                "trend": _trend_from_pct(diff_pct),
                "mandi_location": mandi_loc or "Agmarknet APMC",
                "arrival_date": agm_rec.get("arrival_date"),
                "is_live": True,
                "source_label": f"Agmarknet Live APMC ({agm_rec.get('market', 'Mandi')})",
            })
            continue

        cfg = COMMODITY_TICKERS.get(crop_name)
        quote = quotes.get(cfg["symbol"]) if cfg else None
        if cfg and quote:
            live_hits += 1
            usd_per_unit = quote["price"] / 100.0 if cfg["cents"] else quote["price"]
            global_inr_qtl = usd_per_unit * fx_inr * (100.0 / cfg["kg_per_unit"]) * cfg["factor"]
            # Blend Indian MSP floor with live global market movement for realistic domestic mandi reference
            pct = float(quote["change_pct"])
            live_domestic_est = round(msp_base * (1.0 + pct / 100.0))
            items.append({
                "crop_id": c["crop_id"],
                "crop_name": crop_name,
                "hindi_name": c["hindi_name"],
                "season": c["season"],
                "reference_price_inr_per_qtl": live_domestic_est,
                "msp_inr_per_qtl": round(msp_base),
                "global_parity_inr_per_qtl": round(global_inr_qtl),
                "sample_mandi_low": round(live_domestic_est * 0.94),
                "sample_mandi_high": round(live_domestic_est * 1.07),
                "daily_change_pct": pct,
                "trend": _trend_from_pct(pct),
                "mandi_location": f"All-India MSP + {cfg['label']}",
                "is_live": True,
                "source_label": f"Live Commodity Feed ({cfg['symbol']} {pct:+.2f}% • USD/INR ₹{fx_inr:.2f})",
            })
        else:
            # Domestic horticultural/pulse crops without direct CBOT ticker: track against live agri basket + MSP
            soy_q = quotes.get("ZS=F")
            pct = round(float(soy_q["change_pct"]) * 0.4, 2) if soy_q else 0.0
            est = round(msp_base * (1.0 + pct / 100.0))
            is_live_basket = soy_q is not None and fx_live
            if is_live_basket:
                live_hits += 1
            items.append({
                "crop_id": c["crop_id"],
                "crop_name": crop_name,
                "hindi_name": c["hindi_name"],
                "season": c["season"],
                "reference_price_inr_per_qtl": est,
                "msp_inr_per_qtl": round(msp_base),
                "sample_mandi_low": round(est * 0.93),
                "sample_mandi_high": round(est * 1.08),
                "daily_change_pct": pct,
                "trend": _trend_from_pct(pct),
                "mandi_location": "CACP MSP / Domestic Mandi Benchmark",
                "is_live": is_live_basket,
                "source_label": (
                    f"CACP MSP + Live Agri Index (USD/INR ₹{fx_inr:.2f})"
                    if is_live_basket
                    else "CACP MSP Offline Reference"
                ),
            })

    if agm_hits > 0:
        feed_mode = "agmarknet_live"
        disclaimer = (
            f"Live APMC mandi rates fetched from data.gov.in Agmarknet ({agm_hits} crops matched) "
            f"with live USD/INR ₹{fx_inr:.2f}."
        )
    elif live_hits > 0:
        feed_mode = "live_commodity_parity"
        disclaimer = (
            f"Connected to real-time global commodity futures (Yahoo Finance) & live FX (1 USD = ₹{fx_inr:.2f}), "
            "anchored to official Indian CACP MSP benchmarks. Add DATA_GOV_API_KEY in Backend/.env for state-wise APMC mandi arrivals."
        )
    else:
        feed_mode = "offline_reference"
        disclaimer = "Live commodity servers unreachable; showing CACP MSP reference rates."

    payload = {
        "feed_mode": feed_mode,
        "fx_usd_inr": round(fx_inr, 2),
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "disclaimer": disclaimer,
        "items": items,
    }
    _CACHE[cache_key] = (now_ts, payload)
    return payload
