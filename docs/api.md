# REST API Reference

Base URL: `/api/v1` · Interactive OpenAPI Docs: `/docs`

| Domain | Endpoints |
| :--- | :--- |
| Health | `GET /health` |
| Auth | `GET /auth/demo-accounts`, `POST /auth/register`, `POST /auth/login`, `GET /auth/me` |
| Users | `GET /users/mechanics`, `GET /users`, `POST /users`, `PATCH /users/{id}` |
| Customers | `GET /customers`, `GET /customers/{id}`, `POST /customers`, `PATCH /customers/{id}`, `DELETE /customers/{id}` |
| Vehicles | `GET /vehicles`, `GET /vehicles/{id}`, `POST /vehicles`, `PATCH /vehicles/{id}`, `PATCH /vehicles/{id}/odometer`, `DELETE /vehicles/{id}`, `GET /vehicles/export/csv` |
| Catalog | `GET /services`, `POST /services`, `PATCH /services/{id}` |
| Bays | `GET /bays`, `POST /bays`, `PATCH /bays/{id}` |
| Inventory | `GET /parts`, `POST /parts`, `PATCH /parts/{id}`, `POST /parts/{id}/adjust` |
| Work Orders | `GET /work-orders`, `GET /work-orders/{id}`, `POST /work-orders`, `PATCH /work-orders/{id}`, `PATCH /work-orders/{id}/status`, `POST /work-orders/{id}/items`, `DELETE /work-orders/{id}/items/{item_id}`, `GET /work-orders/export/csv` |
| Invoices | `GET /invoices`, `GET /invoices/{id}`, `GET /invoices/{id}/print`, `POST /invoices`, `POST /invoices/{id}/payments`, `GET /invoices/export/csv` |
| Maintenance | `GET /maintenance/schedules`, `POST /maintenance/schedules`, `PATCH /maintenance/schedules/{id}`, `GET /maintenance/reminders`, `POST /maintenance/reminders`, `PATCH /maintenance/reminders/{id}/status` |
| Fuel Logs | `GET /fuel-logs`, `POST /fuel-logs` |
| Analytics & Audit | `GET /analytics/dashboard`, `GET /audit-logs` |
