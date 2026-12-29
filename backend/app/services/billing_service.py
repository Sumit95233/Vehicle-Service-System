from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.exceptions import BusinessRuleError
from app.models.invoice import Invoice, InvoiceStatus
from app.models.work_order import WorkOrder, WorkOrderItemType


def generate_invoice_number(db: Session) -> str:
    """Generate a sequential GST invoice number formatted as INV-YYYY-XXXX."""
    year = datetime.now(timezone.utc).year
    prefix = f"INV-{year}-"
    existing = db.scalar(
        select(func.count(Invoice.id)).where(Invoice.invoice_number.like(f"{prefix}%"))
    ) or 0
    seq = existing + 1
    while db.scalar(select(Invoice.id).where(Invoice.invoice_number == f"{prefix}{seq:04d}")):
        seq += 1
    return f"{prefix}{seq:04d}"


def compute_invoice_totals(
    order: WorkOrder,
    *,
    discount_amount: float = 0.0,
    gst_rate: float = 18.0,
) -> dict[str, float]:
    """Calculate labor/parts subtotals, taxable base, CGST, SGST, and grand total."""
    subtotal_labor = round(
        sum(item.line_total for item in order.items if item.item_type == WorkOrderItemType.SERVICE),
        2,
    )
    subtotal_parts = round(
        sum(item.line_total for item in order.items if item.item_type == WorkOrderItemType.PART),
        2,
    )
    gross = round(subtotal_labor + subtotal_parts, 2)
    if discount_amount < 0:
        raise BusinessRuleError("Discount amount cannot be negative.")
    if discount_amount > gross:
        raise BusinessRuleError("Discount amount cannot exceed the subtotal.")

    taxable_amount = round(gross - discount_amount, 2)
    total_gst = round(taxable_amount * (gst_rate / 100.0), 2)
    cgst_amount = round(total_gst / 2.0, 2)
    sgst_amount = round(total_gst - cgst_amount, 2)
    total_amount = round(taxable_amount + cgst_amount + sgst_amount, 2)

    return {
        "subtotal_labor": subtotal_labor,
        "subtotal_parts": subtotal_parts,
        "discount_amount": round(discount_amount, 2),
        "taxable_amount": taxable_amount,
        "gst_rate": round(gst_rate, 2),
        "cgst_amount": cgst_amount,
        "sgst_amount": sgst_amount,
        "total_amount": total_amount,
    }


def reconcile_invoice_status(invoice: Invoice) -> InvoiceStatus:
    """Update invoice status from recorded payments."""
    if invoice.status == InvoiceStatus.VOID:
        return invoice.status
    paid = round(sum(p.amount for p in invoice.payments), 2)
    invoice.amount_paid = paid
    if paid <= 0:
        invoice.status = InvoiceStatus.UNPAID
    elif paid + 0.01 >= invoice.total_amount:
        invoice.status = InvoiceStatus.PAID
    else:
        invoice.status = InvoiceStatus.PARTIAL
    return invoice.status
