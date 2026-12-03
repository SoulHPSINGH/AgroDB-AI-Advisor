from tests.conftest import get_auth_headers


def test_npk_calculator_avoids_double_counting_dap_nitrogen(client):
    headers = get_auth_headers(client, role="agronomist")
    # Wheat 2 ha: N=240 kg, P=120 kg, K=80 kg
    # DAP (46% P): 120 / 0.46 = 260.87 kg DAP -> supplies 260.87 * 0.18 = 46.96 kg N
    # Remaining N = 240 - 46.96 = 193.04 kg -> Urea = 193.04 / 0.46 = 419.65 kg
    resp = client.post(
        "/api/calculator/npk",
        headers=headers,
        json={
            "crop_name": "Wheat",
            "land_area": 2.0,
            "area_unit": "Hectare",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_nitrogen_kg"] == 240.0
    assert data["total_phosphorus_kg"] == 120.0
    assert data["total_potassium_kg"] == 80.0
    assert data["nitrogen_supplied_by_dap_kg"] > 45.0
    assert data["remaining_nitrogen_kg"] < 240.0
    assert round(data["nitrogen_supplied_by_dap_kg"] + data["remaining_nitrogen_kg"], 1) == 240.0


def test_seed_water_profit_calculators(client):
    headers = get_auth_headers(client, role="farmer")

    seed_resp = client.post(
        "/api/calculator/seed",
        headers=headers,
        json={"crop_name": "Wheat", "land_area": 2.0, "area_unit": "Hectare"},
    )
    assert seed_resp.status_code == 200
    assert seed_resp.json()["total_seed_kg"] == 200.0

    water_resp = client.post(
        "/api/calculator/water",
        headers=headers,
        json={"crop_name": "Wheat", "cultivated_area": 2.0, "irrigation_method": "Drip"},
    )
    assert water_resp.status_code == 200
    assert water_resp.json()["efficiency_percent"] == 90.0
    assert water_resp.json()["gross_water_liters"] > water_resp.json()["net_water_liters"]

    profit_resp = client.post(
        "/api/calculator/profit",
        headers=headers,
        json={
            "crop_name": "Wheat",
            "land_area": 2.0,
            "expected_yield_qtl_per_ha": 45.0,
            "market_price_per_qtl": 2275.0,
            "seed_cost": 8400,
            "fertilizer_cost": 14000,
            "labour_cost": 25000,
            "irrigation_cost": 8000,
            "transportation_cost": 4000,
            "other_expenses": 2600,
        },
    )
    assert profit_resp.status_code == 200
    p = profit_resp.json()
    assert p["gross_revenue_inr"] == 204750.0
    assert p["total_expenses_inr"] == 62000.0
    assert p["net_profit_inr"] == 142750.0


def test_smart_crop_recommendation_and_save(client):
    headers = get_auth_headers(client, role="agronomist")
    resp = client.post(
        "/api/recommendations",
        headers=headers,
        json={
            "land_area": 2.0,
            "area_unit": "Hectare",
            "soil_type": "Alluvial",
            "soil_ph": 6.8,
            "season": "Rabi",
            "irrigation_available": True,
            "water_availability": "Medium",
            "location": "Lucknow, UP",
            "temperature": 20.0,
            "rainfall": 450.0,
            "save_top_recommendation": True,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["recommendations"]) > 0
    assert data["saved_recommendation_id"] is not None
    top_names = [r["crop_name"] for r in data["recommendations"][:3]]
    assert any(c in top_names for c in ["Wheat", "Mustard", "Potato", "Barley"])
