import { lazy, Suspense, useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Gauge, ShieldCheck, ArrowRight, Database } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../lib/api";
import { humanizeStatus } from "../lib/format";
import { Field, Input } from "../components/ui/FormControls";
import { FluidBackdrop } from "../components/ui/FluidBackdrop";
import { TiltCard3D } from "../components/ui/TiltCard3D";
import type { DemoAccount } from "../types";

const CarShowcase3D = lazy(() =>
  import("../components/three/CarShowcase3D").then((m) => ({ default: m.CarShowcase3D }))
);

export function LoginPage() {
  const { login, register } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("admin@autopulse.in");
  const [password, setPassword] = useState("Password@123");
  const [submitting, setSubmitting] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>([]);

  useEffect(() => {
    api.get<DemoAccount[]>("/auth/demo-accounts").then(setDemoAccounts).catch(() => setDemoAccounts([]));
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === "login") {
        await login(email, password);
        notify("Welcome back to AutoPulse!");
      } else {
        await register({ full_name: fullName, email, phone: phone || undefined, password });
        notify("Account created successfully!");
      }
      navigate("/");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Authentication failed", "error");
    } finally {
      setSubmitting(false);
    }
  }

  async function quickLogin(acc: DemoAccount) {
    setEmail(acc.email);
    setPassword(acc.password);
    setSubmitting(true);
    try {
      await login(acc.email, acc.password);
      notify(`Signed in as ${acc.name} (${humanizeStatus(acc.role)})`);
      navigate("/");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Login failed", "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen relative grid lg:grid-cols-12 overflow-hidden">
      <FluidBackdrop />

      {/* Left Unobstructed BMW M4 Competition 3D Stage */}
      <div className="hidden lg:flex lg:col-span-7 flex-col justify-between p-8 xl:p-10 relative z-10">
        {/* Top Brand Row */}
        <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 via-cyan-500 to-blue-600 text-white shadow-[0_0_28px_rgba(34,211,238,0.45)]">
              <Gauge className="h-5 w-5" />
            </div>
            <div>
              <p className="font-[var(--font-display)] text-xl font-bold tracking-tight text-white">AutoPulse</p>
              <p className="text-[10px] uppercase tracking-[0.22em] text-cyan-300/80">Fluid Multi-DB Service OS</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] backdrop-blur-xl px-3.5 py-1.5 text-[11px] font-medium text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" /> 5 Isolated Databases · WAL
          </span>
        </motion.div>

        {/* Center Unobstructed Real 3D BMW M4 Liquid Stage */}
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6 }}
          className="relative my-5 flex-1 min-h-[400px] rounded-[28px] overflow-hidden border border-white/15 shadow-[0_32px_90px_-28px_rgba(0,0,0,0.95)]"
        >
          <Suspense fallback={<div className="absolute inset-0 bg-[#04070d]" />}>
            <CarShowcase3D
              className="absolute inset-0 w-full h-full"
              defaultPaletteId="iom_green"
              defaultSurge={false}
              defaultScan={false}
              showControls
              plateBadge="IND · MH-02-M4-0001"
            />
          </Suspense>
        </motion.div>

        {/* Bottom Clean Spec & DB Shards Footer */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-[var(--font-display)] text-2xl xl:text-3xl font-bold tracking-tight text-white">
              BMW M4 Competition. Real-time fluid 3D.
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Drag to orbit · Scroll to zoom · Switch Individual paints · Trigger Fluid Surge &amp; Laser Scan.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {["identity", "fleet", "workshop", "billing", "telemetry"].map((name) => (
              <span key={name} className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/[0.04] backdrop-blur-md px-2.5 py-1 font-mono text-[10px] text-slate-300">
                <Database className="h-2.5 w-2.5 text-cyan-400" /> {name}.db
              </span>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Right Liquid-Glass Auth Panel */}
      <div className="lg:col-span-5 relative z-10 flex items-center justify-center p-6 sm:p-10">
        <motion.div initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.55 }} className="w-full max-w-md space-y-5">
          <div className="lg:hidden space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-white"><Gauge className="h-5 w-5" /></div>
              <span className="font-[var(--font-display)] text-xl font-bold text-white">AutoPulse</span>
            </div>
            <Suspense fallback={<div className="h-56 rounded-2xl bg-[#04070d]" />}>
              <CarShowcase3D compact className="h-60 rounded-2xl border border-white/15" showControls />
            </Suspense>
          </div>

          <div>
            <h2 className="font-[var(--font-display)] text-3xl font-bold tracking-tight text-white">
              {mode === "login" ? "Sign in" : "Create account"}
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              {mode === "login" ? "Access the live service command center or pick a demo role." : "Track your vehicles, work orders & GST invoices."}
            </p>
          </div>

          <TiltCard3D maxTilt={2.5} glowColor="rgba(34, 211, 238, 0.16)" className="rounded-3xl">
            <form onSubmit={handleSubmit} className="glass-panel rounded-3xl p-6 space-y-4">
              {mode === "register" && (
                <>
                  <Field label="Full Name"><Input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Priya Nair" required /></Field>
                  <Field label="Phone"><Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98201 55412" /></Field>
                </>
              )}
              <Field label="Email Address"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
              <Field label="Password"><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></Field>
              <button
                type="submit"
                disabled={submitting}
                className="btn-liquid w-full rounded-xl py-2.5 px-4 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {submitting ? "Entering..." : mode === "login" ? "Enter Command Center" : "Create Account"}
                <ArrowRight className="h-4 w-4" />
              </button>
              <p className="text-center text-xs text-slate-400">
                {mode === "login" ? (
                  <>New owner? <button type="button" onClick={() => setMode("register")} className="text-cyan-400 hover:underline cursor-pointer">Register here</button></>
                ) : (
                  <>Already have an account? <button type="button" onClick={() => setMode("login")} className="text-cyan-400 hover:underline cursor-pointer">Sign in</button></>
                )}
              </p>
            </form>
          </TiltCard3D>

          {mode === "login" && demoAccounts.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">Quick Demo Roles · Password@123</p>
              <div className="grid grid-cols-2 gap-2.5">
                {demoAccounts.map((acc) => (
                  <TiltCard3D key={acc.email} maxTilt={5} glowColor="rgba(16, 185, 129, 0.18)" className="rounded-2xl">
                    <button type="button" disabled={submitting} onClick={() => quickLogin(acc)} className="surface-card w-full h-full p-3.5 text-left hover:border-cyan-400/50 transition-colors cursor-pointer">
                      <p className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider">{humanizeStatus(acc.role)}</p>
                      <p className="text-sm font-semibold text-white mt-0.5">{acc.name}</p>
                      <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">{acc.hint}</p>
                    </button>
                  </TiltCard3D>
                ))}
              </div>
            </div>
          )}

          <p className="text-[10px] text-slate-500 text-center">
            3D Model: "BMW M4 Competition M Package" by SRT Performance (CC BY 4.0)
          </p>
        </motion.div>
      </div>
    </div>
  );
}
