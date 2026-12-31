from datetime import date, timedelta

from fastapi import APIRouter, Depends, Query, status
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.core.database import get_billing_db, get_fleet_db, get_identity_db, get_telemetry_db, get_workshop_db
from app.core.deps import get_current_user, require_roles
from app.core.exceptions import BusinessRuleError, ConflictError, ForbiddenError, NotFoundError
from app.models.customer import Customer
from app.models.invoice import Invoice, InvoiceStatus, Payment
from app.models.user import User, UserRole
from app.models.vehicle import Vehicle
from app.models.work_order import WorkOrder
from app.schemas.invoice import InvoiceCreate, InvoicePrintPayload, InvoiceRead, PaymentCreate
from app.schemas.work_order import WorkOrderItemRead
from app.services.audit import log_action
from app.services.billing_service import compute_invoice_totals, generate_invoice_number, reconcile_invoice_status
from app.services.export_service import build_csv

router = APIRouter(prefix="/invoices", tags=["Invoices"])
settings = get_settings()


def _load_invoice(billing_db: Session, invoice_id: int) -> Invoice:
    inv = billing_db.scalar(select(Invoice).options(joinedload(Invoice.payments)).where(Invoice.id == invoice_id))
    if not inv:
        raise NotFoundError("Invoice not found.")
    return inv


def _serialize_invoices(invoices: list[Invoice], identity_db: Session, workshop_db: Session, fleet_db: Session) -> list[InvoiceRead]:
    if not invoices:
        return []
    cids = list({i.customer_id for i in invoices})
    oids = list({i.work_order_id for i in invoices})
    cust_map = {c.id: c for c in identity_db.scalars(select(Customer).where(Customer.id.in_(cids))).all()}
    wo_map = {o.id: o for o in workshop_db.scalars(select(WorkOrder).where(WorkOrder.id.in_(oids))).all()}
    vids = list({o.vehicle_id for o in wo_map.values()})
    veh_map = {v.id: v for v in (fleet_db.scalars(select(Vehicle).where(Vehicle.id.in_(vids))).all() if vids else [])}
    out: list[InvoiceRead] = []
    for inv in invoices:
        d = InvoiceRead.model_validate(inv)
        d.balance_due = round(max(inv.total_amount - inv.amount_paid, 0.0), 2)
        c = cust_map.get(inv.customer_id)
        if c:
            d.customer_name, d.customer_phone, d.customer_email, d.customer_address, d.customer_gst = c.full_name, c.phone, c.email, c.address, c.gst_number
        wo = wo_map.get(inv.work_order_id)
        if wo:
            d.order_number = wo.order_number
            v = veh_map.get(wo.vehicle_id)
            if v:
                d.vehicle_label = f"{v.year} {v.make} {v.model}"
                d.registration_number = v.registration_number
        out.append(d)
    return out


@router.get("/export/csv")
def export_invoices_csv(billing_db: Session = Depends(get_billing_db), identity_db: Session = Depends(get_identity_db), workshop_db: Session = Depends(get_workshop_db), _actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR))) -> Response:
    invoices = billing_db.scalars(select(Invoice).order_by(Invoice.id.desc())).all()
    cust_map = {c.id: c.full_name for c in identity_db.scalars(select(Customer)).all()}
    wo_map = {o.id: o.order_number for o in workshop_db.scalars(select(WorkOrder)).all()}
    csv_text = build_csv(
        ["Invoice #", "Job Card", "Customer", "Issued", "Taxable (INR)", "CGST", "SGST", "Total (INR)", "Paid", "Status"],
        [[i.invoice_number, wo_map.get(i.work_order_id, ""), cust_map.get(i.customer_id, ""), i.issued_date, i.taxable_amount, i.cgst_amount, i.sgst_amount, i.total_amount, i.amount_paid, i.status.value] for i in invoices],
    )
    return Response(content=csv_text, media_type="text/csv", headers={"Content-Disposition": "attachment; filename=invoices.csv"})


@router.get("", response_model=list[InvoiceRead])
def list_invoices(
    invoice_status: InvoiceStatus | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None),
    billing_db: Session = Depends(get_billing_db), identity_db: Session = Depends(get_identity_db),
    workshop_db: Session = Depends(get_workshop_db), fleet_db: Session = Depends(get_fleet_db),
    current_user: User = Depends(get_current_user),
) -> list[InvoiceRead]:
    stmt = select(Invoice).options(joinedload(Invoice.payments))
    if current_user.role == UserRole.CUSTOMER:
        cust = identity_db.scalar(select(Customer).where(Customer.user_id == current_user.id))
        if not cust:
            return []
        stmt = stmt.where(Invoice.customer_id == cust.id)
    if invoice_status:
        stmt = stmt.where(Invoice.status == invoice_status)
    rows = billing_db.scalars(stmt.order_by(Invoice.created_at.desc())).unique().all()
    serialized = _serialize_invoices(rows, identity_db, workshop_db, fleet_db)
    if search and search.strip():
        needle = search.strip().lower()
        serialized = [
            inv for inv in serialized
            if needle in inv.invoice_number.lower()
            or needle in (inv.order_number or "").lower()
            or needle in (inv.customer_name or "").lower()
            or needle in (inv.registration_number or "").lower()
            or needle in (inv.vehicle_label or "").lower()
        ]
    return serialized


