from datetime import datetime, timezone
import logging
from typing import Any, Dict, List, Optional, Tuple
import httpx

from app.core.config import get_settings

logger = logging.getLogger(__name__)

DEFAULT_CITY = "Lucknow, Uttar Pradesh"
DEFAULT_LAT = 26.8467
DEFAULT_LON = 80.9462

INDIAN_STATE_ABBR: Dict[str, str] = {
    "UP": "Uttar Pradesh",
    "MP": "Madhya Pradesh",
    "MH": "Maharashtra",
    "RJ": "Rajasthan",
    "PB": "Punjab",
    "HR": "Haryana",
    "GJ": "Gujarat",
    "BR": "Bihar",
    "WB": "West Bengal",
    "TN": "Tamil Nadu",
    "AP": "Andhra Pradesh",
    "TS": "Telangana",
    "KA": "Karnataka",
    "KL": "Kerala",
    "OD": "Odisha",
    "UK": "Uttarakhand",
    "HP": "Himachal Pradesh",
    "JH": "Jharkhand",
    "CG": "Chhattisgarh",
    "AS": "Assam",
    "DL": "Delhi",
}


def _build_city_query_candidates(raw_city: str) -> List[str]:
    """Generate clean geocoding candidates from strings like 'Barabanki, UP' or 'Lucknow, Uttar Pradesh, India'."""
    cleaned = " ".join(raw_city.strip().split())
    if not cleaned:
        return []
    candidates: List[str] = [cleaned]
    parts = [p.strip() for p in cleaned.split(",") if p.strip()]
    if len(parts) >= 2:
        expanded = [INDIAN_STATE_ABBR.get(p.upper(), p) for p in parts]
        expanded_str = ", ".join(expanded)
        if expanded_str not in candidates:
            candidates.append(expanded_str)
        # Open-Meteo /v1/search prefers the primary city/town name without comma suffixes
        if parts[0] not in candidates:
            candidates.append(parts[0])
    return candidates


async def _detect_ip_location(client: httpx.AsyncClient) -> Optional[Tuple[float, float, str]]:
    """Auto-detect approximate user city & coordinates via public IP geolocation."""
    for url in ("https://ipwho.is/", "https://ipapi.co/json/"):
        try:
            resp = await client.get(url, timeout=4.0)
            if resp.status_code != 200:
                continue
            data = resp.json()
            if data.get("success") is False:
                continue
            lat = data.get("latitude")
            lon = data.get("longitude")
            if lat is None or lon is None:
                continue
            city = data.get("city")
            region = data.get("region")
            country = data.get("country") or data.get("country_name")
            parts: List[str] = []
            for p in (city, region, country):
                if p and p not in parts:
                    parts.append(str(p))
            label = ", ".join(parts) or f"IP ({float(lat):.2f}, {float(lon):.2f})"
            return float(lat), float(lon), label
        except Exception as exc:
            logger.debug("IP geolocation lookup failed (%s): %s", url, exc)
    return None

WMO_CODE_DESCRIPTIONS: Dict[int, str] = {
    0: "Clear Sky",
    1: "Mainly Clear",
    2: "Partly Cloudy",
    3: "Overcast",
    45: "Foggy",
    48: "Depositing Rime Fog",
    51: "Light Drizzle",
    53: "Moderate Drizzle",
    55: "Dense Drizzle",
    56: "Light Freezing Drizzle",
    57: "Dense Freezing Drizzle",
    61: "Light Rain",
    63: "Moderate Rain",
    65: "Heavy Rain",
    66: "Light Freezing Rain",
    67: "Heavy Freezing Rain",
    71: "Light Snowfall",
    73: "Moderate Snowfall",
    75: "Heavy Snowfall",
    77: "Snow Grains",
    80: "Light Rain Showers",
    81: "Moderate Rain Showers",
    82: "Violent Rain Showers",
    85: "Light Snow Showers",
    86: "Heavy Snow Showers",
    95: "Thunderstorm",
    96: "Thunderstorm with Light Hail",
    99: "Thunderstorm with Heavy Hail",
}


