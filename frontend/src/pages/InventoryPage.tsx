import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Plus, AlertTriangle, ArrowUpDown } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { formatINR } from "../lib/format";
import { Badge, PageHeader } from "../components/ui/Display";
import { Button, Field, Input } from "../components/ui/FormControls";
import { DataTable, type Column } from "../components/ui/DataTable";
import { SearchFilterBar } from "../components/ui/FilterControls";
import { Modal } from "../components/ui/Modal";
import type { Part } from "../types";

export function InventoryPage() {
  const { canManage } = useAuth();
  const { notify } = useToast();
  const [parts, setParts] = useState<Part[]>([]);
  const [search, setSearch] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [adjustPart, setAdjustPart] = useState<Part | null>(null);
  const [delta, setDelta] = useState("10");
  const [reason, setReason] = useState("Supplier restock");
  const [form, setForm] = useState({ sku: "", name: "", category: "Filters", brand: "", unit_cost: "", unit_price: "", quantity_in_stock: "0", reorder_level: "5", bin_location: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (lowStockOnly) qs.set("low_stock_only", "true");
      setParts(await api.get<Part[]>(`/parts?${qs}`));
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to load inventory", "error");
    } finally {
      setLoading(false);
    }
  }, [search, lowStockOnly, notify]);

  useEffect(() => { load(); }, [load]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    try {
      await api.post("/parts", {
        ...form, brand: form.brand || undefined, bin_location: form.bin_location || undefined,
        unit_cost: Number(form.unit_cost), unit_price: Number(form.unit_price),
        quantity_in_stock: Number(form.quantity_in_stock), reorder_level: Number(form.reorder_level),
      });
      notify("Spare part added to inventory.");
      setCreateOpen(false);
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to add part", "error");
    }
  }

  async function handleAdjust(e: FormEvent) {
    e.preventDefault();
    if (!adjustPart) return;
    try {
      await api.post(`/parts/${adjustPart.id}/adjust`, { delta: Number(delta), reason });
      notify(`Updated stock for ${adjustPart.sku}.`);
      setAdjustPart(null);
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Stock adjustment failed", "error");
    }
  }

  const columns: Column<Part>[] = [
    { key: "sku", header: "SKU", sortValue: (p) => p.sku, render: (p) => <span className="font-mono text-xs text-[var(--accent)]">{p.sku}</span> },
    { key: "name", header: "Part Name", sortValue: (p) => p.name, render: (p) => <div><p className="font-medium">{p.name}</p><p className="text-xs text-[var(--text-muted)]">{p.brand || "OEM"} · Bin {p.bin_location || "—"}</p></div> },
    { key: "cat", header: "Category", sortValue: (p) => p.category, render: (p) => <Badge>{p.category}</Badge> },
    { key: "price", header: "Selling Price", sortValue: (p) => p.unit_price, render: (p) => <span className="text-xs font-semibold tabular-nums">{formatINR(p.unit_price)}</span> },
    {
      key: "stock", header: "On Hand", sortValue: (p) => p.quantity_in_stock,
      render: (p) => (
        <div className="flex items-center gap-2">
          <span className={`font-semibold tabular-nums ${p.is_low_stock ? "text-amber-400" : "text-emerald-400"}`}>{p.quantity_in_stock}</span>
          <span className="text-[11px] text-[var(--text-muted)]">/ min {p.reorder_level}</span>
          {p.is_low_stock && <Badge variant="warning"><AlertTriangle className="h-3 w-3" /> Low</Badge>}
        </div>
      ),
    },
    ...(canManage ? [{
      key: "act", header: "",
      render: (p: Part) => (
        <Button size="sm" variant="secondary" onClick={(e) => { e.stopPropagation(); setAdjustPart(p); setDelta("10"); setReason("Supplier restock"); }}>
          <ArrowUpDown className="h-3.5 w-3.5" /> Adjust
        </Button>
      ),
    }] : []),
  ];

  return (
    <div>
      <PageHeader
        title="Spare Parts Inventory"
        subtitle="Track OEM stock levels, reorder thresholds, bin locations & instant stock adjustments."
        actions={canManage ? <Button size="sm" onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" /> Add Part</Button> : undefined}
      />

      <SearchFilterBar value={search} onChange={setSearch} placeholder="Search SKU, part name, or brand...">
        <Button size="sm" variant={lowStockOnly ? "primary" : "secondary"} onClick={() => setLowStockOnly((v) => !v)}>
          <AlertTriangle className="h-3.5 w-3.5" /> Low Stock Only
        </Button>
      </SearchFilterBar>

      <DataTable columns={columns} rows={parts} loading={loading} />

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Add Spare Part">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="SKU"><Input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} placeholder="PRT-STR-01" required /></Field>
            <Field label="Category"><Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} required /></Field>
          </div>
          <Field label="Part Name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></Field>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Brand"><Input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} /></Field>
            <Field label="Bin Location"><Input value={form.bin_location} onChange={(e) => setForm({ ...form, bin_location: e.target.value })} placeholder="A1-04" /></Field>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Unit Cost (INR)"><Input type="number" min="0" value={form.unit_cost} onChange={(e) => setForm({ ...form, unit_cost: e.target.value })} required /></Field>
            <Field label="Selling Price (INR)"><Input type="number" min="0" value={form.unit_price} onChange={(e) => setForm({ ...form, unit_price: e.target.value })} required /></Field>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Initial Stock"><Input type="number" min="0" value={form.quantity_in_stock} onChange={(e) => setForm({ ...form, quantity_in_stock: e.target.value })} required /></Field>
            <Field label="Reorder Level"><Input type="number" min="0" value={form.reorder_level} onChange={(e) => setForm({ ...form, reorder_level: e.target.value })} required /></Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Add Part</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(adjustPart)} onClose={() => setAdjustPart(null)} title={`Adjust Stock — ${adjustPart?.sku || ""}`} size="sm">
        <form onSubmit={handleAdjust} className="space-y-4">
          <p className="text-sm text-[var(--text-muted)]">Current quantity: <strong className="text-[var(--text-primary)]">{adjustPart?.quantity_in_stock}</strong></p>
          <Field label="Quantity Delta (+ restock, - deduct)"><Input type="number" value={delta} onChange={(e) => setDelta(e.target.value)} required /></Field>
          <Field label="Reason"><Input value={reason} onChange={(e) => setReason(e.target.value)} required /></Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setAdjustPart(null)}>Cancel</Button>
            <Button type="submit">Apply Adjustment</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
