# Architecture Overview

AutoPulse separates responsibilities into a clean REST API layer (`backend/`) and a typed single-page application (`frontend/`).

```mermaid
flowchart LR
  UI["React 19 + TypeScript + Recharts"] -->|Bearer JWT / REST| API["FastAPI v1 Routers"]
  API --> SVC["Domain Services (Billing, Inventory, Workflow, Analytics)"]
  SVC --> ORM["SQLAlchemy 2.0 ORM"]
  ORM --> DB[("SQLite / PostgreSQL")]
```

## Key Design Decisions
- **Thin Routers, Fat Services**: Routers handle HTTP parsing, auth dependencies, and status codes; business rules (state machine transitions, GST splits, stock deductions, mileage computation) live inside `backend/app/services/`.
- **State-Machine Work Orders**: `ALLOWED_TRANSITIONS` prevents invalid leaps such as moving directly from `pending` to `delivered`.
- **Automatic Side Effects**: Adding/removing spare parts on a work order atomically adjusts `parts.quantity_in_stock`; status updates synchronize `service_bays.status` and `vehicles.status`.
- **Role-Based Security**: `require_roles(...)` enforces server-side RBAC for `admin`, `advisor`, `mechanic`, and `customer` roles.
- **Zero-Setup Persistence**: Defaults to SQLite with foreign-key enforcement (`PRAGMA foreign_keys=ON`) and idempotent seeding; set `DATABASE_URL` to switch to PostgreSQL.
