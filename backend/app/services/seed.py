from datetime import date, datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models import (
    AuditLog, BayStatus, Customer, FuelLog, FuelType, Invoice, InvoiceStatus,
    MaintenanceSchedule, Part, Payment, PaymentMethod, ReminderStatus,
    ServiceBay, ServiceCatalogItem, ServiceReminder, User, UserRole,
    Vehicle, VehicleStatus, WorkOrder, WorkOrderItem, WorkOrderItemType,
    WorkOrderPriority, WorkOrderStatus,
)
from app.services.billing_service import compute_invoice_totals, reconcile_invoice_status
from app.services.maintenance_service import compute_next_due

DEMO_ACCOUNTS = [
    {"role": UserRole.ADMIN, "name": "Sumit Raj", "email": "admin@autopulse.in", "password": "Password@123", "hint": "Full workshop control, 5-DB monitor & audit logs"},
    {"role": UserRole.ADVISOR, "name": "Ananya Verma", "email": "advisor@autopulse.in", "password": "Password@123", "hint": "Customers, vehicles, job cards, billing & reminders"},
    {"role": UserRole.MECHANIC, "name": "Rohan Sharma", "email": "mechanic@autopulse.in", "password": "Password@123", "hint": "Assigned job cards, diagnosis & bay status"},
    {"role": UserRole.CUSTOMER, "name": "Priya Nair", "email": "customer@autopulse.in", "password": "Password@123", "hint": "View owned vehicles, service orders & invoices"},
]


