import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Download, Gauge } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { formatDate, formatNumber, humanizeStatus } from "../lib/format";
import { Badge, PageHeader, StatusPill } from "../components/ui/Display";
import { LicensePlate } from "../components/ui/LicensePlate";
import { Button, Field, Input, Select } from "../components/ui/FormControls";
import { DataTable, type Column } from "../components/ui/DataTable";
import { Pagination, SearchFilterBar } from "../components/ui/FilterControls";
import { Modal } from "../components/ui/Modal";
import type { Customer, FuelType, Paginated, Vehicle } from "../types";

export function VehiclesPage() {
  const { canManage } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [data, setData] = useState<Paginated<Vehicle>>({ items: [], total: 0, page: 1, page_size: 24 });
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState("");
  const [fuelFilter, setFuelFilter] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    customer_id: "", registration_number: "", vin: "", make: "", model: "",
    year: "2024", color: "", fuel_type: "petrol" as FuelType, transmission: "automatic",
    odometer_km: "0", insurance_expiry: "", puc_expiry: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), page_size: "24" });
      if (search.trim()) qs.set("search", search.trim());
      if (fuelFilter) qs.set("fuel_type", fuelFilter);
      setData(await api.get<Paginated<Vehicle>>(`/vehicles?${qs}`));
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to load vehicles", "error");
    } finally {
      setLoading(false);
    }
  }, [page, search, fuelFilter, notify]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (canManage) {
      api.get<Paginated<Customer>>("/customers?page_size=100").then((r) => setCustomers(r.items)).catch(() => {});
    }
  }, [canManage]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    try {
      await api.post("/vehicles", {
        customer_id: Number(form.customer_id),
        registration_number: form.registration_number,
        vin: form.vin,
        make: form.make,
        model: form.model,
        year: Number(form.year),
        color: form.color || undefined,
        fuel_type: form.fuel_type,
        transmission: form.transmission,
        odometer_km: Number(form.odometer_km),
        insurance_expiry: form.insurance_expiry || undefined,
        puc_expiry: form.puc_expiry || undefined,
      });
      notify("Vehicle registered to fleet.");
      setModalOpen(false);
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not register vehicle", "error");
    }
  }

  const columns: Column<Vehicle>[] = [
    {
      key: "plate", header: "Registration", sortValue: (v) => v.registration_number,
      render: (v) => (
        <div>
          <LicensePlate plate={v.registration_number} size="xs" />
          <p className="text-[11px] font-mono text-[var(--text-muted)]">{v.vin}</p>
        </div>
      ),
    },
    {
      key: "vehicle", header: "Vehicle", sortValue: (v) => `${v.year} ${v.make} ${v.model}`,
      render: (v) => (
        <div>
          <p className="font-medium text-[var(--text-primary)]">{v.year} {v.make} {v.model}</p>
          <p className="text-xs text-[var(--text-muted)]">{v.customer_name || "—"} · {v.color || "Standard"}</p>
        </div>
      ),
    },
    {
      key: "fuel", header: "Fuel", sortValue: (v) => v.fuel_type,
      render: (v) => <Badge variant={v.fuel_type === "electric" ? "success" : "neutral"}>{humanizeStatus(v.fuel_type)}</Badge>,
    },
    {
      key: "odometer", header: "Odometer", sortValue: (v) => v.odometer_km,
      render: (v) => <span className="inline-flex items-center gap-1 text-xs tabular-nums text-[var(--text-secondary)]"><Gauge className="h-3.5 w-3.5" /> {formatNumber(v.odometer_km)} km</span>,
    },
    {
      key: "insurance", header: "Insurance Exp.", sortValue: (v) => v.insurance_expiry || "",
      render: (v) => <span className="text-xs text-[var(--text-muted)]">{formatDate(v.insurance_expiry)}</span>,
    },
    {
      key: "status", header: "Status", sortValue: (v) => v.status,
      render: (v) => <StatusPill status={v.status} />,
    },
  ];

  return (
    <div>
      <PageHeader
        title="Fleet Vehicles"
        subtitle="Registry of serviced and active vehicles with VIN, odometer & compliance dates."
        actions={
          <>
            {canManage && (
              <Button variant="secondary" size="sm" onClick={() => api.downloadCsv("/vehicles/export/csv", "vehicles.csv").catch((e) => notify(e.message, "error"))}>
                <Download className="h-4 w-4" /> Export CSV
              </Button>
            )}
            {canManage && (
              <Button size="sm" onClick={() => { setForm((f) => ({ ...f, customer_id: customers[0] ? String(customers[0].id) : "" })); setModalOpen(true); }}>
                <Plus className="h-4 w-4" /> Register Vehicle
              </Button>
            )}
          </>
        }
      />

      <SearchFilterBar value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search plate, VIN, make, or model...">
        <Select value={fuelFilter} onChange={(e) => { setFuelFilter(e.target.value); setPage(1); }} className="w-36">
          <option value="">All Fuels</option>
          <option value="petrol">Petrol</option>
          <option value="diesel">Diesel</option>
          <option value="electric">Electric</option>
          <option value="hybrid">Hybrid</option>
          <option value="cng">CNG</option>
        </Select>
      </SearchFilterBar>

      <DataTable columns={columns} rows={data.items} loading={loading} onRowClick={(v) => navigate(`/vehicles/${v.id}`)} />
      <Pagination page={page} pageSize={data.page_size} total={data.total} onPageChange={setPage} />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Register Vehicle" size="lg">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Owner (Customer)">
              <Select value={form.customer_id} onChange={(e) => setForm({ ...form, customer_id: e.target.value })} required>
                <option value="">Select customer...</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.full_name} ({c.phone})</option>)}
              </Select>
            </Field>
            <Field label="Registration Plate"><Input value={form.registration_number} onChange={(e) => setForm({ ...form, registration_number: e.target.value })} placeholder="MH-12-AB-1234" required /></Field>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <Field label="Make"><Input value={form.make} onChange={(e) => setForm({ ...form, make: e.target.value })} placeholder="Hyundai" required /></Field>
            <Field label="Model"><Input value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} placeholder="Creta SX(O)" required /></Field>
            <Field label="Year"><Input type="number" value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} required /></Field>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <Field label="VIN / Chassis #"><Input value={form.vin} onChange={(e) => setForm({ ...form, vin: e.target.value })} required /></Field>
            <Field label="Fuel Type">
              <Select value={form.fuel_type} onChange={(e) => setForm({ ...form, fuel_type: e.target.value as FuelType })}>
                <option value="petrol">Petrol</option>
                <option value="diesel">Diesel</option>
                <option value="electric">Electric</option>
                <option value="hybrid">Hybrid</option>
                <option value="cng">CNG</option>
              </Select>
            </Field>
            <Field label="Odometer (km)"><Input type="number" value={form.odometer_km} onChange={(e) => setForm({ ...form, odometer_km: e.target.value })} required /></Field>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <Field label="Color"><Input value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} placeholder="Pearl White" /></Field>
            <Field label="Insurance Expiry"><Input type="date" value={form.insurance_expiry} onChange={(e) => setForm({ ...form, insurance_expiry: e.target.value })} /></Field>
            <Field label="PUC Expiry"><Input type="date" value={form.puc_expiry} onChange={(e) => setForm({ ...form, puc_expiry: e.target.value })} /></Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Register Vehicle</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