def wmo_code_to_condition(code: Optional[int]) -> str:
    if code is None:
        return "Live Meteorological Feed"
    return WMO_CODE_DESCRIPTIONS.get(code, "Variable Weather")


def build_weather_advisory_tips(
    temp_c: float,
    humidity_pct: float,
    wind_kmh: float,
    rainfall_mm: float,
    forecast: List[Dict[str, Any]],
) -> List[str]:
    tips: List[str] = []
    upcoming_rain = sum(float(day.get("rainfall_mm") or 0.0) for day in forecast[:2])

    if rainfall_mm >= 5.0 or upcoming_rain >= 10.0:
        tips.append("Significant rain expected — pause scheduled irrigation and ensure field drainage.")
    elif rainfall_mm == 0 and upcoming_rain < 2.0 and temp_c >= 34.0:
        tips.append("Hot & dry conditions — schedule light irrigation early morning or late evening.")

    if wind_kmh >= 15.0:
        tips.append("High wind speed (>15 km/h) — avoid pesticide or foliar fertilizer spraying to prevent drift.")
    else:
        tips.append("Calm wind conditions — suitable window for foliar spray or micronutrient application.")

    if humidity_pct >= 80.0:
        tips.append("High humidity (>80%) — monitor crops closely for fungal leaf spots, blight, or mildew.")

    if temp_c >= 38.0:
        tips.append("Heat stress alert (>38°C) — consider mulching to conserve soil moisture.")
    elif temp_c <= 8.0:
        tips.append("Low temperature alert (<8°C) — protect sensitive vegetables from cold stress/frost.")

    return tips[:3]


async def _geocode_city_open_meteo(
    client: httpx.AsyncClient,
    city: str,
) -> Tuple[Optional[Tuple[float, float, str]], bool]:
    """Return ((lat, lon, formatted_name), network_ok)."""
    network_ok = False
    candidates = _build_city_query_candidates(city)
    parts = [p.strip().lower() for p in city.split(",") if p.strip()]
    state_hint = INDIAN_STATE_ABBR.get(parts[1].upper(), parts[1]).lower() if len(parts) >= 2 else ""

    unmatched_fallback: Optional[Tuple[float, float, str]] = None
    for q in candidates:
        try:
            resp = await client.get(
                "https://geocoding-api.open-meteo.com/v1/search",
                params={"name": q, "count": 10, "language": "en", "format": "json"},
            )
            if resp.status_code != 200:
                continue
            network_ok = True
            results = resp.json().get("results") or []
            if not results:
                continue
            chosen = None
            for item in results:
                admin1 = str(item.get("admin1") or "").lower()
                country_code = str(item.get("country_code") or "").upper()
                if state_hint and state_hint in admin1:
                    chosen = item
                    break
                if not state_hint and country_code == "IN" and chosen is None:
                    chosen = item
            if chosen is not None:
                disp_parts = [chosen.get("name"), chosen.get("admin1"), chosen.get("country")]
                display = ", ".join(p for p in disp_parts if p)
                return (float(chosen["latitude"]), float(chosen["longitude"]), display or city), True
            if unmatched_fallback is None:
                top = results[0]
                disp_parts = [top.get("name"), top.get("admin1"), top.get("country")]
                unmatched_fallback = (
                    float(top["latitude"]),
                    float(top["longitude"]),
                    ", ".join(p for p in disp_parts if p) or city,
                )
        except Exception as exc:
            logger.warning("Open-Meteo geocoding failed for %r: %s", q, exc)

    # Nominatim fallback for small villages/tehsils or state-qualified Indian districts (e.g. Barabanki, UP)
    nom_queries = candidates[1:2] + candidates[:1] if len(candidates) >= 2 else candidates
    for nq in nom_queries:
        try:
            nom = await client.get(
                "https://nominatim.openstreetmap.org/search",
                params={"q": nq, "format": "json", "limit": 1},
                headers={"User-Agent": "AgroDB-AI-Advisor/1.0"},
            )
            if nom.status_code == 200:
                network_ok = True
                items = nom.json() or []
                if items:
                    it = items[0]
                    parts_disp = [p.strip() for p in str(it.get("display_name") or city).split(",") if p.strip()]
                    short_disp = ", ".join(parts_disp[:3]) if parts_disp else city
                    return (float(it["lat"]), float(it["lon"]), short_disp), True
        except Exception as exc:
            logger.debug("Nominatim geocoding failed for %r: %s", nq, exc)

    if unmatched_fallback is not None:
        return unmatched_fallback, True

    return None, network_ok


