from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Literal
from datetime import datetime

class UserOut(BaseModel):
    id: str
    username: str
    createdAt: datetime

class TokenOut(BaseModel):
    token: str
    user: UserOut

class RegisterIn(BaseModel):
    username: str
    password: str

class LoginIn(RegisterIn):
    pass

class WeekdaySchedule(BaseModel):
    type: Literal["weekdays"] = "weekdays"
    weekdays: List[int] = Field(default_factory=lambda: [0,1,2,3,4,5,6])

class HabitCreate(BaseModel):
    name: str
    goalPerWeek: int = 5
    schedule: WeekdaySchedule = Field(default_factory=WeekdaySchedule)

class HabitUpdate(BaseModel):
    name: Optional[str] = None
    goalPerWeek: Optional[int] = None
    schedule: Optional[WeekdaySchedule] = None
    archived: Optional[bool] = None
    order: Optional[int] = None

class HabitOut(BaseModel):
    id: str
    name: str
    goalPerWeek: int
    schedule: WeekdaySchedule
    order: int
    archived: bool
    createdAt: datetime

class ReorderIn(BaseModel):
    direction: Literal["up", "down"]

class CheckinOut(BaseModel):
    habitId: str
    date: str
    checked: bool
    mood: Optional[str] = None
    note: Optional[str] = None

class CheckinUpsert(BaseModel):
    checked: Optional[bool] = None
    mood: Optional[str] = None
    note: Optional[str] = None

class SettingsOut(BaseModel):
    theme: Optional[Literal["light", "dark"]] = None
    encryptBackups: Optional[bool] = None
    onboardingDone: Optional[bool] = None

class SettingsUpdate(SettingsOut):
    pass