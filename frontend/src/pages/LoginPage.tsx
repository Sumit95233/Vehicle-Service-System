import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Gauge,
  RotateCcw,
  RotateCw,
  ScanLine,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../lib/api";
import { cn, humanizeStatus } from "../lib/format";
import { BMW_PAINTS, type CarShowcaseHandle } from "../components/three/CarShowcase3D";
import type { DemoAccount } from "../types";

const CarShowcase3D = lazy(() =>
  import("../components/three/CarShowcase3D").then((m) => ({ default: m.CarShowcase3D }))
);

export function LoginPage() {
  const { login, register } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const showcaseRef = useRef<CarShowcaseHandle>(null);

  const [mode, setMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("admin@autopulse.in");
  const [password, setPassword] = useState("Password@123");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>([]);
  const [selectedPaint, setSelectedPaint] = useState("iom_green");
  const [orbitOn, setOrbitOn] = useState(true);
  const [scanOn, setScanOn] = useState(false);

  useEffect(() => {
    api.get<DemoAccount[]>("/auth/demo-accounts").then(setDemoAccounts).catch(() => setDemoAccounts([]));
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === "login") {
        await login(email, password);
        notify("Signed in.");
      } else {
        await register({ full_name: fullName, email, phone: phone || undefined, password });
        notify("Account created.");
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
      notify(`Signed in as ${acc.name}.`);
      navigate("/");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Sign in failed", "error");
    } finally {
      setSubmitting(false);
    }
  }

  const activePaintObj = BMW_PAINTS.find((p) => p.id === selectedPaint) || BMW_PAINTS[0];

  return (
    <div className="relative min-h-screen w-full overflow-x-clip bg-[#06090f] text-white flex flex-col justify-between">
      {/* FULL-BLEED 3D BMW M4 STUDIO BACKGROUND */}
      <Suspense fallback={<div className="fixed inset-0 bg-[#06090f]" />}>
        <CarShowcase3D
          ref={showcaseRef}
          className="fixed inset-0 w-full h-full z-0"
          showroomMode
          showHud={false}
          showControls={false}
          defaultPaletteId="iom_green"
        />
      </Suspense>

      {/* Subtle directional scrims so typography and form stay crisp while the car breathes */}
      <div className="pointer-events-none fixed inset-0 z-[1] bg-gradient-to-r from-[#05080d]/35 via-transparent to-[#05080d]/72" />
      <div className="pointer-events-none fixed inset-x-0 top-0 h-24 z-[1] bg-gradient-to-b from-[#05080d]/72 to-transparent" />
      <div className="pointer-events-none fixed inset-x-0 bottom-0 h-28 z-[1] bg-gradient-to-t from-[#05080d]/85 to-transparent" />

      {/* Minimal brand header — no fake navigation links on a login page */}
      <header className="relative z-20 flex items-center justify-between px-6 sm:px-9 pt-5 sm:pt-6 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-slate-950 shadow-sm">
            <Gauge className="h-4.5 w-4.5" strokeWidth={2.2} />
          </div>
          <div className="leading-none">
            <p className="font-[var(--font-display)] text-[15px] font-semibold tracking-tight text-white">AutoPulse</p>
            <p className="mt-0.5 text-[10px] tracking-wide text-slate-400">Vehicle Service System</p>
          </div>
        </div>
      </header>

      {/* Main split: unobstructed BMW M4 left | clean minimal Sign in card right */}
      <main className="relative z-10 flex-1 grid lg:grid-cols-12 items-stretch gap-6 px-6 sm:px-9 py-4 pointer-events-none">
        {/* Left showcase space + restrained bottom control pill */}
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col justify-between min-h-[210px] sm:min-h-[280px] lg:min-h-0">
          <div className="pt-2 lg:pt-6 max-w-md">
            <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl font-semibold tracking-tight text-white/95 drop-shadow-[0_2px_18px_rgba(0,0,0,0.85)]">
              Fleet &amp; workshop portal.
            </h1>
            <p className="mt-1.5 text-xs sm:text-[13px] text-slate-300/80 drop-shadow-[0_1px_8px_rgba(0,0,0,0.9)]">
              Jobs, bays, inventory, and GST billing — unified in one workspace.
            </p>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="pointer-events-auto self-start mt-4 lg:mt-0 flex flex-wrap items-center gap-1 rounded-2xl sm:rounded-full border border-white/10 bg-[#090d14]/70 backdrop-blur-xl px-2.5 py-1.5 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.85)]"
          >
            <div className="flex items-center gap-1.5 pr-1.5" aria-label="Vehicle paint">
              {BMW_PAINTS.map((pt) => (
                <button
                  key={pt.id}
                  type="button"
                  title={pt.label}
                  onClick={() => {
                    setSelectedPaint(pt.id);
                    showcaseRef.current?.setPaintById(pt.id);
                  }}
                  className={cn(
                    "h-3.5 w-3.5 rounded-full border transition-transform cursor-pointer",
                    selectedPaint === pt.id ? "border-white scale-120 ring-2 ring-white/25" : "border-white/30 hover:scale-110"
                  )}
                  style={{ background: pt.swatch }}
                />
              ))}
              <span className="hidden xl:inline pl-1 text-[11px] text-slate-300 whitespace-nowrap">
                {activePaintObj.label}
              </span>
            </div>

            <span className="hidden sm:inline-block h-3.5 w-px bg-white/14 mx-0.5" />

            <button
              type="button"
              title="Reset view"
              onClick={() => showcaseRef.current?.resetView()}
              className="rounded-full p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
              aria-label="Reset view"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Zoom out"
              onClick={() => showcaseRef.current?.zoomOut()}
              className="rounded-full p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
              aria-label="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Zoom in"
              onClick={() => showcaseRef.current?.zoomIn()}
              className="rounded-full p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
              aria-label="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Toggle rotation"
              onClick={() => setOrbitOn(showcaseRef.current?.toggleOrbit() ?? !orbitOn)}
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                orbitOn ? "bg-white/14 text-white" : "text-slate-300 hover:bg-white/10"
              )}
            >
              <RotateCw className={cn("h-3 w-3", orbitOn && "animate-spin")} style={{ animationDuration: "12s" }} />
              <span>Rotate</span>
            </button>
            <button
              type="button"
              title="Toggle diagnostic scan"
              onClick={() => setScanOn(showcaseRef.current?.toggleScan() ?? !scanOn)}
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                scanOn ? "bg-sky-500/25 text-sky-200" : "text-slate-300 hover:bg-white/10"
              )}
            >
              <ScanLine className="h-3 w-3" />
              <span>Scan</span>
            </button>
          </motion.div>
        </div>

        {/* Right Sign in card */}
        <div className="lg:col-span-5 xl:col-span-4 flex items-center justify-center lg:justify-end pointer-events-none">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-auto w-full max-w-[380px] rounded-2xl border border-white/10 bg-[#0b1017]/82 backdrop-blur-2xl p-6 sm:p-7 shadow-[0_24px_64px_-20px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.08)]"
          >
            <div>
              <h2 className="font-[var(--font-display)] text-2xl font-semibold tracking-tight text-white">
                {mode === "login" ? "Sign in" : "Create account"}
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                {mode === "login" ? "Enter your credentials to continue." : "Register a vehicle owner account."}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
              {mode === "register" && (
                <>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-300">Full name</span>
                    <input
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Rahul Verma"
                      required
                      className="w-full rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-white/35 focus:outline-none focus:ring-2 focus:ring-white/10 transition-colors"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-300">Phone (optional)</span>
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98100 00000"
                      className="w-full rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-white/35 focus:outline-none focus:ring-2 focus:ring-white/10 transition-colors"
                    />
                  </label>
                </>
              )}

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Email</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  required
                  className="w-full rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-white/35 focus:outline-none focus:ring-2 focus:ring-white/10 transition-colors"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Password</span>
                <div className="relative flex items-center">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="w-full rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2.5 pr-10 text-sm text-white placeholder:text-slate-500 focus:border-white/35 focus:outline-none focus:ring-2 focus:ring-white/10 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 text-slate-400 hover:text-white cursor-pointer transition-colors"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full mt-1 rounded-xl bg-white py-2.5 px-4 text-sm font-semibold text-slate-950 hover:bg-slate-200 active:scale-[0.99] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-all"
              >
                {submitting ? "Signing in..." : mode === "login" ? "Sign in" : "Create account"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {mode === "login" && demoAccounts.length > 0 && (
              <div className="mt-5 space-y-2.5">
                <div className="flex items-center gap-3 text-[11px] text-slate-500">
                  <span className="h-px flex-1 bg-white/10" />
                  Demo accounts
                  <span className="h-px flex-1 bg-white/10" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {demoAccounts.map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      disabled={submitting}
                      onClick={() => quickLogin(acc)}
                      className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-2 text-left text-[11px] hover:border-white/25 hover:bg-white/[0.08] transition-colors cursor-pointer truncate"
                    >
                      <span className="font-semibold text-white">{humanizeStatus(acc.role)}</span>
                      <span className="block text-[10px] text-slate-400 truncate">{acc.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <p className="mt-5 text-center text-xs text-slate-400">
              {mode === "login" ? (
                <>New customer? <button type="button" onClick={() => setMode("register")} className="text-white font-medium hover:underline cursor-pointer">Create account</button></>
              ) : (
                <>Already have an account? <button type="button" onClick={() => setMode("login")} className="text-white font-medium hover:underline cursor-pointer">Sign in</button></>
              )}
            </p>
          </motion.div>
        </div>
      </main>

      {/* Clean minimal footer — honest attribution only */}
      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-6 sm:px-9 py-3.5 text-[11px] text-slate-500 border-t border-white/[0.06]">
        <span>AutoPulse · Vehicle Service System</span>
        <span>3D model: BMW G82 M4 ADRO by heynic / vecarz (CC BY 4.0) · HDRI: Poly Haven (CC0)</span>
      </footer>
    </div>
  );
}