async def _reverse_geocode_coords(
    client: httpx.AsyncClient,
    lat: float,
    lon: float,
    openweather_key: str = "",
) -> str:
    """Resolve coordinates to a readable place name."""
    if openweather_key:
        try:
            resp = await client.get(
                "https://api.openweathermap.org/geo/1.0/reverse",
                params={"lat": lat, "lon": lon, "limit": 1, "appid": openweather_key},
            )
            if resp.status_code == 200:
                items = resp.json()
                if items:
                    p = items[0]
                    parts = [p.get("name"), p.get("state"), p.get("country")]
                    label = ", ".join(x for x in parts if x)
                    if label:
                        return label
        except Exception as exc:
            logger.debug("OpenWeather reverse geocode failed: %s", exc)

    try:
        resp = await client.get(
            "https://api.bigdatacloud.net/data/reverse-geocode-client",
            params={"latitude": lat, "longitude": lon, "localityLanguage": "en"},
        )
        if resp.status_code == 200:
            data = resp.json()
            city_part = data.get("city") or data.get("locality") or data.get("principalSubdivision")
            state_part = data.get("principalSubdivision")
            country_part = data.get("countryName")
            parts: List[str] = []
            for p in (city_part, state_part, country_part):
                if p and p not in parts:
                    parts.append(p)
            if parts:
                return ", ".join(parts)
    except Exception as exc:
        logger.debug("BigDataCloud reverse geocode failed: %s", exc)

    return f"GPS ({lat:.4f}, {lon:.4f})"


def _aggregate_openweather_forecast(forecast_payload: Dict[str, Any]) -> List[Dict[str, Any]]:
    by_date: Dict[str, Dict[str, Any]] = {}
    for entry in forecast_payload.get("list") or []:
        dt_txt = entry.get("dt_txt", "")
        date_str = dt_txt.split(" ")[0] if dt_txt else ""
        if not date_str:
            continue
        main = entry.get("main") or {}
        rain = float((entry.get("rain") or {}).get("3h", 0.0) or 0.0)
        cond = ((entry.get("weather") or [{}])[0]).get("description", "").title()
        bucket = by_date.setdefault(
            date_str,
            {
                "date": date_str,
                "temp_max_c": main.get("temp_max", main.get("temp")),
                "temp_min_c": main.get("temp_min", main.get("temp")),
                "rainfall_mm": 0.0,
                "condition": cond or "Clear",
            },
        )
        if main.get("temp_max") is not None:
            bucket["temp_max_c"] = round(max(bucket["temp_max_c"], float(main["temp_max"])), 1)
        if main.get("temp_min") is not None:
            bucket["temp_min_c"] = round(min(bucket["temp_min_c"], float(main["temp_min"])), 1)
        bucket["rainfall_mm"] = round(bucket["rainfall_mm"] + rain, 1)
    return list(by_date.values())[:5]


