import pytest
from fastapi.testclient import TestClient
import sys
sys.path.insert(0, "/app")
from backend.server import app, db

client = TestClient(app)

USERNAME = "user_qa"
PASSWORD = "secret123"

def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}

@pytest.fixture(scope="module")
def token():
    # try register, else login
    r = client.post("/api/auth/register", json={"username": USERNAME, "password": PASSWORD})
    if r.status_code not in (200, 201):
        r = client.post("/api/auth/login", json={"username": USERNAME, "password": PASSWORD})
    assert r.status_code in (200,201)
    return r.json()["token"]

def test_me(token):
    r = client.get("/api/auth/me", headers=auth_headers(token))
    assert r.status_code == 200
    assert r.json()["username"] == USERNAME

def test_habit_crud_and_checkins(token):
    # create habit
    r = client.post("/api/habits", headers=auth_headers(token), json={"name":"QA Habit","goalPerWeek":5,"schedule":{"type":"weekdays","weekdays":[1,2,3,4,5]}})
    assert r.status_code == 201, r.text
    habit = r.json()

    # list habits
    r = client.get("/api/habits", headers=auth_headers(token))
    assert r.status_code == 200
    assert any(h["id"] == habit["id"] for h in r.json())

    # update
    r = client.patch(f"/api/habits/{habit['id']}", headers=auth_headers(token), json={"goalPerWeek":6})
    assert r.status_code == 200
    assert r.json()["goalPerWeek"] == 6

    # upsert checkin
    r = client.put(f"/api/habits/{habit['id']}/checkins/2025-01-01", headers=auth_headers(token), json={"checked": True, "mood":"😀"})
    assert r.status_code == 200
    # list checkins
    r = client.get(f"/api/checkins", headers=auth_headers(token), params={"habitId": habit["id"], "fromDate":"2025-01-01","toDate":"2025-01-02"})
    assert r.status_code == 200
    body = r.json()
    assert any(ci["date"] == "2025-01-01" for ci in body)