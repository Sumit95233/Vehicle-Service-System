from sqlalchemy.orm import Session

from app.core.exceptions import BusinessRuleError
from app.models.part import Part


def adjust_part_stock(db: Session, part: Part, delta: int) -> Part:
    """Apply a stock delta, preventing negative on-hand inventory."""
    new_qty = part.quantity_in_stock + delta
    if new_qty < 0:
        raise BusinessRuleError(
            f"Insufficient stock for '{part.name}' ({part.sku}). "
            f"Available: {part.quantity_in_stock}, requested: {abs(delta)}."
        )
    part.quantity_in_stock = new_qty
    db.add(part)
    return part


def consume_part(db: Session, part: Part, quantity: float) -> Part:
    """Deduct an integer spare part quantity for a work order line item."""
    if quantity <= 0:
        raise BusinessRuleError("Part quantity must be greater than zero.")
    if int(quantity) != quantity:
        raise BusinessRuleError("Spare part quantity must be a whole number.")
    return adjust_part_stock(db, part, -int(quantity))


def restock_part(db: Session, part: Part, quantity: float) -> Part:
    """Return previously reserved part quantity back to inventory."""
    return adjust_part_stock(db, part, int(quantity))