async def _fetch_openweather(
    client: httpx.AsyncClient,
    api_key: str,
    city: Optional[str],
    lat: Optional[float],
    lon: Optional[float],
    tracking_mode: str,
) -> Tuple[Optional[Dict[str, Any]], bool]:
    """Fetch live weather + 5-day forecast from OpenWeatherMap. Returns (result, city_not_found)."""
    params: Dict[str, Any] = {"appid": api_key, "units": "metric"}
    if lat is not None and lon is not None:
        params["lat"] = lat
        params["lon"] = lon
    elif city:
        params["q"] = city
    else:
        params["lat"] = DEFAULT_LAT
        params["lon"] = DEFAULT_LON

    resp = await client.get("https://api.openweathermap.org/data/2.5/weather", params=params)
    if resp.status_code == 404:
        return None, True
    if resp.status_code != 200:
        return None, False

    data = resp.json()
    coord = data.get("coord") or {}
    resolved_lat = float(coord.get("lat", lat if lat is not None else DEFAULT_LAT))
    resolved_lon = float(coord.get("lon", lon if lon is not None else DEFAULT_LON))

    forecast: List[Dict[str, Any]] = []
    try:
        f_resp = await client.get(
            "https://api.openweathermap.org/data/2.5/forecast",
            params={"lat": resolved_lat, "lon": resolved_lon, "appid": api_key, "units": "metric"},
        )
        if f_resp.status_code == 200:
            forecast = _aggregate_openweather_forecast(f_resp.json())
    except Exception as exc:
        logger.debug("OpenWeather forecast fetch failed: %s", exc)

    temp_c = round(float(data["main"]["temp"]), 1)
    feels_like_c = round(float(data["main"].get("feels_like", temp_c)), 1)
    humidity_pct = data["main"]["humidity"]
    wind_kmh = round(float(data["wind"]["speed"]) * 3.6, 1)
    rainfall_mm = round(float((data.get("rain") or {}).get("1h", 0.0)), 1)

    country = (data.get("sys") or {}).get("country")
    resolved_name = city or data.get("name") or f"GPS ({resolved_lat:.4f}, {resolved_lon:.4f})"
    if not city and data.get("name") and country:
        resolved_name = f"{data['name']}, {country}"

    return (
        {
            "location": resolved_name,
            "latitude": round(resolved_lat, 4),
            "longitude": round(resolved_lon, 4),
            "tracking_mode": tracking_mode,
            "temperature_c": temp_c,
            "feels_like_c": feels_like_c,
            "humidity_pct": humidity_pct,
            "wind_speed_kmh": wind_kmh,
            "rainfall_mm": rainfall_mm,
            "weather_code": (data.get("weather") or [{}])[0].get("id"),
            "condition": (data.get("weather") or [{}])[0].get("description", "Clear").title(),
            "source": "openweathermap_live",
            "updated_at": datetime.now(timezone.utc).isoformat(),
            "advisory_tips": build_weather_advisory_tips(
                temp_c=temp_c,
                humidity_pct=humidity_pct,
                wind_kmh=wind_kmh,
                rainfall_mm=rainfall_mm,
                forecast=forecast,
            ),
            "forecast": forecast,
        },
        False,
    )


