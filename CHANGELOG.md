# Changelog

## [1.0.0] - 2026-12-29
### Added
- FastAPI v1 REST API with SQLAlchemy 2.0 ORM, SQLite default, and PostgreSQL compatibility.
- JWT authentication with bcrypt password hashing and 4-role RBAC (`admin`, `advisor`, `mechanic`, `customer`).
- Customers, vehicles, odometer validation, service catalog, and live workshop bay occupancy modules.
- Work order (job card) lifecycle with state machine transitions, labor/part line items, and automatic inventory stock sync.
- GST invoice generation (CGST 9% + SGST 9%), partial/full multi-mode payment tracking, and print-ready receipt view.
- Preventive maintenance schedules, service reminders, fuel efficiency (km/L) tracker, CSV exports, and audit logs.
- React 19 + TypeScript + Tailwind CSS v4 frontend with dark/light mode, Kanban board, Ctrl+K command palette, Recharts analytics, lazy-loaded routes, and vendor chunk splitting.
- Automated pytest suite, Dockerfiles, Docker Compose, GitHub Actions CI, startup scripts, and technical documentation.
