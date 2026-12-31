import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Plus, Download, Trash2, Receipt, LayoutGrid, List, Save, Ban, ExternalLink, Lock } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { cn, formatDate, formatINR, humanizeStatus } from "../lib/format";
import { Badge, PageHeader, StatusPill } from "../components/ui/Display";
import { Button, Field, Input, Select, Textarea } from "../components/ui/FormControls";
import { DataTable, type Column } from "../components/ui/DataTable";
import { SearchFilterBar } from "../components/ui/FilterControls";
import { ConfirmDialog, Modal } from "../components/ui/Modal";
import { ALLOWED_TRANSITIONS, WorkOrderKanban } from "../components/orders/WorkOrderKanban";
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
  const [statusFilter, setStatusFilter] = useState<"" | WorkOrderStatus>("");
  const [priorityFilter, setPriorityFilter] = useState<"" | WorkOrderPriority>("");
  const [viewMode, setViewMode] = useState<"kanban" | "list">("kanban");
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<WorkOrder | null>(null);
  const [cancelTarget, setCancelTarget] = useState<WorkOrder | null>(null);
  const [savingMeta, setSavingMeta] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const [createForm, setCreateForm] = useState({
    vehicle_id: "", mechanic_id: "", bay_id: "", priority: "normal" as WorkOrderPriority, complaint: "", promised_date: "",
  });
  const [itemForm, setItemForm] = useState({ item_type: "service" as "service" | "part", ref_id: "", quantity: "1" });
  const [metaForm, setMetaForm] = useState({
    diagnosis: "", mechanic_id: "", bay_id: "", priority: "normal" as WorkOrderPriority, promised_date: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (statusFilter) qs.set("status", statusFilter);
      if (priorityFilter) qs.set("priority", priorityFilter);
      const query = qs.toString() ? `?${qs.toString()}` : "";
      const [o, v, m, b, s, p] = await Promise.all([
        api.get<WorkOrder[]>(`/work-orders${query}`),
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
  }, [search, statusFilter, priorityFilter, notify]);

  useEffect(() => { void load(); }, [load]);

  function openDetail(order: WorkOrder) {
    setSelected(order);
    setMetaForm({
      diagnosis: order.diagnosis || "",
      mechanic_id: order.mechanic_id ? String(order.mechanic_id) : "",
      bay_id: order.bay_id ? String(order.bay_id) : "",
      priority: order.priority,
      promised_date: order.promised_date || "",
    });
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
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not create job card", "error");
    }
  }

  async function handleSaveMeta() {
    if (!selected) return;
    setSavingMeta(true);
    try {
      const updated = await api.patch<WorkOrder>(`/work-orders/${selected.id}`, {
        diagnosis: metaForm.diagnosis || null,
        mechanic_id: metaForm.mechanic_id ? Number(metaForm.mechanic_id) : null,
        bay_id: metaForm.bay_id ? Number(metaForm.bay_id) : null,
        priority: metaForm.priority,
        promised_date: metaForm.promised_date || null,
      });
      openDetail(updated);
      notify(`Saved updates for ${updated.order_number}.`);
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not save changes", "error");
    } finally {
      setSavingMeta(false);
    }
  }

  async function handleStatus(order: WorkOrder, status: WorkOrderStatus) {
    try {
      const updated = await api.patch<WorkOrder>(`/work-orders/${order.id}/status`, {
        status,
        diagnosis: selected?.id === order.id ? (metaForm.diagnosis || undefined) : undefined,
      });
      notify(`${order.order_number} moved to ${humanizeStatus(status)}`);
      if (selected?.id === order.id) openDetail(updated);
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Invalid transition", "error");
    }
  }

  async function confirmCancel() {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await handleStatus(cancelTarget, "cancelled");
      setCancelTarget(null);
      setSelected(null);
    } finally {
      setCancelling(false);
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
      openDetail(updated);
      setItemForm({ ...itemForm, ref_id: "", quantity: "1" });
      notify("Line item added (stock auto-updated for parts).");
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to add item", "error");
    }
  }

  async function handleRemoveItem(itemId: number) {
    if (!selected) return;
    try {
      const updated = await api.delete<WorkOrder>(`/work-orders/${selected.id}/items/${itemId}`);
      openDetail(updated);
      notify("Line item removed.");
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not remove item", "error");
    }
  }

  async function handleGenerateInvoice() {
    if (!selected) return;
    try {
      const inv = await api.post<{ id: number }>("/invoices", { work_order_id: selected.id, gst_rate: 18, discount_amount: 0 });
      notify("GST invoice generated!");
      setSelected(null);
      navigate(`/invoices/${inv.id}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not generate invoice", "error");
    }
  }

  const columns: Column<WorkOrder>[] = [
    { key: "num", header: "Job Card", sortValue: (o) => o.order_number, render: (o) => <span className="font-mono text-xs font-semibold text-[var(--accent)]">{o.order_number}</span> },
    { key: "veh", header: "Vehicle", sortValue: (o) => o.registration_number || "", render: (o) => <div><p className="font-medium text-xs">{o.registration_number}</p><p className="text-[11px] text-[var(--text-muted)]">{o.customer_name}</p></div> },
    { key: "complaint", header: "Complaint", render: (o) => <p className="text-xs max-w-xs truncate">{o.complaint}</p> },
    { key: "mech", header: "Mechanic / Bay", sortValue: (o) => o.mechanic_name || "", render: (o) => <span className="text-xs text-[var(--text-muted)]">{o.mechanic_name || "Unassigned"}{o.bay_code ? ` · ${o.bay_code}` : ""}</span> },
    { key: "priority", header: "Priority", sortValue: (o) => o.priority, render: (o) => <StatusPill status={o.priority} /> },
    { key: "total", header: "Estimate", sortValue: (o) => o.estimated_total, render: (o) => <span className="text-xs font-semibold tabular-nums">{formatINR(o.estimated_total)}</span> },
    { key: "promised", header: "Promised", sortValue: (o) => o.promised_date || "", render: (o) => <span className="text-xs text-[var(--text-muted)]">{formatDate(o.promised_date)}</span> },
    { key: "status", header: "Status", sortValue: (o) => o.status, render: (o) => <StatusPill status={o.status} /> },
  ];

  const isLockedForItems = Boolean(selected && (selected.has_invoice || ["delivered", "cancelled"].includes(selected.status)));
  const selectedAllowed = selected ? ALLOWED_TRANSITIONS[selected.status] : [];

  return (
    <div>
      <PageHeader
        title="Work Orders & Job Cards"
        subtitle="Drag-and-drop Kanban workflow with state validation, live bay reassignment & auto stock sync."
        actions={
          <>
            <div className="flex rounded-lg border border-[var(--border-color)] overflow-hidden">
              <button type="button" aria-label="Kanban board view" aria-pressed={viewMode === "kanban"} onClick={() => setViewMode("kanban")} className={cn("px-2.5 py-1.5 text-xs cursor-pointer transition-colors", viewMode === "kanban" ? "btn-cherry" : "bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]")}>
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button type="button" aria-label="Table list view" aria-pressed={viewMode === "list"} onClick={() => setViewMode("list")} className={cn("px-2.5 py-1.5 text-xs cursor-pointer transition-colors", viewMode === "list" ? "btn-cherry" : "bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]")}>
                <List className="h-4 w-4" />
              </button>
            </div>
            {canManage && (
              <Button variant="secondary" size="sm" onClick={() => api.downloadCsv("/work-orders/export/csv", "work_orders.csv").catch((e) => notify(e.message, "error"))}>
                <Download className="h-4 w-4" /> CSV
              </Button>
            )}
            {canManage && <Button size="sm" onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" /> New Job Card</Button>}
          </>
        }
      />

      <SearchFilterBar value={search} onChange={setSearch} placeholder="Search order #, plate, customer, or complaint...">
        <div className="w-36 shrink-0">
          <Select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value as "" | WorkOrderPriority)} className="py-1.5 text-xs" aria-label="Filter by priority">
            <option value="">All Priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="normal">Normal</option>
            <option value="low">Low</option>
          </Select>
        </div>
        {viewMode === "list" && (
          <div className="w-40 shrink-0">
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as "" | WorkOrderStatus)} className="py-1.5 text-xs" aria-label="Filter by status">
              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="in_progress">In Progress</option>
              <option value="waiting_parts">Waiting Parts</option>
              <option value="quality_check">Quality Check</option>
              <option value="completed">Completed</option>
              <option value="delivered">Delivered</option>
              <option value="cancelled">Cancelled</option>
            </Select>
          </div>
        )}
      </SearchFilterBar>

      {viewMode === "kanban" ? (
        <WorkOrderKanban orders={orders} loading={loading} canTransition={isStaff} onSelect={openDetail} onAdvance={handleStatus} />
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
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill status={selected.status} />
                <StatusPill status={selected.priority} />
                {selected.has_invoice && <Badge variant="success"><Lock className="h-3 w-3" /> Invoiced</Badge>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {selected.has_invoice && selected.invoice_id && (
                  <Button size="sm" variant="secondary" onClick={() => { setSelected(null); navigate(`/invoices/${selected.invoice_id}`); }}>
                    <ExternalLink className="h-3.5 w-3.5" /> View Invoice
                  </Button>
                )}
                {canManage && !selected.has_invoice && selected.items.length > 0 && selected.status !== "cancelled" && (
                  <Button size="sm" onClick={handleGenerateInvoice}><Receipt className="h-3.5 w-3.5" /> Generate GST Invoice</Button>
                )}
              </div>
            </div>

            <div className="rounded-xl bg-[var(--bg-elevated)] p-3 text-sm">
              <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Customer Complaint</p>
              <p className="mt-1">{selected.complaint}</p>
            </div>

            {isStaff ? (
              <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)]/60 p-3.5 space-y-3">
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <Field label="Mechanic">
                    <Select value={metaForm.mechanic_id} onChange={(e) => setMetaForm({ ...metaForm, mechanic_id: e.target.value })} className="text-xs py-1.5">
                      <option value="">Unassigned</option>
                      {mechanics.map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}
                    </Select>
                  </Field>
                  <Field label="Workshop Bay">
                    <Select value={metaForm.bay_id} onChange={(e) => setMetaForm({ ...metaForm, bay_id: e.target.value })} className="text-xs py-1.5">
                      <option value="">No bay</option>
                      {bays.map((b) => <option key={b.id} value={b.id}>{b.code} ({b.status})</option>)}
                    </Select>
                  </Field>
                  <Field label="Priority">
                    <Select value={metaForm.priority} onChange={(e) => setMetaForm({ ...metaForm, priority: e.target.value as WorkOrderPriority })} className="text-xs py-1.5">
                      <option value="low">Low</option>
                      <option value="normal">Normal</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </Select>
                  </Field>
                  <Field label="Promised Date">
                    <Input type="date" value={metaForm.promised_date} onChange={(e) => setMetaForm({ ...metaForm, promised_date: e.target.value })} className="text-xs py-1.5" />
                  </Field>
                </div>
                <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
                  <div className="flex-1">
                    <Field label="Technician Diagnosis">
                      <Input value={metaForm.diagnosis} onChange={(e) => setMetaForm({ ...metaForm, diagnosis: e.target.value })} placeholder="Add inspection findings..." />
                    </Field>
                  </div>
                  <Button size="sm" variant="secondary" onClick={handleSaveMeta} disabled={savingMeta}>
                    <Save className="h-3.5 w-3.5" /> {savingMeta ? "Saving..." : "Save Details"}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-[var(--bg-elevated)] p-3 text-sm">
                <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Technician Diagnosis</p>
                <p className="mt-1">{selected.diagnosis || "Pending inspection"}</p>
              </div>
            )}

            {isStaff && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] mr-1">Move stage:</span>
                {(["pending", "in_progress", "waiting_parts", "quality_check", "completed", "delivered"] as WorkOrderStatus[]).map((st) => {
                  const isCurrent = selected.status === st;
                  const allowed = isCurrent || selectedAllowed.includes(st);
                  return (
                    <Button
                      key={st}
                      size="sm"
                      variant={isCurrent ? "primary" : "secondary"}
                      disabled={!allowed}
                      title={!allowed ? `Cannot move directly from ${humanizeStatus(selected.status)} to ${humanizeStatus(st)}` : undefined}
                      onClick={() => !isCurrent && handleStatus(selected, st)}
                    >
                      {humanizeStatus(st)}
                    </Button>
                  );
                })}
                {selectedAllowed.includes("cancelled") && (
                  <Button size="sm" variant="ghost" className="text-rose-400 hover:text-rose-300" onClick={() => setCancelTarget(selected)}>
                    <Ban className="h-3.5 w-3.5" /> Cancel Job
                  </Button>
                )}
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
                    {canManage && !isLockedForItems && <th className="px-3 py-2" />}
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
                      {canManage && !isLockedForItems && (
                        <td className="px-3 py-2 text-right">
                          <button type="button" aria-label={`Remove ${item.description}`} onClick={() => handleRemoveItem(item.id)} className="text-rose-400 hover:text-rose-300 cursor-pointer">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-[var(--bg-elevated)] font-semibold">
                  <tr>
                    <td colSpan={4} className="px-3 py-2 text-right">Pre-Tax Subtotal</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatINR(selected.estimated_total)}</td>
                    {canManage && !isLockedForItems && <td />}
                  </tr>
                </tfoot>
              </table>
            </div>

            {isStaff && selected.has_invoice && (
              <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-emerald-500" />
                Line items are locked because a GST invoice has already been generated for this job card.
              </p>
            )}

            {isStaff && !isLockedForItems && (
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

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title={`Cancel ${cancelTarget?.order_number || "job card"}?`}
        description="Cancelling closes this work order and frees the assigned bay and vehicle. This cannot be undone."
        confirmLabel="Cancel Job Card"
        loading={cancelling}
        onConfirm={() => void confirmCancel()}
        onClose={() => setCancelTarget(null)}
      />
    </div>
  );
}