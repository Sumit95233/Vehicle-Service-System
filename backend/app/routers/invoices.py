from datetime import date, timedelta

from fastapi import APIRouter, Depends, Query, status
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.core.database import get_db
from app.core.deps import get_current_user, require_roles
from app.core.exceptions import BusinessRuleError, ConflictError, ForbiddenError, NotFoundError
from app.models.customer import Customer
from app.models.invoice import Invoice, InvoiceStatus, Payment
from app.models.user import User, UserRole
from app.models.work_order import WorkOrder
from app.schemas.invoice import InvoiceCreate, InvoicePrintPayload, InvoiceRead, PaymentCreate
from app.schemas.work_order import WorkOrderItemRead
from app.services.audit import log_action
from app.services.billing_service import compute_invoice_totals, generate_invoice_number, reconcile_invoice_status
from app.services.export_service import build_csv

router = APIRouter(prefix="/invoices", tags=["Invoices"])
settings = get_settings()


def _load_invoice(db: Session, invoice_id: int) -> Invoice:
    inv = db.scalar(
        select(Invoice).options(
            joinedload(Invoice.customer),
            joinedload(Invoice.work_order).joinedload(WorkOrder.vehicle),
            joinedload(Invoice.work_order).joinedload(WorkOrder.items),
            joinedload(Invoice.payments),
        ).where(Invoice.id == invoice_id)
    )
    if not inv:
        raise NotFoundError("Invoice not found.")
    return inv


def _serialize_invoice(inv: Invoice) -> InvoiceRead:
    data = InvoiceRead.model_validate(inv)
    data.balance_due = round(max(inv.total_amount - inv.amount_paid, 0.0), 2)
    if inv.customer:
        data.customer_name = inv.customer.full_name
        data.customer_phone = inv.customer.phone
        data.customer_email = inv.customer.email
        data.customer_address = inv.customer.address
        data.customer_gst = inv.customer.gst_number
    if inv.work_order:
        data.order_number = inv.work_order.order_number
        if inv.work_order.vehicle:
            v = inv.work_order.vehicle
            data.vehicle_label = f"{v.year} {v.make} {v.model}"
            data.registration_number = v.registration_number
    return data


@router.get("/export/csv")
def export_invoices_csv(db: Session = Depends(get_db), _actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR))) -> Response:
    invoices = db.scalars(select(Invoice).options(joinedload(Invoice.customer), joinedload(Invoice.work_order)).order_by(Invoice.id.desc())).all()
    csv_text = build_csv(
        ["Invoice #", "Job Card", "Customer", "Issued", "Taxable (INR)", "CGST", "SGST", "Total (INR)", "Paid", "Status"],
        [[i.invoice_number, i.work_order.order_number if i.work_order else "", i.customer.full_name if i.customer else "", i.issued_date, i.taxable_amount, i.cgst_amount, i.sgst_amount, i.total_amount, i.amount_paid, i.status.value] for i in invoices],
    )
    return Response(content=csv_text, media_type="text/csv", headers={"Content-Disposition": "attachment; filename=invoices.csv"})


@router.get("", response_model=list[InvoiceRead])
def list_invoices(invoice_status: InvoiceStatus | None = Query(default=None, alias="status"), db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> list[InvoiceRead]:
    stmt = select(Invoice).options(joinedload(Invoice.customer), joinedload(Invoice.work_order).joinedload(WorkOrder.vehicle), joinedload(Invoice.payments))
    if current_user.role == UserRole.CUSTOMER:
        stmt = stmt.join(Customer).where(Customer.user_id == current_user.id)
    if invoice_status:
        stmt = stmt.where(Invoice.status == invoice_status)
    return [_serialize_invoice(i) for i in db.scalars(stmt.order_by(Invoice.created_at.desc())).unique().all()]


@router.get("/{invoice_id}", response_model=InvoiceRead)
def get_invoice(invoice_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> InvoiceRead:
    inv = _load_invoice(db, invoice_id)
    if current_user.role == UserRole.CUSTOMER and (not inv.customer or inv.customer.user_id != current_user.id):
        raise ForbiddenError("You can only view your own invoices.")
    return _serialize_invoice(inv)


@router.get("/{invoice_id}/print", response_model=InvoicePrintPayload)
def get_printable_invoice(invoice_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> InvoicePrintPayload:
    inv = _load_invoice(db, invoice_id)
    if current_user.role == UserRole.CUSTOMER and (not inv.customer or inv.customer.user_id != current_user.id):
        raise ForbiddenError("You can only view your own invoices.")
    items = [WorkOrderItemRead.model_validate(item) for item in (inv.work_order.items if inv.work_order else [])]
    return InvoicePrintPayload(
        invoice=_serialize_invoice(inv), items=items, company_name=settings.company_name,
        company_gstin=settings.company_gstin, company_address=settings.company_address,
        company_phone=settings.company_phone, company_email=settings.company_email,
    )


@router.post("", response_model=InvoiceRead, status_code=status.HTTP_201_CREATED)
def create_invoice(payload: InvoiceCreate, db: Session = Depends(get_db), actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR))) -> InvoiceRead:
    order = db.scalar(select(WorkOrder).options(joinedload(WorkOrder.items), joinedload(WorkOrder.invoice)).where(WorkOrder.id == payload.work_order_id))
    if not order:
        raise NotFoundError("Work order not found.")
    if order.invoice:
        raise ConflictError(f"Invoice {order.invoice.invoice_number} already exists for this work order.")
    if not order.items:
        raise BusinessRuleError("Add at least one labor service or spare part before generating an invoice.")
    totals = compute_invoice_totals(order, discount_amount=payload.discount_amount, gst_rate=payload.gst_rate)
    inv = Invoice(
        invoice_number=generate_invoice_number(db), work_order_id=order.id, customer_id=order.customer_id,
        **totals, issued_date=date.today(), due_date=payload.due_date or (date.today() + timedelta(days=15)),
        notes=payload.notes, status=InvoiceStatus.UNPAID,
    )
    db.add(inv)
    db.flush()
    log_action(db, action="invoice.create", entity_type="invoice", entity_id=inv.invoice_number, summary=f"Generated invoice {inv.invoice_number} for {order.order_number} (INR {inv.total_amount:.2f})", actor=actor)
    db.commit()
    return _serialize_invoice(_load_invoice(db, inv.id))


@router.post("/{invoice_id}/payments", response_model=InvoiceRead, status_code=status.HTTP_201_CREATED)
def record_payment(invoice_id: int, payload: PaymentCreate, db: Session = Depends(get_db), actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR))) -> InvoiceRead:
    inv = _load_invoice(db, invoice_id)
    if inv.status == InvoiceStatus.VOID:
        raise BusinessRuleError("Cannot record payment on a voided invoice.")
    balance = round(inv.total_amount - inv.amount_paid, 2)
    if payload.amount > balance + 0.01:
        raise BusinessRuleError(f"Payment amount ({payload.amount:.2f}) exceeds remaining balance ({balance:.2f}).")
    db.add(Payment(invoice_id=inv.id, amount=round(payload.amount, 2), method=payload.method, reference_number=payload.reference_number, notes=payload.notes))
    db.flush()
    db.refresh(inv)
    reconcile_invoice_status(inv)
    log_action(db, action="invoice.payment", entity_type="invoice", entity_id=inv.invoice_number, summary=f"Recorded {payload.method.value.upper()} payment of INR {payload.amount:.2f} on {inv.invoice_number}", actor=actor)
    db.commit()
    return _serialize_invoice(_load_invoice(db, inv.id))
