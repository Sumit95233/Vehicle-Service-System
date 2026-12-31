export type UserRole = "admin" | "advisor" | "mechanic" | "customer";
export type FuelType = "petrol" | "diesel" | "electric" | "hybrid" | "cng";
export type VehicleStatus = "active" | "in_service" | "maintenance_due" | "inactive";
export type BayStatus = "available" | "occupied" | "maintenance";
export type WorkOrderStatus = "pending" | "in_progress" | "waiting_parts" | "quality_check" | "completed" | "delivered" | "cancelled";
export type WorkOrderPriority = "low" | "normal" | "high" | "urgent";
export type WorkOrderItemType = "service" | "part";
export type InvoiceStatus = "unpaid" | "partial" | "paid" | "void";
export type PaymentMethod = "cash" | "upi" | "card" | "bank_transfer";
export type ReminderStatus = "upcoming" | "due" | "overdue" | "completed" | "dismissed";

export interface User {
  id: number;
  full_name: string;
  email: string;
  phone?: string | null;
  role: UserRole;
  specialization?: string | null;
  is_active: boolean;
  created_at: string;
}

export interface DemoAccount {
  role: UserRole;
  name: string;
  email: string;
  password: string;
  hint: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

export interface Customer {
  id: number;
  user_id?: number | null;
  full_name: string;
  email: string;
  phone: string;
  address?: string | null;
  city?: string | null;
  gst_number?: string | null;
  loyalty_points: number;
  notes?: string | null;
  created_at: string;
  vehicle_count: number;
  open_orders: number;
}

export interface Vehicle {
  id: number;
  customer_id: number;
  registration_number: string;
  vin: string;
  make: string;
  model: string;
  year: number;
  color?: string | null;
  fuel_type: FuelType;
  transmission: string;
  odometer_km: number;
  status: VehicleStatus;
  insurance_expiry?: string | null;
  puc_expiry?: string | null;
  notes?: string | null;
  created_at: string;
  customer_name?: string | null;
  service_count: number;
}

export interface ServiceCatalogItem {
  id: number;
  code: string;
  name: string;
  category: string;
  description?: string | null;
  base_price: number;
  estimated_hours: number;
  gst_rate: number;
  is_active: boolean;
}

export interface ServiceBay {
  id: number;
  code: string;
  name: string;
  bay_type: string;
  status: BayStatus;
  active_order_number?: string | null;
  active_vehicle_plate?: string | null;
}

export interface Part {
  id: number;
  sku: string;
  name: string;
  category: string;
  brand?: string | null;
  supplier?: string | null;
  unit_cost: number;
  unit_price: number;
  quantity_in_stock: number;
  reorder_level: number;
  bin_location?: string | null;
  is_active: boolean;
  is_low_stock: boolean;
  updated_at: string;
}

export interface WorkOrderItem {
  id: number;
  work_order_id: number;
  item_type: WorkOrderItemType;
  service_id?: number | null;
  part_id?: number | null;
  description: string;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export interface WorkOrder {
  id: number;
  order_number: string;
  customer_id: number;
  vehicle_id: number;
  mechanic_id?: number | null;
  bay_id?: number | null;
  status: WorkOrderStatus;
  priority: WorkOrderPriority;
  odometer_in_km: number;
  complaint: string;
  diagnosis?: string | null;
  internal_notes?: string | null;
  promised_date?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  estimated_total: number;
  created_at: string;
  updated_at: string;
  customer_name?: string | null;
  vehicle_label?: string | null;
  registration_number?: string | null;
  mechanic_name?: string | null;
  bay_code?: string | null;
  has_invoice: boolean;
  invoice_id?: number | null;
  items: WorkOrderItem[];
}

export interface Payment {
  id: number;
  invoice_id: number;
  amount: number;
  method: PaymentMethod;
  reference_number?: string | null;
  notes?: string | null;
  paid_at: string;
}

export interface Invoice {
  id: number;
  invoice_number: string;
  work_order_id: number;
  customer_id: number;
  subtotal_labor: number;
  subtotal_parts: number;
  discount_amount: number;
  taxable_amount: number;
  gst_rate: number;
  cgst_amount: number;
  sgst_amount: number;
  total_amount: number;
  amount_paid: number;
  balance_due: number;
  status: InvoiceStatus;
  issued_date: string;
  due_date?: string | null;
  notes?: string | null;
  created_at: string;
  customer_name?: string | null;
  customer_phone?: string | null;
  customer_email?: string | null;
  customer_address?: string | null;
  customer_gst?: string | null;
  order_number?: string | null;
  vehicle_label?: string | null;
  registration_number?: string | null;
  payments: Payment[];
}

export interface InvoicePrintPayload {
  invoice: Invoice;
  items: WorkOrderItem[];
  company_name: string;
  company_gstin: string;
  company_address: string;
  company_phone: string;
  company_email: string;
}

export interface MaintenanceSchedule {
  id: number;
  vehicle_id: number;
  service_name: string;
  interval_km?: number | null;
  interval_days?: number | null;
  last_service_date?: string | null;
  last_service_km: number;
  next_due_date?: string | null;
  next_due_km?: number | null;
  is_active: boolean;
  notes?: string | null;
  vehicle_plate?: string | null;
  vehicle_label?: string | null;
  current_odometer_km?: number | null;
  due_state: "upcoming" | "due" | "overdue";
}

export interface ServiceReminder {
  id: number;
  vehicle_id: number;
  schedule_id?: number | null;
  title: string;
  due_date: string;
  status: ReminderStatus;
  message?: string | null;
  created_at: string;
  vehicle_plate?: string | null;
}

export interface FuelLog {
  id: number;
  vehicle_id: number;
  fill_date: string;
  odometer_km: number;
  liters: number;
  total_cost: number;
  station?: string | null;
  full_tank: boolean;
  created_at: string;
  vehicle_plate?: string | null;
  cost_per_liter: number;
  km_per_liter?: number | null;
}

export interface AuditLog {
  id: number;
  actor_id?: number | null;
  actor_email: string;
  action: string;
  entity_type: string;
  entity_id?: string | null;
  summary: string;
  created_at: string;
}

export interface DashboardSummary {
  total_customers: number;
  total_vehicles: number;
  active_work_orders: number;
  completed_this_month: number;
  low_stock_parts: number;
  overdue_reminders: number;
  available_bays: number;
  total_bays: number;
  total_revenue: number;
  outstanding_balance: number;
  avg_ticket_value: number;
  revenue_trend: { month: string; revenue: number; collected: number; invoices: number }[];
  order_status_breakdown: { status: string; count: number }[];
  top_services: { name: string; count: number; revenue: number }[];
  mechanic_workload: { mechanic_id: number; name: string; active_orders: number; completed_orders: number }[];
  fuel_spend_total: number;
}

export interface DatabaseTableStat {
  name: string;
  rows: number;
}

export interface DatabaseNodeHealth {
  key: string;
  label: string;
  purpose: string;
  engine: string;
  target: string;
  journal_mode: string;
  status: "online" | "degraded";
  latency_ms: number;
  size_kb: number;
  table_count: number;
  total_rows: number;
  tables: DatabaseTableStat[];
  error?: string;
}

export interface DatabaseClusterStatus {
  architecture: string;
  online_count: number;
  total_count: number;
  total_rows: number;
  databases: DatabaseNodeHealth[];
}
