import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Download, Printer, IndianRupee, Receipt, CheckCircle2, Clock } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { formatDate, formatINR, formatINRPrecise } from "../lib/format";
import { PageHeader, StatCard, StatusPill } from "../components/ui/Display";
import { LicensePlate } from "../components/ui/LicensePlate";
import { Button, Field, Input, Select } from "../components/ui/FormControls";
import { DataTable, type Column } from "../components/ui/DataTable";
import { SearchFilterBar } from "../components/ui/FilterControls";
import { Modal } from "../components/ui/Modal";
import type { Invoice, InvoiceStatus, PaymentMethod } from "../types";

export function InvoicesPage() {
  const { canManage } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | InvoiceStatus>("");
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState<Invoice | null>(null);
  const [payForm, setPayForm] = useState({ amount: "", method: "upi" as PaymentMethod, reference_number: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter) qs.set("status", statusFilter);
      if (search.trim()) qs.set("search", search.trim());
      const query = qs.toString() ? `?${qs.toString()}` : "";
      setInvoices(await api.get<Invoice[]>(`/invoices${query}`));
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to load invoices", "error");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, notify]);

  useEffect(() => { void load(); }, [load]);

  const metrics = useMemo(() => {
    const active = invoices.filter((i) => i.status !== "void");
    const billed = active.reduce((s, i) => s + i.total_amount, 0);
    const collected = active.reduce((s, i) => s + i.amount_paid, 0);
    const balance = active.reduce((s, i) => s + i.balance_due, 0);
    const openCount = active.filter((i) => i.status === "unpaid" || i.status === "partial").length;
    return { billed, collected, balance, openCount, total: active.length };
  }, [invoices]);

  async function handlePayment(e: FormEvent) {
    e.preventDefault();
    if (!paying) return;
    try {
      await api.post(`/invoices/${paying.id}/payments`, {
        amount: Number(payForm.amount),
        method: payForm.method,
        reference_number: payForm.reference_number || undefined,
      });
      notify(`Payment recorded for ${paying.invoice_number}.`);
      setPaying(null);
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Payment failed", "error");
    }
  }

  const columns: Column<Invoice>[] = [
    { key: "num", header: "Invoice #", sortValue: (i) => i.invoice_number, render: (i) => <div className="whitespace-nowrap"><p className="font-mono text-xs font-semibold text-[var(--accent)]">{i.invoice_number}</p><p className="text-[11px] font-mono text-[var(--text-muted)]">{i.order_number}</p></div> },
    { key: "cust", header: "Customer / Vehicle", sortValue: (i) => i.customer_name || "", render: (i) => <div className="min-w-[180px]"><p className="font-medium text-xs whitespace-nowrap">{i.customer_name}</p><div className="flex flex-wrap items-center gap-1.5 mt-1"><LicensePlate plate={i.registration_number} size="xs" /><span className="text-[11px] text-[var(--text-muted)] whitespace-nowrap">{i.vehicle_label}</span></div></div> },
    { key: "issued", header: "Issued", sortValue: (i) => i.issued_date, render: (i) => <span className="text-xs text-[var(--text-muted)] whitespace-nowrap">{formatDate(i.issued_date)}</span> },
    { key: "total", header: "Total (incl. GST)", sortValue: (i) => i.total_amount, render: (i) => <div className="whitespace-nowrap"><p className="text-xs font-semibold tabular-nums">{formatINRPrecise(i.total_amount)}</p><p className="text-[10px] tabular-nums text-[var(--text-muted)]">GST {formatINRPrecise(i.cgst_amount + i.sgst_amount)}</p></div> },
    { key: "bal", header: "Balance Due", sortValue: (i) => i.balance_due, render: (i) => <span className={`text-xs font-semibold tabular-nums ${i.balance_due > 0 ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"}`}>{formatINRPrecise(i.balance_due)}</span> },
    { key: "status", header: "Status", sortValue: (i) => i.status, render: (i) => <StatusPill status={i.status} /> },
    {
      key: "actions", header: "",
      render: (i) => (
        <div className="flex items-center gap-1.5 justify-end">
          <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); navigate(`/invoices/${i.id}`); }}>
            <Printer className="h-3.5 w-3.5" /> Receipt
          </Button>
          {canManage && i.balance_due > 0.01 && (
            <Button size="sm" variant="secondary" onClick={(e) => {
              e.stopPropagation();
              setPaying(i);
              setPayForm({ amount: i.balance_due.toFixed(2), method: "upi", reference_number: "" });
            }}>
              <IndianRupee className="h-3.5 w-3.5" /> Pay
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Invoices & GST Billing"
        subtitle="Itemized CGST/SGST tax invoices, multi-mode payments, and printable receipts."
        actions={
          canManage ? (
            <Button variant="secondary" size="sm" onClick={() => api.downloadCsv("/invoices/export/csv", "invoices.csv").catch((e) => notify(e.message, "error"))}>
              <Download className="h-4 w-4" /> Export CSV
            </Button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard label="Total Billed" value={formatINR(metrics.billed)} subtext={`${metrics.total} active invoices`} icon={<Receipt className="h-5 w-5" />} />
        <StatCard label="Collected" value={formatINR(metrics.collected)} subtext="Payments received" icon={<CheckCircle2 className="h-5 w-5" />} tone="success" />
        <StatCard label="Pending Balance" value={formatINR(metrics.balance)} subtext="Receivable" icon={<IndianRupee className="h-5 w-5" />} tone={metrics.balance > 0 ? "warning" : "success"} />
        <StatCard label="Open Invoices" value={metrics.openCount} subtext="Unpaid / partial" icon={<Clock className="h-5 w-5" />} tone={metrics.openCount > 0 ? "copper" : "success"} />
      </div>

      <SearchFilterBar value={search} onChange={setSearch} placeholder="Search invoice #, job card, customer, or plate...">
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as "" | InvoiceStatus)} className="w-36 py-1.5 text-xs" aria-label="Filter invoices by status">
          <option value="">All Statuses</option>
          <option value="unpaid">Unpaid</option>
          <option value="partial">Partial</option>
          <option value="paid">Paid</option>
        </Select>
      </SearchFilterBar>

      <DataTable columns={columns} rows={invoices} loading={loading} onRowClick={(i) => navigate(`/invoices/${i.id}`)} />

      <Modal open={Boolean(paying)} onClose={() => setPaying(null)} title={`Record Payment — ${paying?.invoice_number || ""}`} size="sm">
        <form onSubmit={handlePayment} className="space-y-4">
          <p className="text-sm text-[var(--text-muted)]">Remaining balance: <strong className="text-[var(--text-primary)]">{formatINRPrecise(paying?.balance_due || 0)}</strong></p>
          <Field label="Amount (INR)"><Input type="number" step="0.01" min="0.01" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} required /></Field>
          <Field label="Payment Method">
            <Select value={payForm.method} onChange={(e) => setPayForm({ ...payForm, method: e.target.value as PaymentMethod })}>
              <option value="upi">UPI</option>
              <option value="card">Card</option>
              <option value="cash">Cash</option>
              <option value="bank_transfer">Bank Transfer</option>
            </Select>
          </Field>
          <Field label="Reference / UTR # (Optional)"><Input value={payForm.reference_number} onChange={(e) => setPayForm({ ...payForm, reference_number: e.target.value })} placeholder="UPI/432981234" /></Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setPaying(null)}>Cancel</Button>
            <Button type="submit">Record Payment</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}