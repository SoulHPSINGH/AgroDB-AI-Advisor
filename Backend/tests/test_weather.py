from unittest.mock import AsyncMock, MagicMock, patch

from tests.conftest import get_auth_headers


def _mock_response(status_code: int, payload: dict):
    resp = MagicMock()
    resp.status_code = status_code
    resp.json.return_value = payload
    return resp


def test_weather_gps_coordinates_uses_exact_coords_and_reverse_geocodes(client):
    headers = get_auth_headers(client, role="farmer")

    async def fake_get(url, params=None):
        if "bigdatacloud" in url:
            return _mock_response(
                200,
                {
                    "city": "New Delhi",
                    "principalSubdivision": "Delhi",
                    "countryName": "India",
                },
            )
        if "open-meteo.com/v1/forecast" in url:
            assert params["latitude"] == 28.6139
            assert params["longitude"] == 77.209
            return _mock_response(
                200,
                {
                    "latitude": 28.62,
                    "longitude": 77.21,
                    "current": {
                        "temperature_2m": 31.2,
                        "apparent_temperature": 33.0,
                        "relative_humidity_2m": 44,
                        "wind_speed_10m": 7.5,
                        "precipitation": 0.0,
                        "weather_code": 1,
                    },
                    "daily": {
                        "time": ["2026-12-03", "2026-12-04"],
                        "temperature_2m_max": [32.0, 31.5],
                        "temperature_2m_min": [18.0, 17.5],
                        "precipitation_sum": [0.0, 0.5],
                        "precipitation_probability_max": [5, 15],
                        "weather_code": [1, 2],
                    },
                },
            )
        raise AssertionError(f"Unexpected URL: {url}")

    mock_client = MagicMock()
    mock_client.get = AsyncMock(side_effect=fake_get)
    mock_cm = MagicMock()
    mock_cm.__aenter__ = AsyncMock(return_value=mock_client)
    mock_cm.__aexit__ = AsyncMock(return_value=False)

    with patch("app.services.weather_service.httpx.AsyncClient", return_value=mock_cm):
        resp = client.get("/api/weather?lat=28.6139&lon=77.2090", headers=headers)

    assert resp.status_code == 200
    data = resp.json()
    assert data["tracking_mode"] == "gps_coordinates"
    assert data["location"] == "New Delhi, Delhi, India"
    assert data["latitude"] == 28.62
    assert data["longitude"] == 77.21
    assert data["temperature_c"] == 31.2
    assert data["condition"] == "Mainly Clear"
    assert data["source"] == "open_meteo_live"
    assert len(data["forecast"]) == 2
    assert len(data["advisory_tips"]) >= 1


def test_weather_city_search_geocodes_city_before_forecast(client):
    headers = get_auth_headers(client, role="farmer")

    async def fake_get(url, params=None):
        if "geocoding-api.open-meteo.com" in url:
            assert params["name"] == "Jaipur"
            return _mock_response(
                200,
                {
                    "results": [
                        {
                            "name": "Jaipur",
                            "admin1": "Rajasthan",
                            "country": "India",
                            "latitude": 26.9196,
                            "longitude": 75.7878,
                        }
                    ]
                },
            )
        if "open-meteo.com/v1/forecast" in url:
            assert params["latitude"] == 26.9196
            assert params["longitude"] == 75.7878
            return _mock_response(
                200,
                {
                    "latitude": 26.92,
                    "longitude": 75.79,
                    "current": {
                        "temperature_2m": 29.4,
                        "apparent_temperature": 29.0,
                        "relative_humidity_2m": 32,
                        "wind_speed_10m": 16.5,
                        "precipitation": 0.0,
                        "weather_code": 0,
                    },
                    "daily": {
                        "time": ["2026-12-03"],
                        "temperature_2m_max": [30.0],
                        "temperature_2m_min": [15.0],
                        "precipitation_sum": [0.0],
                        "precipitation_probability_max": [0],
                        "weather_code": [0],
                    },
                },
            )
        raise AssertionError(f"Unexpected URL: {url}")

    mock_client = MagicMock()
    mock_client.get = AsyncMock(side_effect=fake_get)
    mock_cm = MagicMock()
    mock_cm.__aenter__ = AsyncMock(return_value=mock_client)
    mock_cm.__aexit__ = AsyncMock(return_value=False)

    with patch("app.services.weather_service.httpx.AsyncClient", return_value=mock_cm):
        resp = client.get("/api/weather?city=Jaipur", headers=headers)

    assert resp.status_code == 200
    data = resp.json()
    assert data["tracking_mode"] == "city_search"
    assert data["location"] == "Jaipur, Rajasthan, India"
    assert data["temperature_c"] == 29.4
    assert any("15 km/h" in tip for tip in data["advisory_tips"])


def test_weather_requires_both_lat_and_lon(client):
    headers = get_auth_headers(client, role="farmer")
    resp = client.get("/api/weather?lat=26.85", headers=headers)
    assert resp.status_code == 400


def test_weather_location_search_endpoint(client):
    headers = get_auth_headers(client, role="farmer")

    async def fake_get(url, params=None):
        return _mock_response(
            200,
            {
                "results": [
                    {
                        "name": "Pune",
                        "admin1": "Maharashtra",
                        "country": "India",
                        "latitude": 18.5204,
                        "longitude": 73.8567,
                    }
                ]
            },
        )

    mock_client = MagicMock()
    mock_client.get = AsyncMock(side_effect=fake_get)
    mock_cm = MagicMock()
    mock_cm.__aenter__ = AsyncMock(return_value=mock_client)
    mock_cm.__aexit__ = AsyncMock(return_value=False)

    with patch("app.services.weather_service.httpx.AsyncClient", return_value=mock_cm):
        resp = client.get("/api/weather/locations?q=Pune", headers=headers)

    assert resp.status_code == 200
    items = resp.json()["items"]
    assert len(items) == 1
    assert items[0]["display_name"] == "Pune, Maharashtra, India"
    assert items[0]["latitude"] == 18.5204
