import { Link } from "react-router-dom";
import { ArrowLeft, Car, ClipboardList, Compass } from "lucide-react";
import { Button } from "../components/ui/FormControls";

export function NotFoundPage() {
  return (
    <div className="min-h-[68vh] flex items-center justify-center p-6">
      <div className="surface-card max-w-lg w-full p-8 text-center space-y-5">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
          <Compass className="h-6 w-6" />
        </div>
        <div className="space-y-2">
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">
            404 · Route Not Found
          </p>
          <h1 className="font-[var(--font-display)] text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            This bay doesn&apos;t exist
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            The page you requested may have moved or the URL might be misspelled.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <Link to="/">
            <Button>
              <ArrowLeft className="h-4 w-4" /> Dashboard
            </Button>
          </Link>
          <Link to="/work-orders">
            <Button variant="secondary">
              <ClipboardList className="h-4 w-4" /> Work Orders
            </Button>
          </Link>
          <Link to="/vehicles">
            <Button variant="secondary">
              <Car className="h-4 w-4" /> Vehicles
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}