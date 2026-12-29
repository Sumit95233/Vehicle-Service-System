import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.core.database import SessionLocal, init_db
from app.core.deps import request_timing_middleware
from app.core.exceptions import register_exception_handlers
from app.routers import analytics, auth, bays, customers, fuel_logs, health, invoices, maintenance, parts, services, users, vehicles, work_orders
from app.services.seed import seed_database

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s [%(name)s] %(message)s")
settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    if settings.seed_demo_data:
        db = SessionLocal()
        try:
            seed_database(db)
        finally:
            db.close()
    yield


def create_app() -> FastAPI:
    app = FastAPI(title=settings.app_name, version=settings.app_version, description="REST API for AutoPulse Vehicle Service & Fleet Management System.", lifespan=lifespan)
    app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origin_list, allow_credentials=True, allow_methods=["*"], allow_headers=["*"])
    app.middleware("http")(request_timing_middleware)
    register_exception_handlers(app)

    prefix = settings.api_v1_prefix
    for r in (health, auth, users, customers, vehicles, services, bays, parts, work_orders, invoices, maintenance, fuel_logs, analytics):
        app.include_router(r.router, prefix=prefix)

    @app.get("/", tags=["Root"])
    def root() -> dict:
        return {"name": settings.app_name, "version": settings.app_version, "docs": "/docs", "health": f"{prefix}/health"}

    return app


app = create_app()
