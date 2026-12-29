export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export function formatINRPrecise(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount || 0);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-IN").format(value || 0);
}

export function formatDate(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

const ACRONYMS = new Set(["ev", "cng", "gst", "ac", "db", "rbac", "pdf", "suv", "obd", "abs", "wal", "upi", "emi"]);

export function humanizeStatus(status: string): string {
  return status
    .replace(/_/g, " ")
    .split(" ")
    .map((word) => (ACRONYMS.has(word.toLowerCase()) ? word.toUpperCase() : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(" ");
}

export function statusBadgeVariant(status: string): "success" | "warning" | "danger" | "info" | "neutral" | "copper" {
  switch (status) {
    case "paid":
    case "completed":
    case "delivered":
    case "available":
    case "active":
      return "success";
    case "in_progress":
    case "occupied":
    case "in_service":
    case "partial":
      return "copper";
    case "quality_check":
    case "upcoming":
      return "info";
    case "waiting_parts":
    case "due":
    case "maintenance_due":
    case "maintenance":
    case "high":
      return "warning";
    case "overdue":
    case "unpaid":
    case "urgent":
    case "cancelled":
    case "void":
      return "danger";
    default:
      return "neutral";
  }
}

export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}
