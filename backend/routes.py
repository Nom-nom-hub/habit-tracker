from fastapi import APIRouter, Depends, HTTPException, status, Query
from typing import List, Optional
from datetime import datetime
from motor.motor_asyncio import AsyncIOMotorDatabase
from bson import ObjectId
from .models import HabitCreate, HabitUpdate, HabitOut, ReorderIn, CheckinOut, CheckinUpsert, SettingsOut, SettingsUpdate
from .auth import get_current_user

router = APIRouter(prefix="/api", tags=["app"])


def oid(x):
    return ObjectId(str(x)) if not isinstance(x, ObjectId) else x


def habit_doc_to_out(doc) -> HabitOut:
    return HabitOut(
        id=str(doc["_id"]),
        name=doc["name"],
        goalPerWeek=doc.get("goalPerWeek", 5),
        schedule=doc.get("schedule", {"type": "weekdays", "weekdays": [0,1,2,3,4,5,6]}),
        order=doc.get("order", 0),
        archived=doc.get("archived", False),
        createdAt=doc["createdAt"],
    )

@router.get("/habits", response_model=List[HabitOut])
async def list_habits(includeArchived: bool = False, user=Depends(get_current_user), db: AsyncIOMotorDatabase = None):
    cur = db.habits.find({"userId": user["_id"], **({} if includeArchived else {"archived": {"$ne": True}})}).sort("order", 1)
    items = await cur.to_list(1000)
    return [habit_doc_to_out(d) for d in items]

@router.post("/habits", response_model=HabitOut, status_code=201)
async def create_habit(body: HabitCreate, user=Depends(get_current_user), db: AsyncIOMotorDatabase = None):
    total = await db.habits.count_documents({"userId": user["_id"]})
    now = datetime.utcnow()
    doc = {
        "userId": user["_id"],
        "name": body.name,
        "goalPerWeek": max(1, min(7, body.goalPerWeek)),
        "schedule": body.schedule.model_dump() if hasattr(body.schedule, 'model_dump') else dict(body.schedule),
        "order": total,
        "archived": False,
        "createdAt": now,
    }
    res = await db.habits.insert_one(doc)
    doc["_id"] = res.inserted_id
    return habit_doc_to_out(doc)

@router.patch("/habits/{habit_id}", response_model=HabitOut)
async def update_habit(habit_id: str, body: HabitUpdate, user=Depends(get_current_user), db: AsyncIOMotorDatabase = None):
    doc = await db.habits.find_one({"_id": oid(habit_id), "userId": user["_id"]})
    if not doc: raise HTTPException(status_code=404, detail="Habit not found")
    upd = {}
    if body.name is not None: upd["name"] = body.name
    if body.goalPerWeek is not None: upd["goalPerWeek"] = max(1, min(7, body.goalPerWeek))
    if body.schedule is not None: upd["schedule"] = body.schedule.model_dump() if hasattr(body.schedule, 'model_dump') else dict(body.schedule)
    if body.archived is not None: upd["archived"] = body.archived
    if body.order is not None: upd["order"] = body.order
    await db.habits.update_one({"_id": doc["_id"]}, {"$set": upd})
    doc.update(upd)
    return habit_doc_to_out(doc)

@router.delete("/habits/{habit_id}", status_code=204)
async def delete_habit(habit_id: str, user=Depends(get_current_user), db: AsyncIOMotorDatabase = None):
    await db.habits.delete_one({"_id": oid(habit_id), "userId": user["_id"]})
    await db.checkins.delete_many({"habitId": oid(habit_id)})

@router.post("/habits/{habit_id}/reorder")
async def reorder_habit(habit_id: str, body: ReorderIn, user=Depends(get_current_user), db: AsyncIOMotorDatabase = None):
    items = await db.habits.find({"userId": user["_id"]}).sort("order", 1).to_list(1000)
    idx = next((i for i, h in enumerate(items) if str(h["_id"]) == habit_id), -1)
    if idx == -1: raise HTTPException(status_code=404, detail="Habit not found")
    swap = idx - 1 if body.direction == "up" else idx + 1
    if swap < 0 or swap >= len(items):
        return {"ok": True}
    items[idx], items[swap] = items[swap], items[idx]
    for i, h in enumerate(items):
        await db.habits.update_one({"_id": h["_id"]}, {"$set": {"order": i}})
    return {"ok": True}

# Checkins
@router.get("/checkins", response_model=List[CheckinOut])
async def list_checkins(habitId: str = Query(...), fromDate: Optional[str] = None, toDate: Optional[str] = None, user=Depends(get_current_user), db: AsyncIOMotorDatabase = None):
    q = {"habitId": oid(habitId)}
    if fromDate or toDate:
        r = {}
        if fromDate: r["$gte"] = fromDate
        if toDate: r["$lte"] = toDate
        q["date"] = r
    cur = db.checkins.find(q)
    items = await cur.to_list(5000)
    return [CheckinOut(habitId=str(it["habitId"]), date=it["date"], checked=bool(it.get("checked", False)), mood=it.get("mood"), note=it.get("note")) for it in items]

@router.put("/habits/{habit_id}/checkins/{date}")
async def upsert_checkin(habit_id: str, date: str, body: CheckinUpsert, user=Depends(get_current_user), db: AsyncIOMotorDatabase = None):
    # validate habit ownership
    doc = await db.habits.find_one({"_id": oid(habit_id), "userId": user["_id"]})
    if not doc: raise HTTPException(status_code=404, detail="Habit not found")
    q = {"habitId": oid(habit_id), "date": date}
    existing = await db.checkins.find_one(q)
    payload = {
        "habitId": oid(habit_id),
        "date": date,
        "checked": bool(body.checked) if body.checked is not None else existing.get("checked", False) if existing else True,
        "mood": body.mood if body.mood is not None else (existing.get("mood") if existing else None),
        "note": body.note if body.note is not None else (existing.get("note") if existing else None),
    }
    # if explicitly unchecked and no mood/note -> delete
    if body.checked is False and not body.mood and not body.note:
        await db.checkins.delete_one(q)
        return {"deleted": True}
    await db.checkins.update_one(q, {"$set": payload}, upsert=True)
    return CheckinOut(habitId=habit_id, date=date, checked=payload["checked"], mood=payload["mood"], note=payload["note"]).model_dump()

# Settings
@router.get("/user/settings", response_model=SettingsOut)
async def get_settings(user=Depends(get_current_user), db: AsyncIOMotorDatabase = None):
    doc = await db.settings.find_one({"userId": user["_id"]})
    if not doc:
        return SettingsOut()
    return SettingsOut(theme=doc.get("theme"), encryptBackups=doc.get("encryptBackups"), onboardingDone=doc.get("onboardingDone"))

@router.put("/user/settings", response_model=SettingsOut)
async def put_settings(body: SettingsUpdate, user=Depends(get_current_user), db: AsyncIOMotorDatabase = None):
    await db.settings.update_one({"userId": user["_id"]}, {"$set": {"theme": body.theme, "encryptBackups": body.encryptBackups, "onboardingDone": body.onboardingDone}}, upsert=True)
    return body