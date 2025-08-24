from fastapi import FastAPI, APIRouter
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path

from .auth import auth_router
from .routes import router as app_router

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# FastAPI
app = FastAPI()

# Attach db to request.state
@app.middleware("http")
async def db_inject_middleware(request, call_next):
  request.state.db = db
  return await call_next(request)

# Include routers
app.include_router(auth_router)
app.include_router(app_router)

# Basic root
api_router = APIRouter(prefix="/api")

@api_router.get("/")
async def root():
  return {"message": "Hello World"}

app.include_router(api_router)

app.add_middleware(
  CORSMiddleware,
  allow_credentials=True,
  allow_origins=["*"],
  allow_methods=["*"],
  allow_headers=["*"],
)

# Logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')

@app.on_event("shutdown")
async def shutdown_db_client():
  client.close()