# Architecture Overview (v2.0 — Multi-Database Cluster)

AutoPulse isolates every business domain into its own dedicated database engine for smooth concurrent operations, zero write-lock contention between audit telemetry and workshop transactions, and independent PostgreSQL scaling.

```mermaid
flowchart TB
  UI["React 19 + TypeScript + Recharts"] -->|Bearer JWT / REST| API["FastAPI v1 Routers"]
  API --> SVC["Domain Services & Cross-DB Orchestration"]
  SVC --> IDB[("identity.db — Users & Customers")]
  SVC --> FDB[("fleet.db — Vehicles, Schedules, Fuel")]
  SVC --> WDB[("workshop.db — Catalog, Bays, Parts, Orders")]
  SVC --> BDB[("billing.db — GST Invoices & Payments")]
  SVC --> TDB[("telemetry.db — Isolated Audit Logs")]
```

## Five Domain-Isolated Databases
| Database | Env Variable | Tables | Tuning |
| :--- | :--- | :--- | :--- |
| `identity.db` | `IDENTITY_DATABASE_URL` | `users`, `customers` | WAL + `busy_timeout=5000` + `foreign_keys=ON` |
| `fleet.db` | `FLEET_DATABASE_URL` | `vehicles`, `maintenance_schedules`, `service_reminders`, `fuel_logs` | WAL + `busy_timeout=5000` + `foreign_keys=ON` |
| `workshop.db` | `WORKSHOP_DATABASE_URL` | `service_catalog`, `service_bays`, `parts`, `work_orders`, `work_order_items` | WAL + `busy_timeout=5000` + `foreign_keys=ON` |
| `billing.db` | `BILLING_DATABASE_URL` | `invoices`, `payments` | WAL + `busy_timeout=5000` + `foreign_keys=ON` |
| `telemetry.db` | `TELEMETRY_DATABASE_URL` | `audit_logs` | WAL + isolated non-blocking writes |

Intra-database relationships enforce strict foreign keys. Cross-database links use indexed logical IDs validated at the API/service boundary and hydrated via batched dictionary lookups (zero N+1 queries). Monitor all five databases live via `GET /api/v1/system/databases` or the **Analytics & DBs** dashboard page.