def seed_all_databases(
    identity_db: Session,
    fleet_db: Session,
    workshop_db: Session,
    billing_db: Session,
    telemetry_db: Session,
) -> None:
    """Populate all five isolated domain databases once (idempotent)."""
    if identity_db.scalar(select(User.id).limit(1)):
        return

    today = date.today()
    now = datetime.now(timezone.utc)

    # 1. identity.db — Users & Customers
    admin = User(full_name="Sumit Raj", email="admin@autopulse.in", phone="+91 98100 10001", hashed_password=hash_password("Password@123"), role=UserRole.ADMIN, specialization="Operations Director")
    advisor = User(full_name="Ananya Verma", email="advisor@autopulse.in", phone="+91 98100 10002", hashed_password=hash_password("Password@123"), role=UserRole.ADVISOR, specialization="Senior Service Advisor")
    mech1 = User(full_name="Rohan Sharma", email="mechanic@autopulse.in", phone="+91 98100 10003", hashed_password=hash_password("Password@123"), role=UserRole.MECHANIC, specialization="Engine & Transmission")
    mech2 = User(full_name="Vikram Patel", email="vikram@autopulse.in", phone="+91 98100 10004", hashed_password=hash_password("Password@123"), role=UserRole.MECHANIC, specialization="EV & Electrical Diagnostics")
    mech3 = User(full_name="Arjun Deshmukh", email="arjun@autopulse.in", phone="+91 98100 10005", hashed_password=hash_password("Password@123"), role=UserRole.MECHANIC, specialization="Brakes, Suspension & Alignment")
    cust_user = User(full_name="Priya Nair", email="customer@autopulse.in", phone="+91 98201 55412", hashed_password=hash_password("Password@123"), role=UserRole.CUSTOMER)
    identity_db.add_all([admin, advisor, mech1, mech2, mech3, cust_user])
    identity_db.flush()

    c1 = Customer(user_id=cust_user.id, full_name="Priya Nair", email="customer@autopulse.in", phone="+91 98201 55412", address="14B, Marine Heights, Bandra West", city="Mumbai", loyalty_points=420, notes="Prefers WhatsApp updates before pickup.")
    c2 = Customer(full_name="Karan Malhotra", email="karan.malhotra@example.in", phone="+91 98112 77890", address="22, DLF Phase 4", city="Gurugram", gst_number="06AABKM4411B1Z2", loyalty_points=860, notes="Fleet account — 2 executive SUVs.")
    c3 = Customer(full_name="Sneha Kulkarni", email="sneha.k@example.in", phone="+91 97650 33108", address="8, Koregaon Park Lane 6", city="Pune", loyalty_points=210)
    c4 = Customer(full_name="Rajeshwar Rao", email="r.rao@vertexlogistics.in", phone="+91 98450 99214", address="Plot 109, Peenya Industrial Area", city="Bengaluru", gst_number="29AADCV9012K1Z8", loyalty_points=1480, notes="Commercial fleet client — monthly GST billing.")
    c5 = Customer(full_name="Neha Choudhary", email="neha.c@example.in", phone="+91 99280 41236", address="45, Vaishali Nagar", city="Jaipur", loyalty_points=150)
    identity_db.add_all([c1, c2, c3, c4, c5])
    identity_db.commit()

    # 2. fleet.db — Vehicles, Maintenance Schedules, Reminders & Fuel Logs
    vehicles = [
        Vehicle(customer_id=c1.id, registration_number="MH-02-EQ-4821", vin="MALBM51BLKM782341", make="Hyundai", model="Creta SX(O)", year=2023, color="Abyss Black", fuel_type=FuelType.PETROL, transmission="automatic", odometer_km=28450, status=VehicleStatus.IN_SERVICE, insurance_expiry=today + timedelta(days=95), puc_expiry=today + timedelta(days=40)),
        Vehicle(customer_id=c2.id, registration_number="HR-26-DQ-9045", vin="MAT627041NPA19204", make="Tata", model="Harrier Fearless", year=2024, color="Sunlit Yellow", fuel_type=FuelType.DIESEL, transmission="automatic", odometer_km=19200, status=VehicleStatus.IN_SERVICE, insurance_expiry=today + timedelta(days=210), puc_expiry=today + timedelta(days=120)),
        Vehicle(customer_id=c2.id, registration_number="DL-01-CX-3318", vin="MBJ11JV4007561902", make="Toyota", model="Innova Hycross", year=2024, color="Pearl White", fuel_type=FuelType.HYBRID, transmission="automatic", odometer_km=34600, status=VehicleStatus.ACTIVE, insurance_expiry=today + timedelta(days=180), puc_expiry=today + timedelta(days=88)),
        Vehicle(customer_id=c3.id, registration_number="MH-12-TR-7710", vin="MA3EUA61S00481920", make="Maruti Suzuki", model="Grand Vitara", year=2023, color="Celestial Blue", fuel_type=FuelType.CNG, transmission="manual", odometer_km=41800, status=VehicleStatus.MAINTENANCE_DUE, insurance_expiry=today + timedelta(days=28), puc_expiry=today + timedelta(days=12)),
        Vehicle(customer_id=c4.id, registration_number="KA-05-MJ-4091", vin="MA1TA2YU2N2C54901", make="Mahindra", model="XUV700 AX7", year=2023, color="Midnight Black", fuel_type=FuelType.DIESEL, transmission="automatic", odometer_km=52300, status=VehicleStatus.IN_SERVICE, insurance_expiry=today + timedelta(days=140), puc_expiry=today + timedelta(days=65)),
        Vehicle(customer_id=c4.id, registration_number="KA-01-EV-2209", vin="MAT882910EVB00319", make="Tata", model="Nexon EV Max", year=2024, color="Empowered Oxide", fuel_type=FuelType.ELECTRIC, transmission="automatic", odometer_km=16750, status=VehicleStatus.ACTIVE, insurance_expiry=today + timedelta(days=300)),
        Vehicle(customer_id=c5.id, registration_number="RJ-14-CK-6152", vin="MAKGM6632P4109823", make="Honda", model="City ZX", year=2022, color="Meteoroid Grey", fuel_type=FuelType.PETROL, transmission="automatic", odometer_km=38900, status=VehicleStatus.ACTIVE, insurance_expiry=today + timedelta(days=62), puc_expiry=today + timedelta(days=22)),
        Vehicle(customer_id=c1.id, registration_number="MH-01-AB-1194", vin="WVWB2160XNT008412", make="Volkswagen", model="Virtus GT", year=2024, color="Wild Cherry Red", fuel_type=FuelType.PETROL, transmission="automatic", odometer_km=11200, status=VehicleStatus.ACTIVE, insurance_expiry=today + timedelta(days=260), puc_expiry=today + timedelta(days=150)),
    ]
    fleet_db.add_all(vehicles)
    fleet_db.flush()

    for veh, svc_name, int_km, int_days, last_dt, last_km in [
        (vehicles[0], "Engine Oil & Filter Service", 10000, 180, today - timedelta(days=135), 19200),
        (vehicles[1], "Diesel Fuel Filter Replacement", 20000, 365, today - timedelta(days=200), 2000),
        (vehicles[3], "CNG Kit Safety & Leak Inspection", 15000, 180, today - timedelta(days=190), 26500),
        (vehicles[4], "Transmission Fluid Flush", 40000, 365, today - timedelta(days=355), 12000),
        (vehicles[5], "EV Thermal Coolant Check", 20000, 365, today - timedelta(days=90), 8000),
        (vehicles[6], "Brake Fluid Bleed & Replacement", 30000, 365, today - timedelta(days=372), 8500),
    ]:
        next_dt, next_km = compute_next_due(last_service_date=last_dt, last_service_km=last_km, interval_days=int_days, interval_km=int_km)
        sch = MaintenanceSchedule(vehicle_id=veh.id, service_name=svc_name, interval_km=int_km, interval_days=int_days, last_service_date=last_dt, last_service_km=last_km, next_due_date=next_dt, next_due_km=next_km)
        fleet_db.add(sch)
        fleet_db.flush()
        st = ReminderStatus.OVERDUE if (next_dt and next_dt < today) else (ReminderStatus.DUE if (next_dt and next_dt <= today + timedelta(days=14)) else ReminderStatus.UPCOMING)
        fleet_db.add(ServiceReminder(vehicle_id=veh.id, schedule_id=sch.id, title=f"{svc_name} — {veh.registration_number}", due_date=next_dt or (today + timedelta(days=30)), status=st, message=f"Target interval: {int_km} km or {int_days} days."))

    for veh, fdate, odo, liters, cost, station in [
        (vehicles[0], today - timedelta(days=45), 27100, 38.5, 4042.0, "IndianOil Bandra"),
        (vehicles[0], today - timedelta(days=25), 27760, 41.2, 4326.0, "HPCL Worli"),
        (vehicles[0], today - timedelta(days=6), 28410, 40.0, 4200.0, "BPCL Khar"),
        (vehicles[2], today - timedelta(days=35), 33100, 36.0, 3492.0, "Shell Golf Course Rd"),
        (vehicles[2], today - timedelta(days=14), 33880, 38.5, 3734.0, "Shell Cyberhub"),
        (vehicles[2], today - timedelta(days=2), 34590, 34.8, 3376.0, "IndianOil Sector 18"),
        (vehicles[4], today - timedelta(days=28), 51020, 52.0, 4680.0, "BPCL Peenya"),
        (vehicles[4], today - timedelta(days=9), 51780, 54.2, 4878.0, "Shell Hebbal"),
        (vehicles[6], today - timedelta(days=18), 38320, 35.4, 3717.0, "HPCL Vaishali"),
    ]:
        fleet_db.add(FuelLog(vehicle_id=veh.id, fill_date=fdate, odometer_km=odo, liters=liters, total_cost=cost, station=station, full_tank=True))
    fleet_db.commit()

    # 3. workshop.db — Catalog, Parts, Bays & Work Orders
    services = [
        ServiceCatalogItem(code="SRV-PM01", name="Periodic Maintenance Service", category="Maintenance", description="Engine oil, oil filter, air filter inspection & 40-point check", base_price=2400.0, estimated_hours=2.5),
        ServiceCatalogItem(code="SRV-BRK1", name="Front Brake Pad Replacement", category="Brakes", description="Remove old pads, inspect rotors, install new pads & bleed check", base_price=1400.0, estimated_hours=1.5),
        ServiceCatalogItem(code="SRV-ALN1", name="3D Wheel Alignment & Balancing", category="Tyres & Suspension", description="Computerized 4-wheel alignment and dynamic balancing", base_price=1200.0, estimated_hours=1.0),
        ServiceCatalogItem(code="SRV-AC01", name="AC Gas Refill & Sanitization", category="HVAC", description="Vacuum leak test, R134a recharge, cabin evaporator cleaning", base_price=2200.0, estimated_hours=1.5),
        ServiceCatalogItem(code="SRV-DIA1", name="OBD-II Full Electronic Diagnostics", category="Diagnostics", description="DTC scan, live sensor telemetry, battery load test", base_price=950.0, estimated_hours=0.75),
        ServiceCatalogItem(code="SRV-DET1", name="Exterior Polish & Interior Detailing", category="Detailing", description="Two-stage machine polish, leather conditioning, ozone clean", base_price=4500.0, estimated_hours=4.0),
        ServiceCatalogItem(code="SRV-EV01", name="EV Battery & Coolant Health Check", category="EV Systems", description="Cell balancing check, HV insulation test, thermal coolant inspection", base_price=1800.0, estimated_hours=1.5),
        ServiceCatalogItem(code="SRV-CLT1", name="Clutch & Flywheel Inspection", category="Transmission", description="Hydraulic release check, pedal travel adjustment & road test", base_price=3200.0, estimated_hours=3.0),
    ]
    parts = [
        Part(sku="PRT-OIL-5W30", name="Synthetic Engine Oil 5W-30 (4L)", category="Lubricants", brand="Shell Helix", supplier="Apex Auto Dist.", unit_cost=1950, unit_price=2650, quantity_in_stock=24, reorder_level=8, bin_location="A1-01"),
        Part(sku="PRT-FLT-OIL", name="OEM Oil Filter Cartridge", category="Filters", brand="Bosch", supplier="Bosch India", unit_cost=240, unit_price=420, quantity_in_stock=32, reorder_level=10, bin_location="A2-04"),
        Part(sku="PRT-FLT-AIR", name="Engine Air Intake Filter", category="Filters", brand="Mahle", supplier="Mahle OEM", unit_cost=380, unit_price=650, quantity_in_stock=4, reorder_level=8, bin_location="A2-07"),
        Part(sku="PRT-FLT-CAB", name="Activated Carbon Cabin Filter", category="Filters", brand="Purolator", supplier="Apex Auto Dist.", unit_cost=410, unit_price=720, quantity_in_stock=3, reorder_level=6, bin_location="A2-09"),
        Part(sku="PRT-BRK-FRT", name="Ceramic Front Brake Pads (Set)", category="Brakes", brand="Brembo", supplier="Brembo Motors", unit_cost=2100, unit_price=3450, quantity_in_stock=5, reorder_level=5, bin_location="B1-02"),
        Part(sku="PRT-WIP-24", name="Frameless Wiper Blade Pair", category="Body & Glass", brand="Bosch AeroTwin", supplier="Bosch India", unit_cost=620, unit_price=980, quantity_in_stock=18, reorder_level=6, bin_location="C1-05"),
        Part(sku="PRT-BAT-AGM", name="12V AGM Start-Stop Battery", category="Electrical", brand="Amaron", supplier="Amaron Direct", unit_cost=5800, unit_price=7650, quantity_in_stock=2, reorder_level=4, bin_location="D1-01"),
        Part(sku="PRT-CLT-RED", name="Long-Life Radiator Coolant (2L)", category="Fluids", brand="Castrol", supplier="Castrol Hub", unit_cost=460, unit_price=790, quantity_in_stock=16, reorder_level=6, bin_location="A1-06"),
        Part(sku="PRT-SPK-IRD", name="Iridium Spark Plug (Set of 4)", category="Ignition", brand="NGK", supplier="NGK Spark", unit_cost=1450, unit_price=2280, quantity_in_stock=9, reorder_level=4, bin_location="B3-03"),
        Part(sku="PRT-GAS-AC", name="R134a Refrigerant Canister", category="HVAC", brand="Honeywell", supplier="CoolFlow Supply", unit_cost=550, unit_price=950, quantity_in_stock=11, reorder_level=5, bin_location="D2-02"),
    ]
    bays = [
        ServiceBay(code="BAY-01", name="Quick Service Lift 1", bay_type="express", status=BayStatus.OCCUPIED),
        ServiceBay(code="BAY-02", name="Heavy Repair Lift 2", bay_type="general", status=BayStatus.OCCUPIED),
        ServiceBay(code="BAY-03", name="3D Alignment Bay", bay_type="alignment", status=BayStatus.AVAILABLE),
        ServiceBay(code="BAY-04", name="EV Diagnostics Bay", bay_type="ev", status=BayStatus.AVAILABLE),
        ServiceBay(code="BAY-05", name="Detailing & Wash Bay", bay_type="detailing", status=BayStatus.AVAILABLE),
        ServiceBay(code="BAY-06", name="Brake & Suspension Bay", bay_type="general", status=BayStatus.MAINTENANCE),
    ]
    workshop_db.add_all(services + parts + bays)
    workshop_db.flush()

    def make_order(num, cust, veh, mech, bay, status, priority, complaint, diagnosis, days_ago, item_specs, paid_ratio=None, method=PaymentMethod.UPI):
        created = now - timedelta(days=days_ago)
        started = created + timedelta(hours=2) if status != WorkOrderStatus.PENDING else None
        completed = created + timedelta(days=1) if status in {WorkOrderStatus.COMPLETED, WorkOrderStatus.DELIVERED} else None
        wo = WorkOrder(
            order_number=num, customer_id=cust.id, vehicle_id=veh.id,
            mechanic_id=mech.id if mech else None, bay_id=bay.id if bay else None,
            status=status, priority=priority, odometer_in_km=veh.odometer_km,
            complaint=complaint, diagnosis=diagnosis,
            promised_date=today + timedelta(days=max(1, 3 - days_ago)) if paid_ratio is None else (today - timedelta(days=max(0, days_ago - 1))),
            started_at=started, completed_at=completed, created_at=created, updated_at=completed or started or created,
        )
        workshop_db.add(wo)
        workshop_db.flush()
        for item_type, ref_obj, qty in item_specs:
            if item_type == WorkOrderItemType.SERVICE:
                workshop_db.add(WorkOrderItem(work_order_id=wo.id, item_type=item_type, service_id=ref_obj.id, description=ref_obj.name, quantity=qty, unit_price=ref_obj.base_price, line_total=round(ref_obj.base_price * qty, 2)))
            else:
                workshop_db.add(WorkOrderItem(work_order_id=wo.id, item_type=item_type, part_id=ref_obj.id, description=ref_obj.name, quantity=qty, unit_price=ref_obj.unit_price, line_total=round(ref_obj.unit_price * qty, 2)))
        workshop_db.flush()
        workshop_db.refresh(wo)
        wo.estimated_total = round(sum(i.line_total for i in wo.items), 2)

        # 4. billing.db — GST Invoice & Payments
        if paid_ratio is not None:
            totals = compute_invoice_totals(wo, discount_amount=0.0, gst_rate=18.0)
            inv = Invoice(
                invoice_number=num.replace("WO-", "INV-"), work_order_id=wo.id, customer_id=cust.id,
                subtotal_labor=totals["subtotal_labor"], subtotal_parts=totals["subtotal_parts"],
                discount_amount=0.0, taxable_amount=totals["taxable_amount"], gst_rate=18.0,
                cgst_amount=totals["cgst_amount"], sgst_amount=totals["sgst_amount"],
                total_amount=totals["total_amount"], issued_date=today - timedelta(days=max(0, days_ago - 1)),
                due_date=(today - timedelta(days=max(0, days_ago - 1))) + timedelta(days=15),
                status=InvoiceStatus.UNPAID, created_at=completed or created,
            )
            billing_db.add(inv)
            billing_db.flush()
            if paid_ratio > 0:
                billing_db.add(Payment(invoice_id=inv.id, amount=round(totals["total_amount"] * paid_ratio, 2), method=method, reference_number=f"TXN-{num[-4:]}-901", paid_at=completed or created))
                billing_db.flush()
                billing_db.refresh(inv)
                reconcile_invoice_status(inv)

    S, P = WorkOrderItemType.SERVICE, WorkOrderItemType.PART
    make_order("WO-2026-0001", c1, vehicles[0], mech1, None, WorkOrderStatus.DELIVERED, WorkOrderPriority.NORMAL, "Annual 20,000 km periodic service", "Oil & filters replaced, brakes at 70%", 135, [(S, services[0], 1), (P, parts[0], 1), (P, parts[1], 1), (P, parts[2], 1)], 1.0, PaymentMethod.CARD)
    make_order("WO-2026-0002", c2, vehicles[2], mech2, None, WorkOrderStatus.DELIVERED, WorkOrderPriority.NORMAL, "AC cooling weak in afternoon traffic", "Low refrigerant; leak check passed", 104, [(S, services[3], 1), (P, parts[9], 1), (P, parts[3], 1)], 1.0, PaymentMethod.UPI)
    make_order("WO-2026-0003", c4, vehicles[4], mech3, None, WorkOrderStatus.DELIVERED, WorkOrderPriority.HIGH, "Squeaking sound during hard braking", "Front brake pads worn to 2mm", 78, [(S, services[1], 1), (P, parts[4], 1), (S, services[2], 1)], 1.0, PaymentMethod.BANK_TRANSFER)
    make_order("WO-2026-0004", c3, vehicles[3], mech1, None, WorkOrderStatus.DELIVERED, WorkOrderPriority.NORMAL, "Steering vibration above 90 km/h", "Front wheels unbalanced, alignment off", 46, [(S, services[2], 1), (S, services[0], 1), (P, parts[0], 1), (P, parts[1], 1)], 1.0, PaymentMethod.UPI)
    make_order("WO-2026-0005", c5, vehicles[6], mech2, None, WorkOrderStatus.DELIVERED, WorkOrderPriority.NORMAL, "Full exterior paint refresh & cabin detailing", "Completed machine polish and ozone sanitization", 19, [(S, services[5], 1), (P, parts[5], 1)], 1.0, PaymentMethod.CARD)
    make_order("WO-2026-0006", c4, vehicles[5], mech2, None, WorkOrderStatus.COMPLETED, WorkOrderPriority.NORMAL, "Scheduled 15k EV battery health check", "SOH 98.4%, coolant topped up", 5, [(S, services[6], 1), (S, services[4], 1), (P, parts[7], 1)], 0.5, PaymentMethod.BANK_TRANSFER)
    make_order("WO-2026-0007", c2, vehicles[1], mech1, bays[0], WorkOrderStatus.IN_PROGRESS, WorkOrderPriority.HIGH, "Periodic 20k diesel service + check engine light", "OBD scan points to clogged air intake filter", 1, [(S, services[0], 1), (S, services[4], 1), (P, parts[0], 1), (P, parts[1], 1), (P, parts[2], 1)], None)
    make_order("WO-2026-0008", c1, vehicles[0], mech3, bays[1], WorkOrderStatus.QUALITY_CHECK, WorkOrderPriority.URGENT, "Front brake judder & low battery crank", "Pads replaced; AGM battery ordered and fitted", 1, [(S, services[1], 1), (P, parts[4], 1), (P, parts[6], 1)], None)
    make_order("WO-2026-0009", c4, vehicles[4], mech1, None, WorkOrderStatus.WAITING_PARTS, WorkOrderPriority.HIGH, "Clutch slip on highway climb", "Awaiting flywheel assembly confirmation", 2, [(S, services[7], 1)], None)
    make_order("WO-2026-0010", c1, vehicles[7], None, None, WorkOrderStatus.PENDING, WorkOrderPriority.LOW, "First free inspection & spark plug check", None, 0, [(S, services[4], 1), (P, parts[8], 1)], None)
    workshop_db.commit()
    billing_db.commit()

    # 5. telemetry.db — Isolated Audit Trail
    telemetry_db.add_all([
        AuditLog(actor_id=admin.id, actor_email=admin.email, action="cluster.init", entity_type="database", summary="Initialized 5 isolated domain databases (identity, fleet, workshop, billing, telemetry) in WAL mode."),
        AuditLog(actor_id=advisor.id, actor_email=advisor.email, action="work_order.create", entity_type="work_order", entity_id="WO-2026-0007", summary="Created job card WO-2026-0007 for HR-26-DQ-9045 (Tata Harrier Fearless)."),
        AuditLog(actor_id=mech3.id, actor_email=mech3.email, action="work_order.status", entity_type="work_order", entity_id="WO-2026-0008", summary="Moved WO-2026-0008 to quality_check after installing brake pads and AGM battery."),
    ])
    telemetry_db.commit()