@router.get("/{invoice_id}", response_model=InvoiceRead)
def get_invoice(invoice_id: int, billing_db: Session = Depends(get_billing_db), identity_db: Session = Depends(get_identity_db), workshop_db: Session = Depends(get_workshop_db), fleet_db: Session = Depends(get_fleet_db), current_user: User = Depends(get_current_user)) -> InvoiceRead:
    inv = _load_invoice(billing_db, invoice_id)
    if current_user.role == UserRole.CUSTOMER:
        cust = identity_db.get(Customer, inv.customer_id)
        if not cust or cust.user_id != current_user.id:
            raise ForbiddenError("You can only view your own invoices.")
    return _serialize_invoices([inv], identity_db, workshop_db, fleet_db)[0]


@router.get("/{invoice_id}/print", response_model=InvoicePrintPayload)
def get_printable_invoice(invoice_id: int, billing_db: Session = Depends(get_billing_db), identity_db: Session = Depends(get_identity_db), workshop_db: Session = Depends(get_workshop_db), fleet_db: Session = Depends(get_fleet_db), current_user: User = Depends(get_current_user)) -> InvoicePrintPayload:
    inv = _load_invoice(billing_db, invoice_id)
    if current_user.role == UserRole.CUSTOMER:
        cust = identity_db.get(Customer, inv.customer_id)
        if not cust or cust.user_id != current_user.id:
            raise ForbiddenError("You can only view your own invoices.")
    wo = workshop_db.scalar(select(WorkOrder).options(joinedload(WorkOrder.items)).where(WorkOrder.id == inv.work_order_id))
    items = [WorkOrderItemRead.model_validate(item) for item in (wo.items if wo else [])]
    return InvoicePrintPayload(
        invoice=_serialize_invoices([inv], identity_db, workshop_db, fleet_db)[0], items=items,
        company_name=settings.company_name, company_gstin=settings.company_gstin,
        company_address=settings.company_address, company_phone=settings.company_phone, company_email=settings.company_email,
    )


@router.post("", response_model=InvoiceRead, status_code=status.HTTP_201_CREATED)
def create_invoice(
    payload: InvoiceCreate, billing_db: Session = Depends(get_billing_db), identity_db: Session = Depends(get_identity_db),
    workshop_db: Session = Depends(get_workshop_db), fleet_db: Session = Depends(get_fleet_db),
    telemetry_db: Session = Depends(get_telemetry_db), actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR)),
) -> InvoiceRead:
    order = workshop_db.scalar(select(WorkOrder).options(joinedload(WorkOrder.items)).where(WorkOrder.id == payload.work_order_id))
    if not order:
        raise NotFoundError("Work order not found.")
    existing = billing_db.scalar(select(Invoice).where(Invoice.work_order_id == order.id))
    if existing:
        raise ConflictError(f"Invoice {existing.invoice_number} already exists for this work order.")
    if not order.items:
        raise BusinessRuleError("Add at least one labor service or spare part before generating an invoice.")
    totals = compute_invoice_totals(order, discount_amount=payload.discount_amount, gst_rate=payload.gst_rate)
    inv = Invoice(invoice_number=generate_invoice_number(billing_db), work_order_id=order.id, customer_id=order.customer_id, **totals, issued_date=date.today(), due_date=payload.due_date or (date.today() + timedelta(days=15)), notes=payload.notes, status=InvoiceStatus.UNPAID)
    billing_db.add(inv)
    billing_db.commit()
    log_action(telemetry_db, action="invoice.create", entity_type="invoice", entity_id=inv.invoice_number, summary=f"Generated invoice {inv.invoice_number} for {order.order_number} (INR {inv.total_amount:.2f})", actor=actor)
    return _serialize_invoices([_load_invoice(billing_db, inv.id)], identity_db, workshop_db, fleet_db)[0]


@router.post("/{invoice_id}/payments", response_model=InvoiceRead, status_code=status.HTTP_201_CREATED)
def record_payment(
    invoice_id: int, payload: PaymentCreate, billing_db: Session = Depends(get_billing_db),
    identity_db: Session = Depends(get_identity_db), workshop_db: Session = Depends(get_workshop_db),
    fleet_db: Session = Depends(get_fleet_db), telemetry_db: Session = Depends(get_telemetry_db),
    actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR)),
) -> InvoiceRead:
    inv = _load_invoice(billing_db, invoice_id)
    if inv.status == InvoiceStatus.VOID:
        raise BusinessRuleError("Cannot record payment on a voided invoice.")
    balance = round(inv.total_amount - inv.amount_paid, 2)
    if payload.amount > balance + 0.01:
        raise BusinessRuleError(f"Payment amount ({payload.amount:.2f}) exceeds remaining balance ({balance:.2f}).")
    billing_db.add(Payment(invoice_id=inv.id, amount=round(payload.amount, 2), method=payload.method, reference_number=payload.reference_number, notes=payload.notes))
    billing_db.flush()
    billing_db.refresh(inv)
    reconcile_invoice_status(inv)
    billing_db.commit()
    log_action(telemetry_db, action="invoice.payment", entity_type="invoice", entity_id=inv.invoice_number, summary=f"Recorded {payload.method.value.upper()} payment of INR {payload.amount:.2f} on {inv.invoice_number}", actor=actor)
    return _serialize_invoices([_load_invoice(billing_db, inv.id)], identity_db, workshop_db, fleet_db)[0]
