"""Initialize database tables and populate idempotent demo data."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.database import SessionLocal, init_db
from app.services.seed import seed_database


def main() -> None:
    init_db()
    db = SessionLocal()
    try:
        seed_database(db)
        print("Database initialized and demo data ensured.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
