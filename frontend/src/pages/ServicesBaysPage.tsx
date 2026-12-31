import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Plus, Clock, Wrench, Pencil } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { formatINR, humanizeStatus } from "../lib/format";
import { Badge, Card, PageHeader, StatusPill } from "../components/ui/Display";
import { Button, Field, Input, Select } from "../components/ui/FormControls";
import { DataTable, type Column } from "../components/ui/DataTable";
import { Modal } from "../components/ui/Modal";
import type { BayStatus, ServiceBay, ServiceCatalogItem } from "../types";

export function ServicesBaysPage() {
  const { canManage } = useAuth();
  const { notify } = useToast();
  const [services, setServices] = useState<ServiceCatalogItem[]>([]);
  const [bays, setBays] = useState<ServiceBay[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceCatalogItem | null>(null);
  const [form, setForm] = useState({ code: "", name: "", category: "Maintenance", base_price: "", estimated_hours: "1.5", description: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, b] = await Promise.all([api.get<ServiceCatalogItem[]>("/services"), api.get<ServiceBay[]>("/bays")]);
      setServices(s);
      setBays(b);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to load services and bays", "error");
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => { void load(); }, [load]);

  function openCreate() {
    setEditing(null);
    setForm({ code: "", name: "", category: "Maintenance", base_price: "", estimated_hours: "1.5", description: "" });
    setModalOpen(true);
  }

  function openEdit(item: ServiceCatalogItem) {
    setEditing(item);
    setForm({
      code: item.code,
      name: item.name,
      category: item.category,
      base_price: String(item.base_price),
      estimated_hours: String(item.estimated_hours),
      description: item.description || "",
    });
    setModalOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    try {
      if (editing) {
        await api.patch(`/services/${editing.id}`, {
          name: form.name,
          category: form.category,
          base_price: Number(form.base_price),
          estimated_hours: Number(form.estimated_hours),
          description: form.description || undefined,
        });
        notify(`Updated ${editing.code}.`);
      } else {
        await api.post("/services", {
          code: form.code, name: form.name, category: form.category,
          base_price: Number(form.base_price), estimated_hours: Number(form.estimated_hours), description: form.description || undefined,
        });
        notify("Service added to catalog.");
      }
      setModalOpen(false);
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to save service", "error");
    }
  }

  async function setBayStatus(bay: ServiceBay, status: BayStatus) {
    try {
      await api.patch(`/bays/${bay.id}`, { status });
      notify(`${bay.code} set to ${humanizeStatus(status)}.`);
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not update bay", "error");
    }
  }

  const availCount = bays.filter((b) => b.status === "available").length;
  const occCount = bays.filter((b) => b.status === "occupied").length;
  const maintCount = bays.filter((b) => b.status === "maintenance").length;

  const columns: Column<ServiceCatalogItem>[] = [
    { key: "code", header: "Code", sortValue: (s) => s.code, render: (s) => <span className="font-mono text-xs text-[var(--accent)]">{s.code}</span> },
    { key: "name", header: "Service", sortValue: (s) => s.name, render: (s) => <div><p className="font-medium">{s.name}</p><p className="text-xs text-[var(--text-muted)]">{s.description || "—"}</p></div> },
    { key: "cat", header: "Category", sortValue: (s) => s.category, render: (s) => <Badge variant="info">{s.category}</Badge> },
    { key: "hours", header: "Est. Time", sortValue: (s) => s.estimated_hours, render: (s) => <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]"><Clock className="h-3.5 w-3.5" /> {s.estimated_hours} hrs</span> },
    { key: "price", header: "Standard Rate", sortValue: (s) => s.base_price, render: (s) => <span className="font-semibold tabular-nums">{formatINR(s.base_price)}</span> },
    ...(canManage ? [{
      key: "edit", header: "",
      render: (s: ServiceCatalogItem) => (
        <Button size="sm" variant="ghost" aria-label={`Edit ${s.name}`} onClick={(e) => { e.stopPropagation(); openEdit(s); }}>
          <Pencil className="h-3.5 w-3.5" />
        </Button>
      ),
    }] : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Service Catalog & Workshop Bays"
        subtitle="Standardized labor rates, estimated turnaround times, and real-time bay availability."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="success">{availCount} Available</Badge>
            <Badge variant="copper">{occCount} Occupied</Badge>
            {maintCount > 0 && <Badge variant="warning">{maintCount} Maint.</Badge>}
            {canManage && <Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> Add Service</Button>}
          </div>
        }
      />

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {bays.map((bay) => (
          <Card key={bay.id} className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wrench className="h-4 w-4 text-[var(--accent)]" />
                <span className="font-mono text-xs font-semibold">{bay.code}</span>
              </div>
              <StatusPill status={bay.status} />
            </div>
            <div>
              <p className="font-medium">{bay.name}</p>
              <p className="text-xs text-[var(--text-muted)]">
                {bay.active_vehicle_plate ? `Serving ${bay.active_vehicle_plate} (${bay.active_order_number})` : `Type: ${humanizeStatus(bay.bay_type)}`}
              </p>
            </div>
            {canManage && (
              <Select value={bay.status} onChange={(e) => setBayStatus(bay, e.target.value as BayStatus)} className="text-xs py-1.5" aria-label={`Status for ${bay.code}`}>
                <option value="available">Available</option>
                <option value="occupied">Occupied</option>
                <option value="maintenance">Maintenance</option>
              </Select>
            )}
          </Card>
        ))}
      </div>

      <DataTable columns={columns} rows={services} loading={loading} onRowClick={canManage ? openEdit : undefined} />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit Service — ${editing.code}` : "Add Catalog Service"}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Service Code"><Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="SRV-SUS1" disabled={Boolean(editing)} required /></Field>
            <Field label="Category"><Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} required /></Field>
          </div>
          <Field label="Service Name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></Field>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Base Price (INR)"><Input type="number" min="0" step="0.01" value={form.base_price} onChange={(e) => setForm({ ...form, base_price: e.target.value })} required /></Field>
            <Field label="Estimated Hours"><Input type="number" min="0.25" step="0.25" value={form.estimated_hours} onChange={(e) => setForm({ ...form, estimated_hours: e.target.value })} required /></Field>
          </div>
          <Field label="Description"><Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">{editing ? "Save Changes" : "Add Service"}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}