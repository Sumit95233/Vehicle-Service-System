import csv
import io
from collections.abc import Iterable, Sequence
from typing import Any


def build_csv(headers: Sequence[str], rows: Iterable[Sequence[Any]]) -> str:
    """Serialize tabular rows to RFC 4180 CSV text."""
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(headers)
    for row in rows:
        writer.writerow(["" if value is None else value for value in row])
    return buffer.getvalue()
