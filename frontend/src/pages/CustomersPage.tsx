import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Plus, Mail, Phone, MapPin, Award } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { formatDate } from "../lib/format";
import { Badge, PageHeader } from "../components/ui/Display";
import { Button, Field, Input, Textarea } from "../components/ui/FormControls";
import { DataTable, type Column } from "../components/ui/DataTable";
import { Pagination, SearchFilterBar } from "../components/ui/FilterControls";
import { Modal } from "../components/ui/Modal";
import type { Customer, Paginated } from "../types";

export function CustomersPage() {
  const { canManage } = useAuth();
  const { notify } = useToast();
  const [data, setData] = useState<Paginated<Customer>>({ items: [], total: 0, page: 1, page_size: 20 });
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [form, setForm] = useState({ full_name: "", email: "", phone: "", city: "", address: "", gst_number: "", notes: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), page_size: "20" });
      if (search.trim()) qs.set("search", search.trim());
      setData(await api.get<Paginated<Customer>>(`/customers?${qs}`));
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to load customers", "error");
    } finally {
      setLoading(false);
    }
  }, [page, search, notify]);

  useEffect(() => { load(); }, [load]);

  function openCreate() {
    setEditing(null);
    setForm({ full_name: "", email: "", phone: "", city: "", address: "", gst_number: "", notes: "" });
    setModalOpen(true);
  }

  function openEdit(c: Customer) {
    setEditing(c);
    setForm({
      full_name: c.full_name, email: c.email, phone: c.phone,
      city: c.city || "", address: c.address || "", gst_number: c.gst_number || "", notes: c.notes || "",
    });
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    try {
      const payload = {
        full_name: form.full_name, email: form.email, phone: form.phone,
        city: form.city || undefined, address: form.address || undefined,
        gst_number: form.gst_number || undefined, notes: form.notes || undefined,
      };
      if (editing) {
        await api.patch(`/customers/${editing.id}`, payload);
        notify("Customer updated.");
      } else {
        await api.post("/customers", payload);
        notify("Customer added.");
      }
      setModalOpen(false);
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Save failed", "error");
    }
  }

  const columns: Column<Customer>[] = [
    {
      key: "name", header: "Customer",
      render: (c) => (
        <div>
          <p className="font-medium text-[var(--text-primary)]">{c.full_name}</p>
          <p className="text-xs text-[var(--text-muted)] flex items-center gap-1 mt-0.5"><Mail className="h-3 w-3" /> {c.email}</p>
        </div>
      ),
    },
    {
      key: "contact", header: "Phone & City",
      render: (c) => (
        <div className="text-xs space-y-0.5">
          <p className="flex items-center gap-1 text-[var(--text-secondary)]"><Phone className="h-3 w-3" /> {c.phone}</p>
          <p className="flex items-center gap-1 text-[var(--text-muted)]"><MapPin className="h-3 w-3" /> {c.city || "—"}</p>
        </div>
      ),
    },
    {
      key: "vehicles", header: "Vehicles",
      render: (c) => <Badge variant="info">{c.vehicle_count} vehicles</Badge>,
    },
    {
      key: "orders", header: "Open Orders",
      render: (c) => c.open_orders > 0 ? <Badge variant="copper">{c.open_orders} active</Badge> : <span className="text-xs text-[var(--text-muted)]">None</span>,
    },
    {
      key: "loyalty", header: "Loyalty",
      render: (c) => <span className="inline-flex items-center gap-1 text-xs tabular-nums text-amber-400"><Award className="h-3.5 w-3.5" /> {c.loyalty_points} pts</span>,
    },
    {
      key: "created", header: "Since",
      render: (c) => <span className="text-xs text-[var(--text-muted)]">{formatDate(c.created_at)}</span>,
    },
  ];

  return (
    <div>
      <PageHeader
        title="Customers"
        subtitle="Manage individual car owners, corporate fleets, GSTIN & loyalty points."
        actions={canManage ? <Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> Add Customer</Button> : undefined}
      />

      <SearchFilterBar value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search by name, email, phone, or city..." />

      <DataTable
        columns={columns}
        rows={data.items}
        loading={loading}
        emptyTitle="No customers found"
        onRowClick={canManage ? openEdit : undefined}
      />
      <Pagination page={page} pageSize={data.page_size} total={data.total} onPageChange={setPage} />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit Customer" : "Add New Customer"}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Full Name"><Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required /></Field>
            <Field label="Phone"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required /></Field>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Email"><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></Field>
            <Field label="City"><Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></Field>
          </div>
          <Field label="GST Number (Optional)"><Input value={form.gst_number} onChange={(e) => setForm({ ...form, gst_number: e.target.value })} placeholder="27AABCA1234F1Z5" /></Field>
          <Field label="Address"><Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
          <Field label="Notes"><Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">{editing ? "Save Changes" : "Create Customer"}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
