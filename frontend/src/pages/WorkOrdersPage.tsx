import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Plus, Download, Trash2, Receipt, LayoutGrid, List } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { formatDate, formatINR, humanizeStatus } from "../lib/format";
import { PageHeader, StatusPill } from "../components/ui/Display";
import { Button, Field, Input, Select, Textarea } from "../components/ui/FormControls";
import { DataTable, type Column } from "../components/ui/DataTable";
import { SearchFilterBar } from "../components/ui/FilterControls";
import { Modal } from "../components/ui/Modal";
import { WorkOrderKanban } from "../components/orders/WorkOrderKanban";
import type {
  Paginated, Part, ServiceBay, ServiceCatalogItem, User, Vehicle, WorkOrder, WorkOrderPriority, WorkOrderStatus,
} from "../types";

export function WorkOrdersPage() {
  const { isStaff, canManage } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [mechanics, setMechanics] = useState<User[]>([]);
  const [bays, setBays] = useState<ServiceBay[]>([]);
  const [catalog, setCatalog] = useState<ServiceCatalogItem[]>([]);
  const [parts, setParts] = useState<Part[]>([]);
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"kanban" | "list">("kanban");
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<WorkOrder | null>(null);
  const [createForm, setCreateForm] = useState({
    vehicle_id: "", mechanic_id: "", bay_id: "", priority: "normal" as WorkOrderPriority, complaint: "", promised_date: "",
  });
  const [itemForm, setItemForm] = useState({ item_type: "service" as "service" | "part", ref_id: "", quantity: "1" });
  const [diagnosisInput, setDiagnosisInput] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
      const [o, v, m, b, s, p] = await Promise.all([
        api.get<WorkOrder[]>(`/work-orders${qs}`),
        api.get<Paginated<Vehicle>>("/vehicles?page_size=100"),
        api.get<User[]>("/users/mechanics"),
        api.get<ServiceBay[]>("/bays"),
        api.get<ServiceCatalogItem[]>("/services"),
        api.get<Part[]>("/parts"),
      ]);
      setOrders(o);
      setVehicles(v.items);
      setMechanics(m);
      setBays(b);
      setCatalog(s);
      setParts(p);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to load work orders", "error");
    } finally {
      setLoading(false);
    }
  }, [search, notify]);

  useEffect(() => { load(); }, [load]);

  function openDetail(order: WorkOrder) {
    setSelected(order);
    setDiagnosisInput(order.diagnosis || "");
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    const veh = vehicles.find((v) => v.id === Number(createForm.vehicle_id));
    if (!veh) return notify("Select a vehicle first", "error");
    try {
      await api.post("/work-orders", {
        customer_id: veh.customer_id,
        vehicle_id: veh.id,
        mechanic_id: createForm.mechanic_id ? Number(createForm.mechanic_id) : undefined,
        bay_id: createForm.bay_id ? Number(createForm.bay_id) : undefined,
        priority: createForm.priority,
        complaint: createForm.complaint,
        promised_date: createForm.promised_date || undefined,
      });
      notify("Job card created.");
      setCreateOpen(false);
      setCreateForm({ vehicle_id: "", mechanic_id: "", bay_id: "", priority: "normal", complaint: "", promised_date: "" });
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not create job card", "error");
    }
  }

  async function handleStatus(order: WorkOrder, status: WorkOrderStatus) {
    try {
      const updated = await api.patch<WorkOrder>(`/work-orders/${order.id}/status`, { status, diagnosis: diagnosisInput || undefined });
      notify(`${order.order_number} moved to ${humanizeStatus(status)}`);
      if (selected?.id === order.id) setSelected(updated);
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Invalid transition", "error");
    }
  }

  async function handleAddItem(e: FormEvent) {
    e.preventDefault();
    if (!selected || !itemForm.ref_id) return;
    try {
      const payload =
        itemForm.item_type === "service"
          ? { item_type: "service", service_id: Number(itemForm.ref_id), quantity: Number(itemForm.quantity) }
          : { item_type: "part", part_id: Number(itemForm.ref_id), quantity: Number(itemForm.quantity) };
      const updated = await api.post<WorkOrder>(`/work-orders/${selected.id}/items`, payload);
      setSelected(updated);
      setItemForm({ ...itemForm, ref_id: "", quantity: "1" });
      notify("Line item added (stock auto-updated for parts).");
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to add item", "error");
    }
  }

  async function handleRemoveItem(itemId: number) {
    if (!selected) return;
    try {
      const updated = await api.delete<WorkOrder>(`/work-orders/${selected.id}/items/${itemId}`);
      setSelected(updated);
      notify("Line item removed.");
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not remove item", "error");
    }
  }

  async function handleGenerateInvoice() {
    if (!selected) return;
    try {
      await api.post("/invoices", { work_order_id: selected.id, gst_rate: 18, discount_amount: 0 });
      notify("GST invoice generated!");
      setSelected(null);
      navigate("/invoices");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not generate invoice", "error");
    }
  }

  const columns: Column<WorkOrder>[] = [
    { key: "num", header: "Job Card", render: (o) => <span className="font-mono text-xs font-semibold text-[var(--accent)]">{o.order_number}</span> },
    { key: "veh", header: "Vehicle", render: (o) => <div><p className="font-medium text-xs">{o.registration_number}</p><p className="text-[11px] text-[var(--text-muted)]">{o.customer_name}</p></div> },
    { key: "complaint", header: "Complaint", render: (o) => <p className="text-xs max-w-xs truncate">{o.complaint}</p> },
    { key: "mech", header: "Mechanic / Bay", render: (o) => <span className="text-xs text-[var(--text-muted)]">{o.mechanic_name || "Unassigned"}{o.bay_code ? ` · ${o.bay_code}` : ""}</span> },
    { key: "total", header: "Estimate", render: (o) => <span className="text-xs font-semibold tabular-nums">{formatINR(o.estimated_total)}</span> },
    { key: "promised", header: "Promised", render: (o) => <span className="text-xs text-[var(--text-muted)]">{formatDate(o.promised_date)}</span> },
    { key: "status", header: "Status", render: (o) => <StatusPill status={o.status} /> },
  ];

  return (
    <div>
      <PageHeader
        title="Work Orders & Job Cards"
        subtitle="Kanban workflow tracking with state validation, labor items & automatic spare part deduction."
        actions={
          <>
            <div className="flex rounded-lg border border-[var(--border-color)] overflow-hidden">
              <button onClick={() => setViewMode("kanban")} className={`px-2.5 py-1.5 text-xs cursor-pointer ${viewMode === "kanban" ? "bg-gradient-to-r from-cyan-600 to-emerald-600 text-white" : "bg-[var(--bg-elevated)] text-[var(--text-muted)]"}`}>
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button onClick={() => setViewMode("list")} className={`px-2.5 py-1.5 text-xs cursor-pointer ${viewMode === "list" ? "bg-gradient-to-r from-cyan-600 to-emerald-600 text-white" : "bg-[var(--bg-elevated)] text-[var(--text-muted)]"}`}>
                <List className="h-4 w-4" />
              </button>
            </div>
            {canManage && (
              <Button variant="secondary" size="sm" onClick={() => api.downloadCsv("/work-orders/export/csv", "work_orders.csv").catch((e) => notify(e.message, "error"))}>
                <Download className="h-4 w-4" /> CSV
              </Button>
            )}
            {canManage && (
              <Button size="sm" onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" /> New Job Card</Button>
            )}
          </>
        }
      />

      <SearchFilterBar value={search} onChange={setSearch} placeholder="Search order number or complaint..." />

      {viewMode === "kanban" ? (
        <WorkOrderKanban orders={orders} canTransition={isStaff} onSelect={openDetail} onAdvance={handleStatus} />
      ) : (
        <DataTable columns={columns} rows={orders} loading={loading} onRowClick={openDetail} />
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Open New Job Card">
        <form onSubmit={handleCreate} className="space-y-4">
          <Field label="Vehicle">
            <Select value={createForm.vehicle_id} onChange={(e) => setCreateForm({ ...createForm, vehicle_id: e.target.value })} required>
              <option value="">Select vehicle...</option>
              {vehicles.map((v) => <option key={v.id} value={v.id}>{v.registration_number} — {v.make} {v.model} ({v.customer_name})</option>)}
            </Select>
          </Field>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Assign Mechanic">
              <Select value={createForm.mechanic_id} onChange={(e) => setCreateForm({ ...createForm, mechanic_id: e.target.value })}>
                <option value="">Unassigned</option>
                {mechanics.map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}
              </Select>
            </Field>
            <Field label="Assign Bay">
              <Select value={createForm.bay_id} onChange={(e) => setCreateForm({ ...createForm, bay_id: e.target.value })}>
                <option value="">No bay yet</option>
                {bays.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name} ({b.status})</option>)}
              </Select>
            </Field>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Priority">
              <Select value={createForm.priority} onChange={(e) => setCreateForm({ ...createForm, priority: e.target.value as WorkOrderPriority })}>
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </Select>
            </Field>
            <Field label="Promised Date"><Input type="date" value={createForm.promised_date} onChange={(e) => setCreateForm({ ...createForm, promised_date: e.target.value })} /></Field>
          </div>
          <Field label="Customer Complaint / Service Request">
            <Textarea value={createForm.complaint} onChange={(e) => setCreateForm({ ...createForm, complaint: e.target.value })} placeholder="Describe symptoms, requested maintenance, or warning lights..." required />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Create Job Card</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected ? `${selected.order_number} · ${selected.registration_number}` : ""} subtitle={selected ? `${selected.vehicle_label} · Customer: ${selected.customer_name}` : ""} size="lg">
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-color)]">
              <div className="flex items-center gap-2">
                <StatusPill status={selected.status} />
                <StatusPill status={selected.priority} />
              </div>
              {canManage && !selected.has_invoice && selected.items.length > 0 && (
                <Button size="sm" onClick={handleGenerateInvoice}><Receipt className="h-3.5 w-3.5" /> Generate GST Invoice</Button>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-4 text-sm">
              <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
                <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Complaint</p>
                <p className="mt-1">{selected.complaint}</p>
              </div>
              <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
                <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Technician Diagnosis</p>
                {isStaff ? (
                  <Input className="mt-1" value={diagnosisInput} onChange={(e) => setDiagnosisInput(e.target.value)} placeholder="Add inspection findings..." />
                ) : (
                  <p className="mt-1">{selected.diagnosis || "Pending inspection"}</p>
                )}
              </div>
            </div>

            {isStaff && (
              <div className="flex flex-wrap gap-2">
                {(["pending", "in_progress", "waiting_parts", "quality_check", "completed", "delivered"] as WorkOrderStatus[]).map((st) => (
                  <Button key={st} size="sm" variant={selected.status === st ? "primary" : "secondary"} onClick={() => handleStatus(selected, st)}>
                    {humanizeStatus(st)}
                  </Button>
                ))}
              </div>
            )}

            <div className="rounded-xl border border-[var(--border-color)] overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-[var(--bg-elevated)] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-3 py-2 text-left">Type</th>
                    <th className="px-3 py-2 text-left">Description</th>
                    <th className="px-3 py-2 text-right">Qty</th>
                    <th className="px-3 py-2 text-right">Rate</th>
                    <th className="px-3 py-2 text-right">Amount</th>
                    {canManage && <th className="px-3 py-2" />}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-color)]">
                  {selected.items.length === 0 ? (
                    <tr><td colSpan={6} className="py-5 text-center text-[var(--text-muted)]">No labor or parts added yet.</td></tr>
                  ) : selected.items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-3 py-2 uppercase text-[10px] font-semibold text-[var(--text-muted)]">{item.item_type}</td>
                      <td className="px-3 py-2 font-medium">{item.description}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{item.quantity}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatINR(item.unit_price)}</td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">{formatINR(item.line_total)}</td>
                      {canManage && (
                        <td className="px-3 py-2 text-right">
                          <button onClick={() => handleRemoveItem(item.id)} className="text-rose-400 hover:text-rose-300 cursor-pointer"><Trash2 className="h-3.5 w-3.5" /></button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-[var(--bg-elevated)] font-semibold">
                  <tr>
                    <td colSpan={4} className="px-3 py-2 text-right">Pre-Tax Subtotal</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatINR(selected.estimated_total)}</td>
                    {canManage && <td />}
                  </tr>
                </tfoot>
              </table>
            </div>

            {isStaff && !["delivered", "cancelled"].includes(selected.status) && (
              <form onSubmit={handleAddItem} className="grid sm:grid-cols-12 gap-2.5 items-end pt-2 border-t border-[var(--border-color)]">
                <div className="sm:col-span-3">
                  <Field label="Item Type">
                    <Select value={itemForm.item_type} onChange={(e) => setItemForm({ item_type: e.target.value as "service" | "part", ref_id: "", quantity: "1" })}>
                      <option value="service">Labor Service</option>
                      <option value="part">Spare Part</option>
                    </Select>
                  </Field>
                </div>
                <div className="sm:col-span-5">
                  <Field label={itemForm.item_type === "service" ? "Catalog Service" : "Spare Part"}>
                    <Select value={itemForm.ref_id} onChange={(e) => setItemForm({ ...itemForm, ref_id: e.target.value })} required>
                      <option value="">Select item...</option>
                      {itemForm.item_type === "service"
                        ? catalog.map((s) => <option key={s.id} value={s.id}>{s.name} ({formatINR(s.base_price)})</option>)
                        : parts.map((p) => <option key={p.id} value={p.id}>{p.name} — {p.quantity_in_stock} in stock ({formatINR(p.unit_price)})</option>)}
                    </Select>
                  </Field>
                </div>
                <div className="sm:col-span-2">
                  <Field label="Qty"><Input type="number" min="1" step="1" value={itemForm.quantity} onChange={(e) => setItemForm({ ...itemForm, quantity: e.target.value })} required /></Field>
                </div>
                <div className="sm:col-span-2">
                  <Button type="submit" className="w-full"><Plus className="h-4 w-4" /> Add</Button>
                </div>
              </form>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
