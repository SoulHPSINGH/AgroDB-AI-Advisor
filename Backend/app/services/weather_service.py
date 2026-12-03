import logging
from typing import Any, Dict
import httpx

from app.core.config import get_settings

logger = logging.getLogger(__name__)


async def get_weather_for_location(city: str = "Lucknow", lat: float = 26.8467, lon: float = 80.9462) -> Dict[str, Any]:
    """Fetch live weather via OpenWeatherMap if key is set, else Open-Meteo, else sample fallback."""
    settings = get_settings()

    if settings.OPENWEATHER_API_KEY.strip():
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                resp = await client.get(
                    "https://api.openweathermap.org/data/2.5/weather",
                    params={"q": city, "appid": settings.OPENWEATHER_API_KEY.strip(), "units": "metric"},
                )
                if resp.status_code == 200:
                    data = resp.json()
                    return {
                        "location": data.get("name", city),
                        "temperature_c": data["main"]["temp"],
                        "humidity_pct": data["main"]["humidity"],
                        "wind_speed_kmh": round(data["wind"]["speed"] * 3.6, 1),
                        "rainfall_mm": data.get("rain", {}).get("1h", 0.0),
                        "condition": data["weather"][0]["description"].title(),
                        "source": "openweathermap_live",
                        "forecast": [],
                    }
        except Exception as exc:
            logger.warning("OpenWeatherMap lookup failed: %s", exc)

    # Try Open-Meteo (free no-key API) if network is available
    try:
        async with httpx.AsyncClient(timeout=4.0) as client:
            resp = await client.get(
                "https://api.open-meteo.com/v1/forecast",
                params={
                    "latitude": lat,
                    "longitude": lon,
                    "current": "temperature_2m,relative_humidity_2m,rain,wind_speed_10m",
                    "daily": "temperature_2m_max,temperature_2m_min,precipitation_sum",
                    "forecast_days": 5,
                    "timezone": "Asia/Kolkata",
                },
            )
            if resp.status_code == 200:
                data = resp.json()
                curr = data.get("current", {})
                daily = data.get("daily", {})
                dates = daily.get("time", [])
                tmax = daily.get("temperature_2m_max", [])
                tmin = daily.get("temperature_2m_min", [])
                rain = daily.get("precipitation_sum", [])
                forecast = [
                    {
                        "date": dates[i],
                        "temp_max_c": tmax[i] if i < len(tmax) else None,
                        "temp_min_c": tmin[i] if i < len(tmin) else None,
                        "rainfall_mm": rain[i] if i < len(rain) else 0.0,
                    }
                    for i in range(len(dates))
                ]
                return {
                    "location": city,
                    "temperature_c": curr.get("temperature_2m", 26.0),
                    "humidity_pct": curr.get("relative_humidity_2m", 58),
                    "wind_speed_kmh": curr.get("wind_speed_10m", 9.5),
                    "rainfall_mm": curr.get("rain", 0.0),
                    "condition": "Live Meteorological Feed",
                    "source": "open_meteo_live",
                    "forecast": forecast,
                }
    except Exception as exc:
        logger.info("Live weather API unavailable (%s); returning sample agricultural weather notice.", exc)

    return {
        "location": city,
        "temperature_c": 24.5,
        "humidity_pct": 62,
        "wind_speed_kmh": 8.4,
        "rainfall_mm": 0.0,
        "condition": "Clear / Sample Offline Forecast",
        "source": "sample_fallback",
        "notice": "Live weather feed unavailable or OPENWEATHER_API_KEY not configured. Displaying sample data.",
        "forecast": [
            {"date": "Day 1", "temp_max_c": 26.0, "temp_min_c": 13.0, "rainfall_mm": 0.0},
            {"date": "Day 2", "temp_max_c": 27.0, "temp_min_c": 14.0, "rainfall_mm": 0.0},
            {"date": "Day 3", "temp_max_c": 25.0, "temp_min_c": 13.5, "rainfall_mm": 2.0},
            {"date": "Day 4", "temp_max_c": 24.0, "temp_min_c": 12.5, "rainfall_mm": 4.5},
            {"date": "Day 5", "temp_max_c": 26.5, "temp_min_c": 13.0, "rainfall_mm": 0.0},
        ],
    }
