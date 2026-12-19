from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .database import Base, SessionLocal, engine
from .routers import (
    assistant,
    auth,
    dashboard,
    export,
    foods,
    habits,
    profile,
    reminders,
    sleep,
    transformation,
    water,
    workouts,
)
from .seed_data import seed_global_data

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_global_data(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="MyBody AI API",
    description="Personal Health & 365-Day Body Transformation Backend",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check():
    return {"status": "ok", "app": "MyBody AI", "version": "1.0.0"}


@app.get("/")
def root():
    return {
        "message": "MyBody AI API is running",
        "docs": "/docs",
        "health": "/api/health",
    }


app.include_router(auth.router, prefix="/api")
app.include_router(profile.router, prefix="/api")
app.include_router(dashboard.router, prefix="/api")
app.include_router(foods.router, prefix="/api")
app.include_router(water.router, prefix="/api")
app.include_router(workouts.router, prefix="/api")
app.include_router(sleep.router, prefix="/api")
app.include_router(habits.router, prefix="/api")
app.include_router(transformation.router, prefix="/api")
app.include_router(reminders.router, prefix="/api")
app.include_router(assistant.router, prefix="/api")
app.include_router(export.router, prefix="/api")
