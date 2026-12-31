import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Plus, CheckCircle2, Fuel, CalendarClock, AlertTriangle, BellRing, X } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { formatDate, formatINRPrecise, formatNumber } from "../lib/format";
import { Badge, PageHeader, StatCard, StatusPill } from "../components/ui/Display";
import { Button, Field, Input, Select } from "../components/ui/FormControls";
import { DataTable, type Column } from "../components/ui/DataTable";
import { Modal } from "../components/ui/Modal";
import type { FuelLog, MaintenanceSchedule, Paginated, ServiceReminder, Vehicle } from "../types";

export function MaintenanceFuelPage() {
  const { isStaff, canManage } = useAuth();
  const { notify } = useToast();

  const [tab, setTab] = useState<"schedules" | "reminders" | "fuel">("schedules");
  const [schedules, setSchedules] = useState<MaintenanceSchedule[]>([]);
  const [reminders, setReminders] = useState<ServiceReminder[]>([]);
  const [fuelLogs, setFuelLogs] = useState<FuelLog[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [fuelOpen, setFuelOpen] = useState(false);
  const [schOpen, setSchOpen] = useState(false);

  const [fuelForm, setFuelForm] = useState({ vehicle_id: "", fill_date: new Date().toISOString().slice(0, 10), odometer_km: "", liters: "", total_cost: "", station: "" });
  const [schForm, setSchForm] = useState({ vehicle_id: "", service_name: "", interval_km: "10000", interval_days: "180", last_service_date: new Date().toISOString().slice(0, 10), last_service_km: "0" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, r, f, v] = await Promise.all([
        api.get<MaintenanceSchedule[]>("/maintenance/schedules"),
        api.get<ServiceReminder[]>("/maintenance/reminders"),
        api.get<FuelLog[]>("/fuel-logs"),
        api.get<Paginated<Vehicle>>("/vehicles?page_size=100"),
      ]);
      setSchedules(s);
      setReminders(r);
      setFuelLogs(f);
      setVehicles(v.items);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to load maintenance data", "error");
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => { void load(); }, [load]);

  const metrics = useMemo(() => {
    const overdueSchedules = schedules.filter((s) => s.due_state === "overdue").length;
    const openReminders = reminders.filter((r) => r.status === "due" || r.status === "overdue").length;
    const effValues = fuelLogs.map((f) => f.km_per_liter).filter((v): v is number => v !== null && v !== undefined && v > 0);
    const avgKmpl = effValues.length ? effValues.reduce((a, b) => a + b, 0) / effValues.length : null;
    return { overdueSchedules, openReminders, avgKmpl };
  }, [schedules, reminders, fuelLogs]);

  async function addFuel(e: FormEvent) {
    e.preventDefault();
    try {
      await api.post("/fuel-logs", {
        vehicle_id: Number(fuelForm.vehicle_id), fill_date: fuelForm.fill_date,
        odometer_km: Number(fuelForm.odometer_km), liters: Number(fuelForm.liters),
        total_cost: Number(fuelForm.total_cost), station: fuelForm.station || undefined, full_tank: true,
      });
      notify("Fuel log added.");
      setFuelOpen(false);
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to save fuel log", "error");
    }
  }

  async function addSchedule(e: FormEvent) {
    e.preventDefault();
    try {
      await api.post("/maintenance/schedules", {
        vehicle_id: Number(schForm.vehicle_id), service_name: schForm.service_name,
        interval_km: Number(schForm.interval_km), interval_days: Number(schForm.interval_days),
        last_service_date: schForm.last_service_date, last_service_km: Number(schForm.last_service_km),
      });
      notify("Maintenance schedule created.");
      setSchOpen(false);
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not create schedule", "error");
    }
  }

  async function markReminder(r: ServiceReminder, status: "completed" | "dismissed") {
    try {
      await api.patch(`/maintenance/reminders/${r.id}/status`, { status });
      notify(`Reminder marked ${status}.`);
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Update failed", "error");
    }
  }

  const schCols: Column<MaintenanceSchedule>[] = [
    { key: "veh", header: "Vehicle", sortValue: (s) => s.vehicle_plate || "", render: (s) => <div><p className="font-mono text-xs font-semibold text-[var(--accent)]">{s.vehicle_plate}</p><p className="text-[11px] text-[var(--text-muted)]">{s.vehicle_label}</p></div> },
    { key: "svc", header: "Service Plan", sortValue: (s) => s.service_name, render: (s) => <span className="font-medium text-xs">{s.service_name}</span> },
    { key: "int", header: "Interval", render: (s) => <span className="text-xs text-[var(--text-muted)]">{s.interval_km ? `${formatNumber(s.interval_km)} km` : ""} / {s.interval_days} days</span> },
    { key: "due", header: "Next Due", sortValue: (s) => s.next_due_date || "", render: (s) => <div className="text-xs tabular-nums"><p>{formatDate(s.next_due_date)}</p><p className="text-[11px] text-[var(--text-muted)]">{s.next_due_km ? `${formatNumber(s.next_due_km)} km` : "—"}</p></div> },
    { key: "state", header: "State", sortValue: (s) => s.due_state, render: (s) => <StatusPill status={s.due_state} /> },
  ];

  const remCols: Column<ServiceReminder>[] = [
    { key: "veh", header: "Plate", sortValue: (r) => r.vehicle_plate || "", render: (r) => <span className="font-mono text-xs text-[var(--accent)]">{r.vehicle_plate}</span> },
    { key: "title", header: "Reminder", sortValue: (r) => r.title, render: (r) => <div><p className="font-medium text-xs">{r.title}</p><p className="text-[11px] text-[var(--text-muted)]">{r.message}</p></div> },
    { key: "date", header: "Due Date", sortValue: (r) => r.due_date, render: (r) => <span className="text-xs">{formatDate(r.due_date)}</span> },
    { key: "st", header: "Status", sortValue: (r) => r.status, render: (r) => <StatusPill status={r.status} /> },
    ...(canManage ? [{
      key: "act", header: "",
      render: (r: ServiceReminder) => r.status !== "completed" && r.status !== "dismissed" ? (
        <div className="flex items-center justify-end gap-1.5">
          <Button size="sm" variant="secondary" onClick={() => markReminder(r, "completed")}><CheckCircle2 className="h-3.5 w-3.5" /> Done</Button>
          <Button size="sm" variant="ghost" aria-label={`Dismiss ${r.title}`} onClick={() => markReminder(r, "dismissed")}><X className="h-3.5 w-3.5" /></Button>
        </div>
      ) : null,
    }] : []),
  ];

  const fuelCols: Column<FuelLog>[] = [
    { key: "veh", header: "Vehicle", sortValue: (f) => f.vehicle_plate || "", render: (f) => <span className="font-mono text-xs text-[var(--accent)]">{f.vehicle_plate}</span> },
    { key: "date", header: "Date", sortValue: (f) => f.fill_date, render: (f) => <span className="text-xs">{formatDate(f.fill_date)}</span> },
    { key: "odo", header: "Odometer", sortValue: (f) => f.odometer_km, render: (f) => <span className="text-xs tabular-nums">{formatNumber(f.odometer_km)} km</span> },
    { key: "qty", header: "Liters", sortValue: (f) => f.liters, render: (f) => <span className="text-xs tabular-nums">{f.liters.toFixed(1)} L</span> },
    { key: "cost", header: "Total Cost", sortValue: (f) => f.total_cost, render: (f) => <span className="text-xs font-semibold tabular-nums">{formatINRPrecise(f.total_cost)}</span> },
    { key: "rate", header: "₹/L", sortValue: (f) => f.cost_per_liter, render: (f) => <span className="text-xs text-[var(--text-muted)] tabular-nums">{formatINRPrecise(f.cost_per_liter)}</span> },
    { key: "eff", header: "Efficiency", sortValue: (f) => f.km_per_liter ?? -1, render: (f) => f.km_per_liter ? <Badge variant="success">{f.km_per_liter} km/L</Badge> : <span className="text-xs text-[var(--text-muted)]">—</span> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Preventive Maintenance & Fuel Logs"
        subtitle="Interval-based service plans, overdue reminders, and real-world km/L efficiency tracking."
        actions={
          <div className="flex flex-wrap gap-2">
            {canManage && <Button size="sm" variant="secondary" onClick={() => setSchOpen(true)}><CalendarClock className="h-4 w-4" /> Add Schedule</Button>}
            {isStaff && <Button size="sm" onClick={() => setFuelOpen(true)}><Fuel className="h-4 w-4" /> Log Fuel</Button>}
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Overdue Plans" value={metrics.overdueSchedules} subtext={`of ${schedules.length} schedules`} icon={<AlertTriangle className="h-5 w-5" />} tone={metrics.overdueSchedules > 0 ? "danger" : "success"} />
        <StatCard label="Due Reminders" value={metrics.openReminders} subtext={`of ${reminders.length} reminders`} icon={<BellRing className="h-5 w-5" />} tone={metrics.openReminders > 0 ? "warning" : "success"} />
        <StatCard label="Avg Efficiency" value={metrics.avgKmpl ? `${metrics.avgKmpl.toFixed(1)} km/L` : "—"} subtext={`across ${fuelLogs.length} fill-ups`} icon={<Fuel className="h-5 w-5" />} tone="copper" />
      </div>

      <div className="flex flex-wrap gap-2 border-b border-[var(--border-color)] pb-3">
        {(["schedules", "reminders", "fuel"] as const).map((t) => (
          <Button key={t} size="sm" variant={tab === t ? "primary" : "ghost"} onClick={() => setTab(t)}>
            {t === "schedules" ? `Schedules (${schedules.length})` : t === "reminders" ? `Reminders (${reminders.length})` : `Fuel Logs (${fuelLogs.length})`}
          </Button>
        ))}
      </div>

      {tab === "schedules" && <DataTable columns={schCols} rows={schedules} loading={loading} />}
      {tab === "reminders" && <DataTable columns={remCols} rows={reminders} loading={loading} />}
      {tab === "fuel" && <DataTable columns={fuelCols} rows={fuelLogs} loading={loading} />}

      <Modal open={fuelOpen} onClose={() => setFuelOpen(false)} title="Log Fuel Fill-up">
        <form onSubmit={addFuel} className="space-y-4">
          <Field label="Vehicle">
            <Select value={fuelForm.vehicle_id} onChange={(e) => setFuelForm({ ...fuelForm, vehicle_id: e.target.value })} required>
              <option value="">Select vehicle...</option>
              {vehicles.map((v) => <option key={v.id} value={v.id}>{v.registration_number} — {v.make} {v.model}</option>)}
            </Select>
          </Field>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Fill Date"><Input type="date" value={fuelForm.fill_date} onChange={(e) => setFuelForm({ ...fuelForm, fill_date: e.target.value })} required /></Field>
            <Field label="Odometer (km)"><Input type="number" value={fuelForm.odometer_km} onChange={(e) => setFuelForm({ ...fuelForm, odometer_km: e.target.value })} required /></Field>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Liters"><Input type="number" step="0.1" value={fuelForm.liters} onChange={(e) => setFuelForm({ ...fuelForm, liters: e.target.value })} required /></Field>
            <Field label="Total Cost (INR)"><Input type="number" step="0.01" value={fuelForm.total_cost} onChange={(e) => setFuelForm({ ...fuelForm, total_cost: e.target.value })} required /></Field>
          </div>
          <Field label="Fuel Station"><Input value={fuelForm.station} onChange={(e) => setFuelForm({ ...fuelForm, station: e.target.value })} placeholder="Shell / IndianOil" /></Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setFuelOpen(false)}>Cancel</Button>
            <Button type="submit"><Plus className="h-4 w-4" /> Save Log</Button>
          </div>
        </form>
      </Modal>

      <Modal open={schOpen} onClose={() => setSchOpen(false)} title="Add Maintenance Schedule">
        <form onSubmit={addSchedule} className="space-y-4">
          <Field label="Vehicle">
            <Select value={schForm.vehicle_id} onChange={(e) => setSchForm({ ...schForm, vehicle_id: e.target.value })} required>
              <option value="">Select vehicle...</option>
              {vehicles.map((v) => <option key={v.id} value={v.id}>{v.registration_number} — {v.make} {v.model}</option>)}
            </Select>
          </Field>
          <Field label="Service Name"><Input value={schForm.service_name} onChange={(e) => setSchForm({ ...schForm, service_name: e.target.value })} placeholder="Brake Fluid Replacement" required /></Field>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Interval (km)"><Input type="number" value={schForm.interval_km} onChange={(e) => setSchForm({ ...schForm, interval_km: e.target.value })} /></Field>
            <Field label="Interval (days)"><Input type="number" value={schForm.interval_days} onChange={(e) => setSchForm({ ...schForm, interval_days: e.target.value })} /></Field>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Last Service Date"><Input type="date" value={schForm.last_service_date} onChange={(e) => setSchForm({ ...schForm, last_service_date: e.target.value })} /></Field>
            <Field label="Last Service km"><Input type="number" value={schForm.last_service_km} onChange={(e) => setSchForm({ ...schForm, last_service_km: e.target.value })} /></Field>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setSchOpen(false)}>Cancel</Button>
            <Button type="submit">Save Schedule</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}