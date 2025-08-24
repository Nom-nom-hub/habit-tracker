import os
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import jwt, JWTError
from passlib.context import CryptContext
from motor.motor_asyncio import AsyncIOMotorDatabase
from bson import ObjectId
from .models import RegisterIn, LoginIn, TokenOut, UserOut

SECRET_KEY = os.environ.get("JWT_SECRET", "devsecret-change")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_DAYS = 7

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

auth_router = APIRouter(prefix="/api/auth", tags=["auth"])


def oid(obj):
    return ObjectId(str(obj)) if not isinstance(obj, ObjectId) else obj

async def get_user_by_username(db: AsyncIOMotorDatabase, username: str):
    doc = await db.users.find_one({"username": username})
    return doc

async def get_user_by_id(db: AsyncIOMotorDatabase, user_id: str):
    doc = await db.users.find_one({"_id": oid(user_id)})
    return doc

async def create_user(db: AsyncIOMotorDatabase, username: str, password: str):
    exists = await db.users.find_one({"username": username})
    if exists:
        raise HTTPException(status_code=400, detail="Username already exists")
    hashed = pwd_context.hash(password)
    now = datetime.utcnow()
    res = await db.users.insert_one({
        "username": username,
        "password_hash": hashed,
        "createdAt": now,
    })
    return {"_id": res.inserted_id, "username": username, "createdAt": now}


def create_access_token(data: dict, expires_delta: timedelta | None = None):
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(days=ACCESS_TOKEN_EXPIRE_DAYS))
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(creds: HTTPAuthorizationCredentials = Depends(security), db: AsyncIOMotorDatabase = None):
    token = creds.credentials
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")
    doc = await db.users.find_one({"_id": oid(user_id)})
    if not doc:
        raise HTTPException(status_code=401, detail="User not found")
    return doc

@auth_router.post("/register", response_model=TokenOut, status_code=201)
async def register(input: RegisterIn, db: AsyncIOMotorDatabase = None):
    if len(input.username) < 3 or len(input.password) < 6:
        raise HTTPException(status_code=400, detail="Invalid username or password")
    user = await create_user(db, input.username, input.password)
    token = create_access_token({"sub": str(user["_id"])})
    return TokenOut(token=token, user=UserOut(id=str(user["_id"]), username=user["username"], createdAt=user["createdAt"]))

@auth_router.post("/login", response_model=TokenOut)
async def login(input: LoginIn, db: AsyncIOMotorDatabase = None):
    doc = await get_user_by_username(db, input.username)
    if not doc or not pwd_context.verify(input.password, doc["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = create_access_token({"sub": str(doc["_id"])})
    return TokenOut(token=token, user=UserOut(id=str(doc["_id"]), username=doc["username"], createdAt=doc["createdAt"]))

@auth_router.get("/me", response_model=UserOut)
async def me(user=Depends(get_current_user)):
    return UserOut(id=str(user["_id"]), username=user["username"], createdAt=user["createdAt"])  # type: ignore