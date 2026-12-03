import mongomock
import pytest
from fastapi.testclient import TestClient

from app.core.database import close_mongo, get_db, init_mongo
from app.main import app
from app.services.seed_service import seed_database


@pytest.fixture()
def client():
    mock_client = mongomock.MongoClient()
    db = init_mongo(override_client=mock_client, db_name="agrodb_test")
    seed_database(db)

    def override_get_db():
        yield db

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    close_mongo()


def get_auth_headers(client: TestClient, role: str = "admin") -> dict:
    resp = client.post(f"/api/auth/guest-demo?role={role}")
    assert resp.status_code == 200
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
