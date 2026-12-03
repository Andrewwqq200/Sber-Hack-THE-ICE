from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.core.db import engine
from app.modules.smile.accounts import router as auth_router
from app.modules.smile.admin_routes import router as admin_router
from app.modules.smile.routes import router as demo_router

app = FastAPI(
    title="SberSmile API",
    description="backend",
    version="1.0.0"
)
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?",
    allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)
app.include_router(auth_router)
app.include_router(demo_router)
app.include_router(admin_router)


@app.get("/")
async def root():
    return {
        "message": "SberSmile API is running"
    }


@app.get("/health")
async def health_check():
    async with engine.connect() as db:
        await db.execute(text("SELECT 1"))
    return {
        "status": "ok"
    }
