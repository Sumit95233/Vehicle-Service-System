import { lazy, Suspense, useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Gauge, ShieldCheck, ArrowRight, Database } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../lib/api";
import { humanizeStatus } from "../lib/format";
import { Button, Field, Input } from "../components/ui/FormControls";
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
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#060910]">
      {/* Left 3D Cinematic Showroom Stage */}
      <div className="hidden lg:flex lg:col-span-7 relative overflow-hidden flex-col justify-between p-10 border-r border-white/10">
        {/* Full-bleed WebGL 3D Moving Car Canvas */}
        <Suspense fallback={<div className="absolute inset-0 bg-[#060910]" />}>
          <CarShowcase3D className="absolute inset-0 w-full h-full" showControls defaultScan plateBadge="IND · HR-26-DQ-9045" />
        </Suspense>

        {/* Subtle Top/Bottom Readability Gradient Scrims */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-[#060910]/90 via-[#060910]/45 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#060910]/92 via-[#060910]/55 to-transparent" />

        {/* Header Overlay */}
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="relative z-10 flex items-center justify-between pt-12"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ff9457] to-[#c94f1c] text-white shadow-[0_0_28px_rgba(236,125,71,0.45)]">
              <Gauge className="h-5 w-5" />
            </div>
            <div>
              <p className="font-[var(--font-display)] text-xl font-bold tracking-tight text-white">AutoPulse</p>
              <p className="text-[10px] uppercase tracking-[0.22em] text-orange-300/80">3D Multi-DB Fleet &amp; Service OS</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-orange-500/35 bg-[#090d16]/70 backdrop-blur-md px-3.5 py-1.5 text-[11px] font-medium text-orange-200">
            <ShieldCheck className="h-3.5 w-3.5" /> 5 Isolated Databases · WAL
          </span>
        </motion.div>

        {/* Bottom Copy + 5-DB Shards Bar */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.12 }}
          className="relative z-10 space-y-4 pb-14 pointer-events-none"
        >
          <div className="max-w-lg">
            <h1 className="font-[var(--font-display)] text-4xl font-bold leading-[1.08] tracking-tight text-white drop-shadow-[0_4px_18px_rgba(0,0,0,0.8)]">
              Next-gen vehicle ops in real-time 3D.
            </h1>
            <p className="mt-2 text-sm text-slate-300 drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]">
              Drag the car to inspect, switch metallic paint, trigger laser diagnostics or Turbo Boost — backed by 5 dedicated domain databases.
            </p>
          </div>
          <div className="inline-flex flex-wrap gap-2">
            {["identity.db", "fleet.db", "workshop.db", "billing.db", "telemetry.db"].map((name) => (
              <span key={name} className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#090d16]/70 backdrop-blur-md px-2.5 py-1 font-mono text-[10px] text-slate-200">
                <Database className="h-3 w-3 text-orange-400" /> {name}
              </span>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Right Glass Auth Panel */}
      <div className="lg:col-span-5 relative flex items-center justify-center p-6 sm:p-10 blueprint-grid overflow-hidden">
        <div className="pointer-events-none absolute -right-24 top-10 h-72 w-72 rounded-full bg-orange-500/15 blur-3xl" />

        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.55 }}
          className="relative z-10 w-full max-w-md space-y-5"
        >
          <div className="lg:hidden space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#ff9457] to-[#c94f1c] text-white">
                <Gauge className="h-5 w-5" />
              </div>
              <span className="font-[var(--font-display)] text-xl font-bold text-white">AutoPulse 3D</span>
            </div>
            <Suspense fallback={<div className="h-52 rounded-2xl bg-[#0b101b]" />}>
              <CarShowcase3D compact className="h-56 rounded-2xl border border-white/10" showControls defaultScan />
            </Suspense>
          </div>

          <div>
            <h2 className="font-[var(--font-display)] text-2xl font-bold tracking-tight text-white">
              {mode === "login" ? "Sign in to workspace" : "Create customer account"}
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              {mode === "login" ? "Enter credentials or jump straight in with a demo role." : "Track your vehicle service history and GST invoices."}
            </p>
          </div>

          <TiltCard3D maxTilt={3} glowColor="rgba(236, 125, 71, 0.16)" className="rounded-2xl">
            <form onSubmit={handleSubmit} className="glass-panel rounded-2xl p-6 space-y-4 shadow-2xl">
              {mode === "register" && (
                <>
                  <Field label="Full Name"><Input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Priya Nair" required /></Field>
                  <Field label="Phone"><Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98201 55412" /></Field>
                </>
              )}
              <Field label="Email Address"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
              <Field label="Password"><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></Field>
              <Button type="submit" className="w-full shadow-[0_0_24px_rgba(236,125,71,0.3)] hover:shadow-[0_0_32px_rgba(236,125,71,0.48)] transition-shadow" disabled={submitting}>
                {submitting ? "Signing in..." : mode === "login" ? "Enter Command Center" : "Create Account"}
                <ArrowRight className="h-4 w-4" />
              </Button>
              <p className="text-center text-xs text-slate-400">
                {mode === "login" ? (
                  <>New vehicle owner? <button type="button" onClick={() => setMode("register")} className="text-orange-400 hover:underline cursor-pointer">Register here</button></>
                ) : (
                  <>Already registered? <button type="button" onClick={() => setMode("login")} className="text-orange-400 hover:underline cursor-pointer">Sign in</button></>
                )}
              </p>
            </form>
          </TiltCard3D>

          {mode === "login" && demoAccounts.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Quick Demo Roles (Password@123)</p>
              <div className="grid grid-cols-2 gap-2.5">
                {demoAccounts.map((acc) => (
                  <TiltCard3D key={acc.email} maxTilt={6} className="rounded-2xl">
                    <button type="button" disabled={submitting} onClick={() => quickLogin(acc)} className="surface-card w-full h-full p-3.5 text-left hover:border-orange-500/60 transition-colors cursor-pointer">
                      <p className="text-[10px] font-bold text-orange-400 uppercase tracking-wider">{humanizeStatus(acc.role)}</p>
                      <p className="text-sm font-semibold text-white mt-0.5">{acc.name}</p>
                      <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">{acc.hint}</p>
                    </button>
                  </TiltCard3D>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
