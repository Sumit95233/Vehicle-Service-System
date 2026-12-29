"""Initialize and seed all five AutoPulse domain databases."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.database import (
    BillingSessionLocal, FleetSessionLocal, IdentitySessionLocal,
    TelemetrySessionLocal, WorkshopSessionLocal, init_all_dbs,
)
from app.services.seed import seed_all_databases


def main() -> None:
    init_all_dbs()
    sessions = (
        IdentitySessionLocal(),
        FleetSessionLocal(),
        WorkshopSessionLocal(),
        BillingSessionLocal(),
        TelemetrySessionLocal(),
    )
    try:
        seed_all_databases(*sessions)
        print("All 5 domain databases initialized and seeded.")
    finally:
        for s in sessions:
            s.close()


if __name__ == "__main__":
    main()
