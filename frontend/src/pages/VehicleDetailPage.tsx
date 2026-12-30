import { lazy, Suspense, useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { ArrowLeft, Box, Camera, ClipboardList, Fuel, Gauge } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { cn, formatDate, formatINR, formatNumber, humanizeStatus } from "../lib/format";
import { Card, PageHeader, StatCard, StatusPill } from "../components/ui/Display";
import { LicensePlate } from "../components/ui/LicensePlate";
import { Button, Input } from "../components/ui/FormControls";
import { LoadingSpinner } from "../components/ui/Feedback";
import type { FuelLog, Vehicle, WorkOrder } from "../types";

const CarShowcase3D = lazy(() =>
  import("../components/three/CarShowcase3D").then((m) => ({ default: m.CarShowcase3D }))
);

const TOOLTIP_STYLE = {
  background: "var(--bg-surface)",
  border: "1px solid var(--border-strong)",
  borderRadius: 10,
  fontSize: 12,
  color: "var(--text-primary)",
  backdropFilter: "blur(16px)",
};

export function VehicleDetailPage() {
  const { id } = useParams();
  const { isStaff } = useAuth();
  const { notify } = useToast();
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [fuelLogs, setFuelLogs] = useState<FuelLog[]>([]);
  const [odoInput, setOdoInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [viewMode, setViewMode] = useState<"photo" | "3d">("photo");

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setNotFound(false);
    Promise.all([
      api.get<Vehicle>(`/vehicles/${id}`),
      api.get<WorkOrder[]>(`/work-orders?vehicle_id=${id}`),
      api.get<FuelLog[]>(`/fuel-logs?vehicle_id=${id}`),
    ])
      .then(([v, o, f]) => { setVehicle(v); setOdoInput(String(v.odometer_km)); setOrders(o); setFuelLogs(f); })
      .catch((err) => {
        setNotFound(true);
        notify(err instanceof Error ? err.message : "Vehicle not found", "error");
      })
      .finally(() => setLoading(false));
  }, [id, notify]);

  async function updateOdometer(e: FormEvent) {
    e.preventDefault();
    if (!vehicle) return;
    try {
      const updated = await api.patch<Vehicle>(`/vehicles/${vehicle.id}/odometer`, { odometer_km: Number(odoInput) });
      setVehicle(updated);
      notify("Odometer reading updated.");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Update failed", "error");
    }
  }

  if (loading) return <LoadingSpinner label="Loading vehicle profile & diagnostics..." />;

  if (notFound || !vehicle) {
    return (
      <div className="surface-card max-w-md mx-auto mt-12 p-8 text-center space-y-4">
        <Gauge className="h-8 w-8 mx-auto text-[var(--text-muted)]" />
        <div className="space-y-1">
          <h1 className="font-[var(--font-display)] text-lg font-semibold">Vehicle not found</h1>
          <p className="text-sm text-[var(--text-muted)]">This vehicle record may have been removed or you may not have access.</p>
        </div>
        <Link to="/vehicles"><Button><ArrowLeft className="h-4 w-4" /> Back to Fleet</Button></Link>
      </div>
    );
  }

  const paletteId = vehicle.fuel_type === "electric" ? "portimao" : vehicle.fuel_type === "diesel" ? "sapphire" : vehicle.fuel_type === "hybrid" ? "brooklyn" : "iom_green";
  const heroPhoto = vehicle.fuel_type === "electric" ? "/images/cars/porsche-gt2rs.jpg" : vehicle.fuel_type === "diesel" ? "/images/cars/mercedes-studio.jpg" : "/images/cars/bmw-m4.jpg";
  const efficiencyData = fuelLogs.filter((f) => f.km_per_liter !== null && f.km_per_liter !== undefined).slice().reverse().map((f) => ({ date: formatDate(f.fill_date), kmpl: f.km_per_liter }));

  return (
    <div className="space-y-6">
      <Link to="/vehicles" className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Fleet
      </Link>

      <PageHeader
        title={`${vehicle.year} ${vehicle.make} ${vehicle.model}`}
        subtitle={`VIN ${vehicle.vin} · Owner: ${vehicle.customer_name || "—"}`}
        actions={<div className="flex items-center gap-2.5"><LicensePlate plate={vehicle.registration_number} size="md" /><StatusPill status={vehicle.status} /></div>}
      />

      {/* Vehicle Visual Bay: instant real photo default, 1-click switch to interactive 3D turntable */}
      <div className="surface-card overflow-hidden relative h-80 sm:h-96 bg-[#080a0e]">
        {viewMode === "photo" ? (
          <>
            <img
              src={heroPhoto}
              alt={`${vehicle.year} ${vehicle.make} ${vehicle.model}`}
              className="absolute inset-0 h-full w-full object-cover object-center"
              style={{ filter: "brightness(0.78) saturate(0.80) contrast(1.06)" }}
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080a0e]/85 via-transparent to-[#080a0e]/40" />
            <div className="absolute bottom-3.5 left-3.5 z-10 flex items-center gap-2 rounded-full border border-white/15 bg-[#080a0e]/75 backdrop-blur-xl px-3.5 py-1.5 shadow-lg">
              <span className="font-[var(--font-display)] text-xs font-semibold text-white">
                {vehicle.year} {vehicle.make} {vehicle.model}
              </span>
              <span className="h-3 w-px bg-white/20" />
              <span className="font-mono text-[10px] text-slate-300">
                {vehicle.registration_number} · {vehicle.fuel_type.toUpperCase()}
              </span>
            </div>
          </>
        ) : (
          <Suspense fallback={<div className="absolute inset-0 bg-[#080a0e]" />}>
            <CarShowcase3D
              className="absolute inset-0 w-full h-full"
              defaultPaletteId={paletteId}
              defaultScan={false}
              showControls
              plateBadge={`${vehicle.registration_number} · ${vehicle.fuel_type.toUpperCase()}`}
            />
          </Suspense>
        )}

        <div className="absolute top-3.5 right-3.5 z-20 inline-flex items-center rounded-full border border-white/15 bg-[#080a0e]/75 backdrop-blur-xl p-1 shadow-lg">
          <button
            type="button"
            onClick={() => setViewMode("photo")}
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
              viewMode === "photo" ? "bg-white text-slate-950" : "text-slate-300 hover:text-white"
            )}
          >
            <Camera className="h-3 w-3" /> Photo
          </button>
          <button
            type="button"
            onClick={() => setViewMode("3d")}
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
              viewMode === "3d" ? "bg-white text-slate-950" : "text-slate-300 hover:text-white"
            )}
          >
            <Box className="h-3 w-3" /> 3D
          </button>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Current Odometer" value={`${formatNumber(vehicle.odometer_km)} km`} icon={<Gauge className="h-5 w-5" />} tone="copper" />
        <StatCard label="Service Visits" value={orders.length} icon={<ClipboardList className="h-5 w-5" />} />
        <StatCard label="Fuel Type" value={humanizeStatus(vehicle.fuel_type)} subtext={humanizeStatus(vehicle.transmission)} icon={<Fuel className="h-5 w-5" />} tone="success" />
        <StatCard label="Insurance Expiry" value={formatDate(vehicle.insurance_expiry)} subtext={`PUC: ${formatDate(vehicle.puc_expiry)}`} icon={<Gauge className="h-5 w-5" />} />
      </div>

      {isStaff && (
        <Card>
          <form onSubmit={updateOdometer} className="flex flex-wrap items-end gap-3">
            <div className="w-56">
              <span className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">Log New Odometer Reading (km)</span>
              <Input type="number" value={odoInput} onChange={(e) => setOdoInput(e.target.value)} min={vehicle.odometer_km} required />
            </div>
            <Button type="submit" size="md">Update Odometer</Button>
          </form>
        </Card>
      )}

      <div className="grid lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-6">
          <h2 className="font-[var(--font-display)] text-base font-semibold mb-4">Service History</h2>
          {orders.length === 0 ? <p className="text-sm text-[var(--text-muted)]">No job cards recorded yet.</p> : (
            <div className="space-y-3">
              {orders.map((o) => (
                <div key={o.id} className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[var(--accent)]">{o.order_number}</span>
                    <StatusPill status={o.status} />
                  </div>
                  <p className="text-sm mt-1">{o.complaint}</p>
                  <div className="mt-2 flex items-center justify-between text-xs text-[var(--text-muted)]">
                    <span>{formatDate(o.created_at)} · {formatNumber(o.odometer_in_km)} km</span>
                    <span className="font-medium tabular-nums text-[var(--text-primary)]">{formatINR(o.estimated_total)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-6">
          <h2 className="font-[var(--font-display)] text-base font-semibold mb-4">Fuel Efficiency Trend (km/L)</h2>
          {efficiencyData.length === 0 ? <p className="text-sm text-[var(--text-muted)]">Log at least two full-tank fill-ups to plot km/L efficiency.</p> : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={efficiencyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                  <XAxis dataKey="date" tick={{ fontSize: 12, fill: "var(--text-muted)" }} />
                  <YAxis tick={{ fontSize: 12, fill: "var(--text-muted)" }} unit=" km/L" />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Line type="monotone" dataKey="kmpl" name="Mileage" stroke="#10b981" strokeWidth={2.5} dot={{ r: 4 }} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}