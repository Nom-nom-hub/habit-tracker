import sys
sys.path.insert(0, "/app")
import pytest
from httpx import AsyncClient, ASGITransport
from backend.server import app

USERNAME = "user_qa"
PASSWORD = "secret123"

@pytest.mark.anyio("asyncio")
async def test_flow():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # register or login
        r = await client.post("/api/auth/register", json={"username": USERNAME, "password": PASSWORD})
        if r.status_code not in (200, 201):
            r = await client.post("/api/auth/login", json={"username": USERNAME, "password": PASSWORD})
        assert r.status_code in (200, 201)
        token = r.json()["token"]
        headers = {"Authorization": f"Bearer {token}"}

        r = await client.get("/api/auth/me", headers=headers)
        assert r.status_code == 200
        assert r.json()["username"] == USERNAME

        # create habit
        r = await client.post("/api/habits", headers=headers, json={"name":"QA Habit","goalPerWeek":5,"schedule":{"type":"weekdays","weekdays":[1,2,3,4,5]}})
        assert r.status_code == 201, r.text
        habit = r.json()

        # list
        r = await client.get("/api/habits", headers=headers)
        assert r.status_code == 200
        assert any(h["id"] == habit["id"] for h in r.json())

        # patch
        r = await client.patch(f"/api/habits/{habit['id']}", headers=headers, json={"goalPerWeek":6})
        assert r.status_code == 200
        assert r.json()["goalPerWeek"] == 6

        # checkin upsert
        r = await client.put(f"/api/habits/{habit['id']}/checkins/2025-01-01", headers=headers, json={"checked": True, "mood":"😀"})
        assert r.status_code == 200

        # list checkins
        r = await client.get("/api/checkins", headers=headers, params={"habitId": habit["id"], "fromDate":"2025-01-01","toDate":"2025-01-02"})
        assert r.status_code == 200
        assert any(ci["date"] == "2025-01-01" for ci in r.json())