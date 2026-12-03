from tests.conftest import get_auth_headers


def test_farmer_farm_record_crud_and_3nf(client):
    headers = get_auth_headers(client, role="admin")

    # 1. Seeded farmers exist
    list_f = client.get("/api/farmers", headers=headers)
    assert list_f.status_code == 200
    assert list_f.json()["total"] >= 5

    # 2. Create Farmer
    new_farmer = client.post(
        "/api/farmers",
        headers=headers,
        json={
            "farmer_name": "Kishan Lal",
            "phone": "9876543219",
            "village": "Rampur",
            "district": "Kanpur",
            "state": "Uttar Pradesh",
            "primary_soil_type": "Alluvial",
            "total_land_declared": 2.5,
            "kisan_tag": "KISAN-TEST-99",
        },
    )
    assert new_farmer.status_code == 201
    farmer_id = new_farmer.json()["farmer_id"]
    qr_token = new_farmer.json()["qr_token"]

    # QR lookup does not expose phone/email
    qr_resp = client.get(f"/api/farmers/qr/{qr_token}", headers=headers)
    assert qr_resp.status_code == 200
    assert "phone" not in qr_resp.json()
    assert qr_resp.json()["farmer_id"] == farmer_id

    # 3. Create Farm for Farmer
    new_farm = client.post(
        "/api/farms",
        headers=headers,
        json={
            "farmer_id": farmer_id,
            "farm_name": "Ganga West Plot",
            "land_area": 2.5,
            "soil_type": "Alluvial",
            "irrigation_type": "Drip",
            "location": "Rampur, Kanpur",
        },
    )
    assert new_farm.status_code == 201
    farm_id = new_farm.json()["farm_id"]

    # 4. Create Farm Record (linking Farm + Crop)
    crops_resp = client.get("/api/crops", headers=headers)
    assert crops_resp.status_code == 200
    wheat_id = crops_resp.json()["items"][0]["crop_id"]

    new_rec = client.post(
        "/api/farm-records",
        headers=headers,
        json={
            "farm_id": farm_id,
            "crop_id": wheat_id,
            "season": "Rabi",
            "cultivated_area": 2.0,
            "sowing_date": "2026-11-15",
            "status": "Active",
        },
    )
    assert new_rec.status_code == 201
    rec_id = new_rec.json()["record_id"]
    assert new_rec.json()["farmer_name"] == "Kishan Lal"

    # 5. Update Farm Record
    upd_rec = client.put(
        f"/api/farm-records/{rec_id}",
        headers=headers,
        json={"status": "Harvested"},
    )
    assert upd_rec.status_code == 200
    assert upd_rec.json()["status"] == "Harvested"

    # 6. Check Farmer Profile joins
    prof = client.get(f"/api/farmers/{farmer_id}", headers=headers)
    assert prof.status_code == 200
    assert len(prof.json()["farms"]) == 1
    assert len(prof.json()["previous_crops"]) == 1

    # 7. Delete record, farm, farmer
    assert client.delete(f"/api/farm-records/{rec_id}", headers=headers).status_code == 200
    assert client.delete(f"/api/farms/{farm_id}", headers=headers).status_code == 200
    assert client.delete(f"/api/farmers/{farmer_id}", headers=headers).status_code == 200


def test_role_based_crop_delete_protection(client):
    farmer_headers = get_auth_headers(client, role="farmer")
    resp = client.delete("/api/crops/1", headers=farmer_headers)
    assert resp.status_code == 403

    # Admin cannot delete crop referenced by existing farm_records (FK integrity)
    admin_headers = get_auth_headers(client, role="admin")
    resp_fk = client.delete("/api/crops/1", headers=admin_headers)
    assert resp_fk.status_code == 409
