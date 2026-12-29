# Database Schema

```mermaid
erDiagram
  USERS ||--o| CUSTOMERS : "links"
  USERS ||--o{ WORK_ORDERS : "assigned_mechanic"
  CUSTOMERS ||--o{ VEHICLES : "owns"
  CUSTOMERS ||--o{ WORK_ORDERS : "requests"
  CUSTOMERS ||--o{ INVOICES : "billed"
  VEHICLES ||--o{ WORK_ORDERS : "serviced_in"
  VEHICLES ||--o{ MAINTENANCE_SCHEDULES : "plans"
  VEHICLES ||--o{ FUEL_LOGS : "tracks"
  SERVICE_BAYS ||--o{ WORK_ORDERS : "hosts"
  WORK_ORDERS ||--o{ WORK_ORDER_ITEMS : "contains"
  WORK_ORDERS ||--o| INVOICES : "generates"
  INVOICES ||--o{ PAYMENTS : "settled_by"
  SERVICE_CATALOG ||--o{ WORK_ORDER_ITEMS : "rates"
  PARTS ||--o{ WORK_ORDER_ITEMS : "consumes"
```

All tables include normalized primary keys, indexed lookup columns (`registration_number`, `vin`, `sku`, `order_number`, `invoice_number`, `email`), and foreign-key constraints enabled on SQLite and PostgreSQL.