async def _fetch_open_meteo(
    client: httpx.AsyncClient,
    lat: float,
    lon: float,
    location_label: str,
    tracking_mode: str,
) -> Optional[Dict[str, Any]]:
    resp = await client.get(
        "https://api.open-meteo.com/v1/forecast",
        params={
            "latitude": lat,
            "longitude": lon,
            "current": (
                "temperature_2m,relative_humidity_2m,apparent_temperature,dew_point_2m,"
                "rain,precipitation,surface_pressure,cloud_cover,weather_code,wind_speed_10m"
            ),
            "daily": (
                "weather_code,temperature_2m_max,temperature_2m_min,"
                "precipitation_sum,precipitation_probability_max,uv_index_max,sunrise,sunset"
            ),
            "forecast_days": 5,
            "timezone": "auto",
        },
    )
    if resp.status_code != 200:
        return None

    data = resp.json()
    curr = data.get("current", {})
    daily = data.get("daily", {})
    dates = daily.get("time", [])
    tmax = daily.get("temperature_2m_max", [])
    tmin = daily.get("temperature_2m_min", [])
    rain = daily.get("precipitation_sum", [])
    rain_prob = daily.get("precipitation_probability_max", [])
    daily_codes = daily.get("weather_code", [])
    uv_max = daily.get("uv_index_max", [])
    sunrises = daily.get("sunrise", [])
    sunsets = daily.get("sunset", [])

    forecast = [
        {
            "date": dates[i],
            "temp_max_c": tmax[i] if i < len(tmax) else None,
            "temp_min_c": tmin[i] if i < len(tmin) else None,
            "rainfall_mm": rain[i] if i < len(rain) else 0.0,
            "rain_probability_pct": rain_prob[i] if i < len(rain_prob) else None,
            "uv_index_max": uv_max[i] if i < len(uv_max) else None,
            "condition": wmo_code_to_condition(daily_codes[i] if i < len(daily_codes) else None),
        }
        for i in range(len(dates))
    ]

    temp_c = float(curr.get("temperature_2m", 26.0))
    feels_like_c = float(curr.get("apparent_temperature", temp_c))
    dew_point_c = curr.get("dew_point_2m")
    pressure_hpa = curr.get("surface_pressure")
    cloud_cover_pct = curr.get("cloud_cover")
    humidity_pct = float(curr.get("relative_humidity_2m", 58))
    wind_kmh = float(curr.get("wind_speed_10m", 9.5))
    rainfall_mm = float(curr.get("precipitation", curr.get("rain", 0.0)) or 0.0)
    wmo_code = curr.get("weather_code")

    return {
        "location": location_label,
        "latitude": round(float(data.get("latitude", lat)), 4),
        "longitude": round(float(data.get("longitude", lon)), 4),
        "timezone": data.get("timezone"),
        "observation_time": curr.get("time"),
        "tracking_mode": tracking_mode,
        "temperature_c": round(temp_c, 1),
        "feels_like_c": round(feels_like_c, 1),
        "dew_point_c": round(float(dew_point_c), 1) if dew_point_c is not None else None,
        "pressure_hpa": round(float(pressure_hpa)) if pressure_hpa is not None else None,
        "cloud_cover_pct": round(float(cloud_cover_pct)) if cloud_cover_pct is not None else None,
        "uv_index_max": round(float(uv_max[0]), 1) if uv_max else None,
        "sunrise": sunrises[0].split("T")[-1] if sunrises else None,
        "sunset": sunsets[0].split("T")[-1] if sunsets else None,
        "humidity_pct": round(humidity_pct),
        "wind_speed_kmh": round(wind_kmh, 1),
        "rainfall_mm": round(rainfall_mm, 1),
        "weather_code": wmo_code,
        "condition": wmo_code_to_condition(wmo_code),
        "source": "open_meteo_live",
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "advisory_tips": build_weather_advisory_tips(
            temp_c=temp_c,
            humidity_pct=humidity_pct,
            wind_kmh=wind_kmh,
            rainfall_mm=rainfall_mm,
            forecast=forecast,
        ),
        "forecast": forecast,
    }


async def search_weather_locations(query: str, limit: int = 5) -> List[Dict[str, Any]]:
    """Search matching cities/districts via Open-Meteo Geocoding API."""
    cleaned = query.strip()
    if len(cleaned) < 2:
        return []
    candidates = _build_city_query_candidates(cleaned)
    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            for q in candidates:
                resp = await client.get(
                    "https://geocoding-api.open-meteo.com/v1/search",
                    params={"name": q, "count": limit, "language": "en", "format": "json"},
                )
                if resp.status_code != 200:
                    continue
                results = resp.json().get("results") or []
                if results:
                    return [
                        {
                            "name": item.get("name"),
                            "admin1": item.get("admin1"),
                            "country": item.get("country"),
                            "display_name": ", ".join(
                                p for p in (item.get("name"), item.get("admin1"), item.get("country")) if p
                            ),
                            "latitude": item.get("latitude"),
                            "longitude": item.get("longitude"),
                        }
                        for item in results
                    ]
            return []
    except Exception as exc:
        logger.warning("Location search failed for %r: %s", query, exc)
        return []


