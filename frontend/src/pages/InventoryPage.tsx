import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Plus, AlertTriangle, ArrowUpDown, Download, Package, IndianRupee, PackageX, Pencil } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { formatINR } from "../lib/format";
import { Badge, PageHeader, StatCard } from "../components/ui/Display";
import { Button, Field, Input, Select } from "../components/ui/FormControls";
import { DataTable, type Column } from "../components/ui/DataTable";
import { SearchFilterBar } from "../components/ui/FilterControls";
import { Modal } from "../components/ui/Modal";
import type { Part } from "../types";

export function InventoryPage() {
  const { canManage } = useAuth();
  const { notify } = useToast();
  const [parts, setParts] = useState<Part[]>([]);
  const [allCategories, setAllCategories] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Part | null>(null);
  const [adjustPart, setAdjustPart] = useState<Part | null>(null);
  const [delta, setDelta] = useState("10");
  const [reason, setReason] = useState("Supplier restock");
  const [form, setForm] = useState({ sku: "", name: "", category: "Filters", brand: "", supplier: "", unit_cost: "", unit_price: "", quantity_in_stock: "0", reorder_level: "5", bin_location: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (categoryFilter) qs.set("category", categoryFilter);
      if (lowStockOnly) qs.set("low_stock_only", "true");
      const rows = await api.get<Part[]>(`/parts?${qs}`);
      setParts(rows);
      if (!search.trim() && !categoryFilter && !lowStockOnly) {
        setAllCategories(Array.from(new Set(rows.map((r) => r.category))).sort());
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to load inventory", "error");
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, lowStockOnly, notify]);

  useEffect(() => { void load(); }, [load]);

  const metrics = useMemo(() => {
    const stockValue = parts.reduce((sum, p) => sum + p.unit_cost * p.quantity_in_stock, 0);
    const lowCount = parts.filter((p) => p.is_low_stock).length;
    const outCount = parts.filter((p) => p.quantity_in_stock <= 0).length;
    return { totalSkus: parts.length, stockValue, lowCount, outCount };
  }, [parts]);

  function openCreate() {
    setEditing(null);
    setForm({ sku: "", name: "", category: "Filters", brand: "", supplier: "", unit_cost: "", unit_price: "", quantity_in_stock: "0", reorder_level: "5", bin_location: "" });
    setCreateOpen(true);
  }

  function openEdit(part: Part) {
    setEditing(part);
    setForm({
      sku: part.sku,
      name: part.name,
      category: part.category,
      brand: part.brand || "",
      supplier: part.supplier || "",
      unit_cost: String(part.unit_cost),
      unit_price: String(part.unit_price),
      quantity_in_stock: String(part.quantity_in_stock),
      reorder_level: String(part.reorder_level),
      bin_location: part.bin_location || "",
    });
    setCreateOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    try {
      if (editing) {
        await api.patch(`/parts/${editing.id}`, {
          name: form.name,
          category: form.category,
          brand: form.brand || undefined,
          supplier: form.supplier || undefined,
          bin_location: form.bin_location || undefined,
          unit_cost: Number(form.unit_cost),
          unit_price: Number(form.unit_price),
          reorder_level: Number(form.reorder_level),
        });
        notify(`Updated ${editing.sku}.`);
      } else {
        await api.post("/parts", {
          sku: form.sku,
          name: form.name,
          category: form.category,
          brand: form.brand || undefined,
          supplier: form.supplier || undefined,
          bin_location: form.bin_location || undefined,
          unit_cost: Number(form.unit_cost),
          unit_price: Number(form.unit_price),
          quantity_in_stock: Number(form.quantity_in_stock),
          reorder_level: Number(form.reorder_level),
        });
        notify("Spare part added to inventory.");
      }
      setCreateOpen(false);
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to save part", "error");
    }
  }

  async function handleAdjust(e: FormEvent) {
    e.preventDefault();
    if (!adjustPart) return;
    try {
      await api.post(`/parts/${adjustPart.id}/adjust`, { delta: Number(delta), reason });
      notify(`Updated stock for ${adjustPart.sku}.`);
      setAdjustPart(null);
      void load();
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
          <span className={`font-semibold tabular-nums ${p.quantity_in_stock <= 0 ? "text-rose-500" : p.is_low_stock ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"}`}>{p.quantity_in_stock}</span>
          <span className="text-[11px] text-[var(--text-muted)]">/ min {p.reorder_level}</span>
          {p.quantity_in_stock <= 0 ? (
            <Badge variant="danger">Out</Badge>
          ) : p.is_low_stock ? (
            <Badge variant="warning"><AlertTriangle className="h-3 w-3" /> Low</Badge>
          ) : null}
        </div>
      ),
    },
    ...(canManage ? [{
      key: "act", header: "",
      render: (p: Part) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button size="sm" variant="ghost" aria-label={`Edit ${p.name}`} onClick={(e) => { e.stopPropagation(); openEdit(p); }}>
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button size="sm" variant="secondary" onClick={(e) => { e.stopPropagation(); setAdjustPart(p); setDelta("10"); setReason("Supplier restock"); }}>
            <ArrowUpDown className="h-3.5 w-3.5" /> Adjust
          </Button>
        </div>
      ),
    }] : []),
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Spare Parts Inventory"
        subtitle="Track OEM stock levels, reorder thresholds, bin locations & instant stock adjustments."
        actions={
          <>
            {canManage && (
              <Button variant="secondary" size="sm" onClick={() => api.downloadCsv("/parts/export/csv", "inventory_parts.csv").catch((e) => notify(e.message, "error"))}>
                <Download className="h-4 w-4" /> CSV
              </Button>
            )}
            {canManage && <Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> Add Part</Button>}
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard label="Active SKUs" value={metrics.totalSkus} subtext="Tracked parts" icon={<Package className="h-5 w-5" />} />
        <StatCard label="Inventory Value" value={formatINR(metrics.stockValue)} subtext="At unit cost" icon={<IndianRupee className="h-5 w-5" />} tone="success" />
        <StatCard label="Low Stock" value={metrics.lowCount} subtext="Below reorder level" icon={<AlertTriangle className="h-5 w-5" />} tone={metrics.lowCount > 0 ? "warning" : "success"} />
        <StatCard label="Out of Stock" value={metrics.outCount} subtext="Needs immediate order" icon={<PackageX className="h-5 w-5" />} tone={metrics.outCount > 0 ? "danger" : "success"} />
      </div>

      <SearchFilterBar value={search} onChange={setSearch} placeholder="Search SKU, part name, or brand...">
        <div className="w-40 shrink-0">
          <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="py-1.5 text-xs" aria-label="Filter by category">
            <option value="">All Categories</option>
            {allCategories.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
        </div>
        <Button size="sm" variant={lowStockOnly ? "primary" : "secondary"} aria-pressed={lowStockOnly} onClick={() => setLowStockOnly((v) => !v)} className="shrink-0">
          <AlertTriangle className="h-3.5 w-3.5" /> Low Stock Only
        </Button>
      </SearchFilterBar>

      <DataTable columns={columns} rows={parts} loading={loading} onRowClick={canManage ? openEdit : undefined} />

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title={editing ? `Edit Part — ${editing.sku}` : "Add Spare Part"}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="SKU"><Input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} placeholder="PRT-STR-01" disabled={Boolean(editing)} required /></Field>
            <Field label="Category"><Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} required /></Field>
          </div>
          <Field label="Part Name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></Field>
          <div className="grid sm:grid-cols-3 gap-4">
            <Field label="Brand"><Input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} /></Field>
            <Field label="Supplier"><Input value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })} /></Field>
            <Field label="Bin Location"><Input value={form.bin_location} onChange={(e) => setForm({ ...form, bin_location: e.target.value })} placeholder="A1-04" /></Field>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Unit Cost (INR)"><Input type="number" min="0" step="0.01" value={form.unit_cost} onChange={(e) => setForm({ ...form, unit_cost: e.target.value })} required /></Field>
            <Field label="Selling Price (INR)"><Input type="number" min="0" step="0.01" value={form.unit_price} onChange={(e) => setForm({ ...form, unit_price: e.target.value })} required /></Field>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            {!editing && (
              <Field label="Initial Stock"><Input type="number" min="0" value={form.quantity_in_stock} onChange={(e) => setForm({ ...form, quantity_in_stock: e.target.value })} required /></Field>
            )}
            <Field label="Reorder Level"><Input type="number" min="0" value={form.reorder_level} onChange={(e) => setForm({ ...form, reorder_level: e.target.value })} required /></Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">{editing ? "Save Changes" : "Add Part"}</Button>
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