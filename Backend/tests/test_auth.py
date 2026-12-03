def test_health_endpoint(client):
    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["database_connected"] is True
    assert data["database_engine"] == "mongodb"
    assert "groq_model" in data


def test_register_login_and_me(client):
    reg_payload = {
        "full_name": "Test Farmer",
        "email": "test.farmer@example.com",
        "phone": "9999988888",
        "password": "Password@123",
        "state": "Uttar Pradesh",
        "district": "Lucknow",
        "village": "Chinhat",
        "role": "farmer",
    }
    r = client.post("/api/auth/register", json=reg_payload)
    assert r.status_code == 201
    token = r.json()["access_token"]
    assert r.json()["user"]["email"] == "test.farmer@example.com"

    # Login
    login_resp = client.post(
        "/api/auth/login",
        json={"email": "test.farmer@example.com", "password": "Password@123"},
    )
    assert login_resp.status_code == 200
    assert login_resp.json()["user"]["role"] == "farmer"

    # Protected /me
    me_resp = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_resp.status_code == 200
    assert me_resp.json()["full_name"] == "Test Farmer"


def test_unauthorized_rejected(client):
    resp = client.get("/api/farmers")
    assert resp.status_code == 401


def test_demo_otp_and_password_reset(client):
    otp_req = client.post("/api/auth/request-otp", json={"phone": "9800000002", "purpose": "login"})
    assert otp_req.status_code == 200
    code = otp_req.json()["demo_otp"]
    assert len(code) == 6

    verify_resp = client.post(
        "/api/auth/verify-otp",
        json={"phone": "9800000002", "otp_code": code, "purpose": "login"},
    )
    assert verify_resp.status_code == 200
    assert "access_token" in verify_resp.json()

    forgot_resp = client.post("/api/auth/forgot-password", json={"identifier": "farmer@agrodb.demo"})
    assert forgot_resp.status_code == 200
    reset_code = forgot_resp.json()["demo_otp"]

    reset_resp = client.post(
        "/api/auth/reset-password",
        json={
            "identifier": "farmer@agrodb.demo",
            "otp_code": reset_code,
            "new_password": "NewPassword@123",
        },
    )
    assert reset_resp.status_code == 200

    relogin = client.post(
        "/api/auth/login",
        json={"email": "farmer@agrodb.demo", "password": "NewPassword@123"},
    )
    assert relogin.status_code == 200