async def get_weather_for_location(
    city: Optional[str] = None,
    lat: Optional[float] = None,
    lon: Optional[float] = None,
    auto_ip: bool = True,
) -> Dict[str, Any]:
    """Fetch live weather tracked by GPS coordinates, geocoded city name, or automatic IP geolocation."""
    settings = get_settings()
    openweather_key = settings.OPENWEATHER_API_KEY.strip()
    cleaned_city = city.strip() if city and city.strip() else None

    async with httpx.AsyncClient(timeout=8.0) as client:
        resolved_label = cleaned_city or DEFAULT_CITY
        if lat is not None and lon is not None:
            tracking_mode = "gps_coordinates"
            target_lat = float(lat)
            target_lon = float(lon)
        elif cleaned_city:
            tracking_mode = "city_search"
            target_lat = None  # type: ignore[assignment]
            target_lon = None  # type: ignore[assignment]
        else:
            ip_loc = await _detect_ip_location(client) if auto_ip else None
            if ip_loc is not None:
                target_lat, target_lon, resolved_label = ip_loc
                tracking_mode = "ip_geolocation"
            else:
                tracking_mode = "default_location"
                cleaned_city = DEFAULT_CITY
                resolved_label = DEFAULT_CITY
                target_lat = DEFAULT_LAT
                target_lon = DEFAULT_LON

        # 1. Try OpenWeatherMap if API key is configured
        if openweather_key:
            try:
                ow_result, not_found = await _fetch_openweather(
                    client=client,
                    api_key=openweather_key,
                    city=cleaned_city if tracking_mode == "city_search" else None,
                    lat=target_lat,
                    lon=target_lon,
                    tracking_mode=tracking_mode,
                )
                if not_found and cleaned_city:
                    raise LookupError(f"Location '{cleaned_city}' was not found.")
                if ow_result is not None:
                    return ow_result
            except LookupError:
                raise
            except Exception as exc:
                logger.warning("OpenWeatherMap lookup failed: %s", exc)

        # 2. Resolve coordinates if searching by city without lat/lon
        if target_lat is None or target_lon is None:
            geo_match, geo_network_ok = await _geocode_city_open_meteo(client, cleaned_city or DEFAULT_CITY)
            if geo_match is not None:
                target_lat, target_lon, resolved_label = geo_match
            elif geo_network_ok:
                raise LookupError(f"Location '{cleaned_city}' was not found.")
            else:
                target_lat, target_lon = DEFAULT_LAT, DEFAULT_LON
        elif tracking_mode == "gps_coordinates" and not cleaned_city:
            resolved_label = await _reverse_geocode_coords(
                client=client,
                lat=target_lat,
                lon=target_lon,
                openweather_key=openweather_key,
            )

        # 3. Fetch live forecast from Open-Meteo (free, no key required)
        try:
            om_result = await _fetch_open_meteo(
                client=client,
                lat=target_lat,
                lon=target_lon,
                location_label=resolved_label,
                tracking_mode=tracking_mode,
            )
            if om_result is not None:
                return om_result
        except Exception as exc:
            logger.info("Live weather API unavailable (%s); returning sample agricultural weather notice.", exc)

    fallback_forecast = [
        {"date": "Day 1", "temp_max_c": 26.0, "temp_min_c": 13.0, "rainfall_mm": 0.0, "rain_probability_pct": 10, "condition": "Clear Sky"},
        {"date": "Day 2", "temp_max_c": 27.0, "temp_min_c": 14.0, "rainfall_mm": 0.0, "rain_probability_pct": 10, "condition": "Mainly Clear"},
        {"date": "Day 3", "temp_max_c": 25.0, "temp_min_c": 13.5, "rainfall_mm": 2.0, "rain_probability_pct": 40, "condition": "Light Rain"},
        {"date": "Day 4", "temp_max_c": 24.0, "temp_min_c": 12.5, "rainfall_mm": 4.5, "rain_probability_pct": 55, "condition": "Moderate Rain"},
        {"date": "Day 5", "temp_max_c": 26.5, "temp_min_c": 13.0, "rainfall_mm": 0.0, "rain_probability_pct": 15, "condition": "Partly Cloudy"},
    ]
    return {
        "location": resolved_label,
        "latitude": round(float(target_lat), 4),
        "longitude": round(float(target_lon), 4),
        "tracking_mode": tracking_mode,
        "temperature_c": 24.5,
        "feels_like_c": 24.8,
        "humidity_pct": 62,
        "wind_speed_kmh": 8.4,
        "rainfall_mm": 0.0,
        "weather_code": 0,
        "condition": "Clear / Sample Offline Forecast",
        "source": "sample_fallback",
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "notice": "Live weather feed unavailable or offline. Displaying sample forecast data.",
        "advisory_tips": build_weather_advisory_tips(
            temp_c=24.5,
            humidity_pct=62,
            wind_kmh=8.4,
            rainfall_mm=0.0,
            forecast=fallback_forecast,
        ),
        "forecast": fallback_forecast,
    }
