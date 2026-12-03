from tests.conftest import get_auth_headers


def test_ai_chat_and_advisory_fallback_when_no_key(client):
    headers = get_auth_headers(client, role="farmer")
    resp = client.post(
        "/api/ai/chat",
        headers=headers,
        json={
            "message": "गेहूं की फसल में पीलापन क्यों आ रहा है?",
            "language": "hi",
            "crop_name": "Wheat",
            "save_advisory": True,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["provider_mode"] in ("groq", "demo_fallback")
    assert data["saved_advisory_id"] is not None
    assert "problem_identification" in data["structured_advisory"]


def test_analytics_and_pdf_report_generation(client):
    headers = get_auth_headers(client, role="agronomist")

    dash = client.get("/api/analytics/dashboard", headers=headers)
    assert dash.status_code == 200
    assert dash.json()["total_farmers"] >= 5
    assert dash.json()["total_crops"] >= 10

    nutrients = client.get("/api/analytics/nutrients?crop_id=1&area_ha=2", headers=headers)
    assert nutrients.status_code == 200
    assert nutrients.json()["nitrogen_kg"] == 240.0

    rpt = client.post(
        "/api/reports/generate",
        headers=headers,
        json={"report_type": "npk_report", "crop_id": 1, "area_ha": 2.0},
    )
    assert rpt.status_code == 201
    report_id = rpt.json()["report_id"]

    pdf_resp = client.get(f"/api/reports/{report_id}/pdf", headers=headers)
    assert pdf_resp.status_code == 200
    assert pdf_resp.headers["content-type"] == "application/pdf"
    assert pdf_resp.content[:4] == b"%PDF"
