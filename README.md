# AutoPulse — Vehicle Service & Fleet Management System

<p align="left">
  <img src="https://img.shields.io/badge/Backend-FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/Frontend-React_19_+_TypeScript-3178C6?style=flat-square&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/Styling-Tailwind_CSS_v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind v4" />
  <img src="https://img.shields.io/badge/Database-SQLAlchemy_2.0_/_SQLite-D96230?style=flat-square" alt="SQLAlchemy" />
  <img src="https://img.shields.io/badge/CI-GitHub_Actions-2088FF?style=flat-square&logo=githubactions&logoColor=white" alt="CI" />
</p>

Full-stack automotive service center and fleet operations platform built to manage customers, vehicles, workshop bays, job cards (work orders), spare parts inventory, GST invoicing, preventive maintenance schedules, fuel efficiency logs, and workshop analytics — all behind role-based JWT authentication.

---

## Multi-Database Architecture (v2.0)

Every domain runs on its own dedicated, WAL-tuned database engine (`PRAGMA journal_mode=WAL`, `busy_timeout=5000`, `foreign_keys=ON`) so concurrent reads/writes and audit telemetry never lock operational transactions. Each URL can be independently pointed to PostgreSQL in production:

| Database | Env Variable | Stored Domain |
| :--- | :--- | :--- |
| **`identity.db`** | `IDENTITY_DATABASE_URL` | Users, RBAC accounts & customer profiles |
| **`fleet.db`** | `FLEET_DATABASE_URL` | Vehicles, maintenance schedules, reminders & fuel logs |
| **`workshop.db`** | `WORKSHOP_DATABASE_URL` | Service catalog, workshop bays, spare parts & work orders |
| **`billing.db`** | `BILLING_DATABASE_URL` | GST tax invoices (CGST/SGST) & payment ledger |
| **`telemetry.db`** | `TELEMETRY_DATABASE_URL` | Immutable audit trail isolated from business writes |

Inspect live latency, WAL mode, disk size, and per-table row counts at `GET /api/v1/system/databases` or inside the **Dashboard** and **Analytics & DBs** views.

---

## Core Features

- **Role-Based Access Control (RBAC)** — Secure bcrypt + JWT auth with `admin`, `advisor`, `mechanic`, and `customer` scopes.
- **Fleet & Customer Management** — Individual/corporate profiles, GSTIN, loyalty points, vehicle VIN/plate registry, insurance & PUC expiry tracking, monotonic odometer updates, and CSV exports.
- **Work Order Kanban & State Machine** — Visual 5-stage Kanban board (`pending → in_progress → waiting_parts → quality_check → completed → delivered`) with validated transitions, mechanic assignment, and live bay sync.
- **Live Workshop Bays & Service Catalog** — Standardized labor services with estimated turnaround hours and real-time bay occupancy.
- **Inventory with Auto-Deduction** — Adding spare parts to a job card automatically deducts stock (preventing negative inventory); removing restores stock. Low-stock alerts highlight items below reorder level.
- **GST Invoicing & Printable Receipts** — Splits labor and parts subtotals, applies discounts, computes **CGST 9% + SGST 9%**, records partial/full multi-mode payments (`UPI`, `Card`, `Cash`, `Bank Transfer`), and renders print-ready PDF invoices.
- **Preventive Maintenance & Fuel Logs** — Calculates next due dates/odometers (`upcoming` / `due` / `overdue`), manages service reminders, and plots real-world **km/L** efficiency from full-tank fill-ups.
- **Analytics & Audit Trail** — Recharts revenue vs. collections area chart, order stage distribution, top services, mechanic workload balance, and immutable audit logs.
- **Modern UX & Accessibility** — Real DSLR showroom photography with `Low-key`/`Studio` tone toggle, optional interactive 3D bay (`Photo`/`3D` switch), sortable keyboard-accessible tables, RBAC-filtered `Ctrl+K` command palette with quick actions, flash-free Dark/Light theme, `404` route page, dynamic document titles, skip-to-content link, and error retry states.

---

## Demo Accounts

All seeded accounts share the password **`Password@123`**:

| Role | Email | Access Scope |
| :--- | :--- | :--- |
| **Admin** | `admin@autopulse.in` | Full workshop control, pricing, users & audit logs |
| **Service Advisor** | `advisor@autopulse.in` | Customers, vehicles, job cards, billing & reminders |
| **Mechanic** | `mechanic@autopulse.in` | Assigned job cards, diagnosis & bay status |
| **Customer** | `customer@autopulse.in` | Owned vehicles, service history & GST invoices |

---

## Quick Start

### 1. Backend (FastAPI)
```bash
cd backend
uv venv .venv
uv pip install -r requirements-dev.txt --python .venv/Scripts/python.exe   # Windows
# Linux/macOS: uv pip install -r requirements-dev.txt --python .venv/bin/python

.venv/Scripts/uvicorn.exe app.main:app --reload --port 8000
```
Open API docs at `http://localhost:8000/docs`. The SQLite database initializes and seeds realistic demo data automatically on first launch.

### 2. Frontend (React + Vite)
```bash
cd frontend
npm ci
npm run dev
```
Open the app at `http://localhost:5173`.

### 3. Docker Compose
```bash
docker compose up --build -d
```
- UI: `http://localhost:8080`
- API: `http://localhost:8000/docs`

### 4. Automated Tests
```bash
cd backend
pytest -v

cd ../frontend
npm run typecheck && npm run build
```

---

## Documentation
- [Architecture Overview](docs/architecture.md)
- [Database Schema (ER Diagram)](docs/database-schema.md)
- [REST API Reference](docs/api.md)
- [Deployment Guide](docs/deployment.md)

## License
[MIT](LICENSE)

## Visual & Asset Credits
- **3D Carbon-Ceramic Brake Assembly** (`frontend/src/components/three/buildBrakeAssembly.ts` + `brakeTextures.ts` + `JetBlackHero3D.tsx` + `jetBlackShaders.ts`): Procedural CAD-style two-piece cross-drilled & J-slotted vented brake rotor (36 internal cooling vanes, 60 chamfered bores, CNC-fluted center hat, floating titanium H-bobbins, center-lock hub, rear wheel-bearing flange) with a sculpted 6-piston monobloc caliper (`AUTOPULSE` wordmark, open bridge windows, retaining pins, braided line + junction block), calibrated dyno torque-ring floor, 3 specs (`Cherry Ceramic`, `Smoke Track`, `Obsidian Spec`), `Spin`, and `RPM Heat` thermal glow mode in **Jet Black + Smoke Grey + Cherry Red**.
- **Studio HDRI** (`frontend/public/env/studio.hdr`): `studio_small_09` by **Poly Haven** (CC0).