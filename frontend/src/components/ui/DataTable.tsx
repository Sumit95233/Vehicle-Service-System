import { useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "../../lib/format";

export interface Column<T> {
  key: string;
  header: string;
  className?: string;
  sortValue?: (row: T) => string | number | null | undefined;
  render: (row: T) => ReactNode;
}

export function DataTable<T extends { id: number | string }>({
  columns,
  rows,
  loading,
  emptyTitle = "No records found",
  emptyDescription = "Try adjusting your filters or create a new entry.",
  onRowClick,
}: {
  columns: Column<T>[];
  rows: T[];
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  onRowClick?: (row: T) => void;
}) {
  const [sort, setSort] = useState<{ key: string; dir: "asc" | "desc" } | null>(null);

  const sortedRows = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.sortValue) return rows;
    const getter = col.sortValue;
    return [...rows].sort((a, b) => {
      const va = getter(a);
      const vb = getter(b);
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      const cmp = typeof va === "number" && typeof vb === "number"
        ? va - vb
        : String(va).localeCompare(String(vb), undefined, { numeric: true, sensitivity: "base" });
      return sort.dir === "asc" ? cmp : -cmp;
    });
  }, [columns, rows, sort]);

  function toggleSort(key: string) {
    setSort((prev) => {
      if (!prev || prev.key !== key) return { key, dir: "asc" };
      if (prev.dir === "asc") return { key, dir: "desc" };
      return null;
    });
  }

  if (loading) {
    return (
      <div className="surface-card overflow-hidden p-4 space-y-3" aria-busy="true">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-10 rounded-lg bg-[var(--bg-subtle)] animate-pulse" />
        ))}
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="surface-card py-14 px-6 text-center">
        <p className="font-medium text-[var(--text-primary)]">{emptyTitle}</p>
        <p className="mt-1 text-sm text-[var(--text-muted)]">{emptyDescription}</p>
      </div>
    );
  }

  return (
    <div className="surface-card overflow-hidden">
      <div className="overflow-x-auto scrollbar-thin">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--border-color)] bg-[var(--bg-elevated)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              {columns.map((col) => {
                const isSorted = sort?.key === col.key;
                const ariaSort = col.sortValue
                  ? isSorted
                    ? sort.dir === "asc" ? "ascending" : "descending"
                    : "none"
                  : undefined;
                return (
                  <th
                    key={col.key}
                    aria-sort={ariaSort}
                    className={cn("px-4 py-3 font-semibold whitespace-nowrap", col.className)}
                  >
                    {col.sortValue ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(col.key)}
                        className={cn(
                          "inline-flex items-center gap-1 uppercase tracking-wider hover:text-[var(--text-primary)] transition-colors cursor-pointer",
                          isSorted && "text-[var(--text-primary)]"
                        )}
                      >
                        <span>{col.header}</span>
                        {isSorted ? (
                          sort.dir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                        ) : (
                          <ArrowUpDown className="h-3 w-3 opacity-45" />
                        )}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-color)]">
            {sortedRows.map((row) => (
              <tr
                key={row.id}
                tabIndex={onRowClick ? 0 : undefined}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                onKeyDown={
                  onRowClick
                    ? (e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onRowClick(row);
                        }
                      }
                    : undefined
                }
                className={cn(
                  "transition-colors",
                  onRowClick && "cursor-pointer hover:bg-[var(--bg-elevated)] focus-visible:outline-none focus-visible:bg-[var(--accent-soft)]"
                )}
              >
                {columns.map((col) => (
                  <td key={col.key} className={cn("px-4 py-3 text-[var(--text-primary)] align-middle", col.className)}>
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}