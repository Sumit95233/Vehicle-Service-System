import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Printer, Gauge, AlertTriangle, RefreshCw } from "lucide-react";
import { api } from "../lib/api";
import { formatDate, formatINRPrecise, humanizeStatus } from "../lib/format";
import { Button } from "../components/ui/FormControls";
import { StatusPill } from "../components/ui/Display";
import { LoadingSpinner } from "../components/ui/Feedback";
import type { InvoicePrintPayload } from "../types";

export function PrintableInvoicePage() {
  const { id } = useParams();
  const [payload, setPayload] = useState<InvoicePrintPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      setPayload(await api.get<InvoicePrintPayload>(`/invoices/${id}/print`));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invoice could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  if (loading) return <LoadingSpinner label="Preparing printable tax invoice..." />;

  if (error || !payload) {
    return (
      <div className="surface-card max-w-md mx-auto mt-12 p-8 text-center space-y-4">
        <AlertTriangle className="h-8 w-8 mx-auto text-amber-400" />
        <div className="space-y-1">
          <h1 className="font-[var(--font-display)] text-lg font-semibold">Invoice unavailable</h1>
          <p className="text-sm text-[var(--text-muted)]">{error || "We could not locate this tax invoice."}</p>
        </div>
        <div className="flex items-center justify-center gap-2">
          <Link to="/invoices"><Button variant="secondary"><ArrowLeft className="h-4 w-4" /> Invoices</Button></Link>
          <Button onClick={() => void load()}><RefreshCw className="h-4 w-4" /> Retry</Button>
        </div>
      </div>
    );
  }

  const { invoice, items } = payload;

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="no-print flex items-center justify-between">
        <Link to="/invoices" className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)]">
          <ArrowLeft className="h-4 w-4" /> Back to Invoices
        </Link>
        <Button onClick={() => window.print()}><Printer className="h-4 w-4" /> Print / Save PDF</Button>
      </div>

      <div className="print-sheet surface-card p-5 sm:p-8 space-y-8">
        <div className="flex flex-wrap justify-between gap-6 border-b border-[var(--border-color)] pb-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[var(--accent)]">
              <Gauge className="h-6 w-6" />
              <span className="font-[var(--font-display)] text-xl font-bold text-[var(--text-primary)]">{payload.company_name}</span>
            </div>
            <p className="text-xs text-[var(--text-muted)] max-w-sm">{payload.company_address}</p>
            <p className="text-xs text-[var(--text-muted)]">GSTIN: <span className="font-mono">{payload.company_gstin}</span> · {payload.company_phone}</p>
          </div>
          <div className="text-right space-y-1">
            <p className="text-xs uppercase tracking-widest text-[var(--text-muted)]">Tax Invoice</p>
            <p className="font-mono text-lg font-bold">{invoice.invoice_number}</p>
            <p className="text-xs text-[var(--text-muted)]">Issued: {formatDate(invoice.issued_date)}</p>
            <div className="pt-1 flex justify-end"><StatusPill status={invoice.status} /></div>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-6 text-sm">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">Billed To</p>
            <p className="font-semibold">{invoice.customer_name}</p>
            <p className="text-xs text-[var(--text-muted)]">{invoice.customer_address || "—"}</p>
            <p className="text-xs text-[var(--text-muted)]">{invoice.customer_phone} · {invoice.customer_email}</p>
            {invoice.customer_gst && <p className="text-xs font-mono text-[var(--text-muted)]">GSTIN: {invoice.customer_gst}</p>}
          </div>
          <div className="sm:text-right">
            <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">Vehicle &amp; Job Card</p>
            <p className="font-semibold">{invoice.vehicle_label}</p>
            <p className="font-mono text-xs text-[var(--accent)]">{invoice.registration_number}</p>
            <p className="text-xs text-[var(--text-muted)]">Job Card: {invoice.order_number}</p>
          </div>
        </div>

        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full min-w-[560px] text-sm border-collapse">
            <thead>
              <tr className="border-y border-[var(--border-color)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                <th className="py-2.5 text-left">Type</th>
                <th className="py-2.5 text-left">Description</th>
                <th className="py-2.5 text-right">Qty</th>
                <th className="py-2.5 text-right">Unit Price</th>
                <th className="py-2.5 text-right">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-color)]">
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="py-3 text-xs uppercase text-[var(--text-muted)]">{item.item_type}</td>
                  <td className="py-3 font-medium">{item.description}</td>
                  <td className="py-3 text-right tabular-nums">{item.quantity}</td>
                  <td className="py-3 text-right tabular-nums">{formatINRPrecise(item.unit_price)}</td>
                  <td className="py-3 text-right font-medium tabular-nums">{formatINRPrecise(item.line_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end">
          <div className="w-full max-w-xs space-y-2 text-sm border-t border-[var(--border-color)] pt-4">
            <div className="flex justify-between"><span className="text-[var(--text-muted)]">Labor Subtotal</span><span className="tabular-nums">{formatINRPrecise(invoice.subtotal_labor)}</span></div>
            <div className="flex justify-between"><span className="text-[var(--text-muted)]">Parts Subtotal</span><span className="tabular-nums">{formatINRPrecise(invoice.subtotal_parts)}</span></div>
            {invoice.discount_amount > 0 && <div className="flex justify-between text-emerald-700 dark:text-emerald-400 print:text-emerald-700"><span>Discount</span><span className="tabular-nums">-{formatINRPrecise(invoice.discount_amount)}</span></div>}
            <div className="flex justify-between"><span className="text-[var(--text-muted)]">Taxable Value</span><span className="tabular-nums">{formatINRPrecise(invoice.taxable_amount)}</span></div>
            <div className="flex justify-between"><span className="text-[var(--text-muted)]">CGST ({invoice.gst_rate / 2}%)</span><span className="tabular-nums">{formatINRPrecise(invoice.cgst_amount)}</span></div>
            <div className="flex justify-between"><span className="text-[var(--text-muted)]">SGST ({invoice.gst_rate / 2}%)</span><span className="tabular-nums">{formatINRPrecise(invoice.sgst_amount)}</span></div>
            <div className="flex justify-between border-t border-[var(--border-strong)] pt-2 text-base font-bold"><span>Grand Total</span><span className="tabular-nums">{formatINRPrecise(invoice.total_amount)}</span></div>
            <div className="flex justify-between text-emerald-700 dark:text-emerald-400 print:text-emerald-700"><span>Paid</span><span className="tabular-nums">{formatINRPrecise(invoice.amount_paid)}</span></div>
            <div className="flex justify-between font-semibold"><span>Balance Due</span><span className="tabular-nums">{formatINRPrecise(invoice.balance_due)}</span></div>
          </div>
        </div>

        {invoice.payments.length > 0 && (
          <div className="border-t border-[var(--border-color)] pt-4 text-xs">
            <p className="uppercase tracking-wider text-[var(--text-muted)] mb-2">Payment History</p>
            {invoice.payments.map((p) => (
              <div key={p.id} className="flex justify-between py-1">
                <span>{formatDate(p.paid_at)} · {humanizeStatus(p.method)} {p.reference_number ? `(${p.reference_number})` : ""}</span>
                <span className="font-mono font-medium">{formatINRPrecise(p.amount)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}