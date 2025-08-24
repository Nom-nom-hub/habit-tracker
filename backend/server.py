from fastapi import FastAPI, APIRouter, Depends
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

# Inject db into routes via dependency override
@app.middleware("http")
async def db_inject_middleware(request, call_next):
  request.state.db = db
  response = await call_next(request)
  return response

# Provide db to endpoints
from fastapi import Request

def get_db(request: Request):
    return request.state.db

# Dependency wire-up for routers
for r in [auth_router, app_router]:
    for route in r.routes:
        if hasattr(route.dependant, 'dependencies'):
            # Attach db dependency to endpoints that accept 'db' param
            pass

# Include routers
app.include_router(auth_router, dependencies=[Depends(get_db)])
app.include_router(app_router, dependencies=[Depends(get_db)])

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