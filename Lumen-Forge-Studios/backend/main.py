"""Main FastAPI application for Lumen Forge Studios."""
import os
import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.core.database import init_db, SessionLocal
from app.services.knowledge_service import seed_knowledge_base
from app.routes import (
    public, auth, admin, sessions, overlay, websocket,
    uploads, gmail, lumen_ai, tms, notifications, intelligence, operations,
    crm, finance, system, event_day
)
from app.middleware.security import SecurityHeadersMiddleware, RateLimitMiddleware


@asynccontextmanager
async def lifespan(app: FastAPI):
    os.makedirs(settings.STORAGE_LOCAL_DIR, exist_ok=True)
    init_db()
    try:
        with SessionLocal() as db:
            seed_knowledge_base(db)
    except Exception:
        pass
    yield


app = FastAPI(
    title=settings.APP_NAME,
    description="Lumen Forge Studios — International Esports Broadcasting & Creative Production Platform",
    version="1.0.0",
    lifespan=lifespan,
)

# Open CORS in dev for seamless preview, OBS Browser Source & local frontends
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if settings.DEBUG else settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Security Headers & Rate Limiting Middlewares (Chunk 8)
app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(RateLimitMiddleware)

# Ensure storage directory exists and mount static file storage
os.makedirs(settings.STORAGE_LOCAL_DIR, exist_ok=True)
app.mount("/storage", StaticFiles(directory=settings.STORAGE_LOCAL_DIR), name="storage")

# Include Routers
app.include_router(public.router, prefix="/api")
app.include_router(auth.router, prefix="/api")
app.include_router(auth.router)
app.include_router(admin.router, prefix="/api")
app.include_router(admin.router)
app.include_router(sessions.router)
app.include_router(sessions.router, prefix="/api")
app.include_router(uploads.router)
app.include_router(uploads.router, prefix="/api")
app.include_router(gmail.router, prefix="/api")
app.include_router(lumen_ai.router, prefix="/api")
app.include_router(tms.router, prefix="/api")
app.include_router(operations.router, prefix="/api")
app.include_router(intelligence.router, prefix="/api")
app.include_router(notifications.router, prefix="/api")
app.include_router(crm.router, prefix="/api")
app.include_router(finance.router, prefix="/api")
app.include_router(event_day.router, prefix="/api")
app.include_router(system.router, prefix="/api")
app.include_router(system.router)
app.include_router(overlay.router)
app.include_router(websocket.router)


@app.get("/")
def root():
    return {
        "app": settings.APP_NAME,
        "status": "online",
        "version": "1.0.0",
        "api_docs": "/docs",
    }


@app.get("/api/health")
def health():
    return {"status": "healthy"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
