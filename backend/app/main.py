import logging
import threading
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.core.database import (
    BillingSessionLocal, FleetSessionLocal, IdentitySessionLocal,
    TelemetrySessionLocal, WorkshopSessionLocal, init_all_dbs,
)
from app.core.deps import request_timing_middleware
from app.core.exceptions import register_exception_handlers
from app.routers import analytics, auth, bays, customers, fuel_logs, health, invoices, maintenance, parts, services, system, users, vehicles, work_orders
from app.services.seed import seed_all_databases

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s [%(name)s] %(message)s")
settings = get_settings()

_bootstrap_lock = threading.Lock()
_bootstrapped = False


def ensure_cluster_bootstrapped() -> None:
    """Initialize schema and demo seed once per process (safe on serverless cold starts)."""
    global _bootstrapped
    if _bootstrapped:
        return
    with _bootstrap_lock:
        if _bootstrapped:
            return
        settings.ensure_sqlite_dirs()
        init_all_dbs()
        if settings.seed_demo_data:
            sessions = (
                IdentitySessionLocal(),
                FleetSessionLocal(),
                WorkshopSessionLocal(),
                BillingSessionLocal(),
                TelemetrySessionLocal(),
            )
            try:
                seed_all_databases(*sessions)
            finally:
                for s in sessions:
                    s.close()
        _bootstrapped = True


@asynccontextmanager
async def lifespan(_app: FastAPI):
    ensure_cluster_bootstrapped()
    yield


def create_app() -> FastAPI:
    app = FastAPI(title=settings.app_name, version=settings.app_version, description="Multi-DB REST API for AutoPulse Vehicle Service & Fleet Management System.", lifespan=lifespan)
    app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origin_list, allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

    @app.middleware("http")
    async def bootstrap_guard(request: Request, call_next):
        if not _bootstrapped:
            ensure_cluster_bootstrapped()
        return await call_next(request)

    app.middleware("http")(request_timing_middleware)
    register_exception_handlers(app)

    prefix = settings.api_v1_prefix
    for r in (health, system, auth, users, customers, vehicles, services, bays, parts, work_orders, invoices, maintenance, fuel_logs, analytics):
        app.include_router(r.router, prefix=prefix)

    @app.get("/", tags=["Root"])
    def root() -> dict:
        return {
            "name": settings.app_name,
            "version": settings.app_version,
            "architecture": "5-database domain cluster",
            "docs": "/docs",
            "health": f"{prefix}/health",
            "databases": f"{prefix}/system/databases",
        }

    return app


app = create_app()
