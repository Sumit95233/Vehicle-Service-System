import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Car,
  Database,
  Droplets,
  Eye,
  EyeOff,
  Home,
  Lock,
  Mail,
  RotateCcw,
  RotateCw,
  ScanLine,
  ShieldCheck,
  User,
  Waves,
  Zap,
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

const NAV_LINKS = ["Home", "Features", "About", "Dashboard", "Contact"] as const;

const FEATURE_CARDS = [
  { icon: Car, title: "3D Visualization", subtitle: "Real-time G82 studio" },
  { icon: Database, title: "Multi-DB Access", subtitle: "5 isolated WAL engines" },
  { icon: Zap, title: "Real-Time Fluid", subtitle: "Live bay & telemetry sync" },
  { icon: ShieldCheck, title: "Secure & Reliable", subtitle: "RBAC + bcrypt JWT auth" },
];

export function LoginPage() {
  const { login, register } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const showcaseRef = useRef<CarShowcaseHandle>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<"login" | "register">("login");
  const [activeNav, setActiveNav] = useState<(typeof NAV_LINKS)[number]>("Home");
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
  const [ripplesOn, setRipplesOn] = useState(false);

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

  function handleNavClick(tab: (typeof NAV_LINKS)[number]) {
    setActiveNav(tab);
    if (tab === "Dashboard") {
      emailInputRef.current?.focus();
      notify("Sign in or click a demo role to enter the Dashboard.", "info");
    } else if (tab === "Features") {
      notify("5 isolated DBs, live Kanban bays, GST billing & real-time BMW M4 3D.", "info");
    } else if (tab === "About") {
      notify("AutoPulse v2.0 — FastAPI, SQLAlchemy WAL, React 19 & Three.js.", "info");
    } else if (tab === "Contact") {
      notify("Workshop Desk: service@autopulse.in · +91 98100 45678", "info");
    }
  }

  const activePaintObj = BMW_PAINTS.find((p) => p.id === selectedPaint) || BMW_PAINTS[0];

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#06090f] text-white flex flex-col justify-between">
      {/* FULL-BLEED 3D BMW M4 GALLERY STUDIO */}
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

      {/* Subtle directional readability scrims — center BMW M4 stays crystal clear */}
      <div className="pointer-events-none fixed inset-0 z-[1] bg-gradient-to-r from-[#05080e]/52 via-transparent to-[#05080e]/68" />
      <div className="pointer-events-none fixed inset-x-0 top-0 h-24 z-[1] bg-gradient-to-b from-[#05080e]/78 to-transparent" />
      <div className="pointer-events-none fixed inset-x-0 bottom-0 h-32 z-[1] bg-gradient-to-t from-[#05080e]/88 via-[#05080e]/38 to-transparent" />

      {/* 1. TOP MINIMAL NAVIGATION BAR */}
      <header className="relative z-20 flex items-center justify-between gap-4 px-5 sm:px-8 pt-3.5 sm:pt-4 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-500 shadow-[0_6px_20px_-6px_rgba(20,184,166,0.65)]">
            <Droplets className="h-4.5 w-4.5 text-white" />
          </div>
          <div className="leading-tight">
            <p className="font-[var(--font-display)] text-base font-bold tracking-tight text-white">AutoPulse</p>
            <p className="text-[9px] font-medium uppercase tracking-[0.2em] text-slate-300/80">Multi-DB Service OS</p>
          </div>
        </div>

        <nav className="pointer-events-auto hidden md:flex items-center gap-0.5 rounded-full cyber-nav-pill px-1.5 py-1">
          {NAV_LINKS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => handleNavClick(tab)}
              className={cn(
                "relative inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                activeNav === tab ? "text-white" : "text-slate-300/80 hover:text-white"
              )}
            >
              {tab === "Home" && <Home className="h-3.5 w-3.5" />}
              {tab}
              {activeNav === tab && (
                <motion.span
                  layoutId="studio-nav-pill"
                  className="absolute inset-0 -z-10 rounded-full bg-white/10 border border-white/14"
                />
              )}
            </button>
          ))}
        </nav>

        <button
          type="button"
          onClick={() => { setMode("register"); emailInputRef.current?.focus(); }}
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full cyber-nav-pill px-4 py-1.5 text-xs font-medium text-white hover:border-white/30 transition-colors cursor-pointer"
        >
          Get Started
          <ArrowRight className="h-3.5 w-3.5 text-emerald-300" />
        </button>
      </header>

      {/* 2. MAIN STAGE: OPEN LEFT BMW M4 SHOWCASE + HORIZONTAL DOCK | RIGHT GLASS SIGN-IN */}
      <main className="relative z-10 flex-1 grid lg:grid-cols-12 items-stretch gap-4 px-5 sm:px-8 py-2 sm:py-3 pointer-events-none">
        {/* Left Showcase Overlay — top headline + bottom compact horizontal studio dock */}
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col justify-between gap-4 min-h-[340px] sm:min-h-[380px] lg:min-h-0 py-1 sm:py-2">
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="max-w-lg"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.05] backdrop-blur-md px-3 py-1 mb-2">
              <span className="flex gap-[2px]">
                <span className="h-2.5 w-0.5 -skew-x-12 bg-[#00a2e8]" />
                <span className="h-2.5 w-0.5 -skew-x-12 bg-[#1d3f8f]" />
                <span className="h-2.5 w-0.5 -skew-x-12 bg-[#e11d48]" />
              </span>
              <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-slate-200">
                G82 Studio · Interactive WebGL
              </span>
            </div>

            <h1 className="font-[var(--font-display)] text-3xl sm:text-4xl xl:text-[44px] font-bold leading-[1.04] tracking-tight drop-shadow-[0_6px_26px_rgba(0,0,0,0.85)]">
              <span className="text-white block">BMW M4 Competition.</span>
              <span className="bg-gradient-to-r from-emerald-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent">
                Real-time 3D studio.
              </span>
            </h1>

            <p className="mt-2 text-[11px] sm:text-xs font-medium tracking-wide text-slate-300/90 drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
              503 HP · TwinPower Turbo · 0–100 km/h in 3.5s · Drag to orbit, scroll to zoom
            </p>
          </motion.div>

          {/* Compact Single-Row Horizontal Control Dock — ZERO Overlap at 720p+ */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.18, duration: 0.4 }}
            className="pointer-events-auto flex flex-wrap items-center gap-2 self-start"
          >
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1 rounded-2xl sm:rounded-full border border-white/12 bg-[#090d14]/78 backdrop-blur-2xl px-2.5 py-1.5 shadow-[0_14px_34px_-12px_rgba(0,0,0,0.9)]">
              {/* Inline BMW Individual Paint Swatches */}
              <div className="flex items-center gap-1.5 pr-2" aria-label="BMW Paint Options">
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
                      "h-4 w-4 rounded-full border transition-transform cursor-pointer",
                      selectedPaint === pt.id
                        ? "border-white scale-120 ring-2 ring-white/30"
                        : "border-white/30 hover:scale-110"
                    )}
                    style={{ background: pt.swatch }}
                  />
                ))}
                <span className="hidden xl:inline pl-1 text-[10px] font-medium text-slate-300 whitespace-nowrap">
                  {activePaintObj.label}
                </span>
              </div>

              <span className="hidden sm:inline-block h-4 w-px bg-white/14 mx-0.5" />

              <button
                type="button"
                title="Reset 3D view"
                onClick={() => showcaseRef.current?.resetView()}
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Reset</span>
              </button>
              <button
                type="button"
                title="Zoom out"
                aria-label="Zoom out"
                onClick={() => showcaseRef.current?.zoomOut()}
                className="rounded-full p-1.5 text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Zoom in"
                aria-label="Zoom in"
                onClick={() => showcaseRef.current?.zoomIn()}
                className="rounded-full p-1.5 text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>

              <span className="hidden sm:inline-block h-4 w-px bg-white/14 mx-0.5" />

              <button
                type="button"
                title="Toggle auto rotation"
                onClick={() => setOrbitOn(showcaseRef.current?.toggleOrbit() ?? !orbitOn)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                  orbitOn ? "bg-white/14 text-white" : "text-slate-300 hover:bg-white/10"
                )}
              >
                <RotateCw className={cn("h-3.5 w-3.5", orbitOn && "animate-spin")} style={{ animationDuration: "12s" }} />
                <span>Rotate</span>
              </button>
              <button
                type="button"
                title="Toggle laser diagnostic scan"
                onClick={() => setScanOn(showcaseRef.current?.toggleScan() ?? !scanOn)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                  scanOn ? "bg-sky-500/25 text-sky-200" : "text-slate-300 hover:bg-white/10"
                )}
              >
                <ScanLine className="h-3.5 w-3.5" />
                <span>Scan</span>
              </button>
              <button
                type="button"
                title="Toggle floor fluid ripples"
                onClick={() => setRipplesOn(showcaseRef.current?.toggleRipples() ?? !ripplesOn)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                  ripplesOn ? "bg-emerald-500/25 text-emerald-200" : "text-slate-300 hover:bg-white/10"
                )}
              >
                <Waves className="h-3.5 w-3.5" />
                <span>Fluid</span>
              </button>
            </div>
          </motion.div>
        </div>

        {/* Right Floating Frosted Obsidian Glass "Sign in" Card */}
        <div className="lg:col-span-5 xl:col-span-4 flex items-center justify-center lg:justify-end pointer-events-none">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="pointer-events-auto w-full max-w-[368px]"
          >
            <div className="neon-glass-card px-6 py-5 sm:py-6 space-y-3.5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-[var(--font-display)] text-2xl font-bold tracking-tight text-white">
                    {mode === "login" ? "Sign in" : "Create account"}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-300/80">
                    {mode === "login" ? "Access the live service command center" : "Register as a vehicle owner"}
                  </p>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/14 bg-white/[0.06] text-emerald-300">
                  <User className="h-4.5 w-4.5" />
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3">
                {mode === "register" && (
                  <>
                    <div className="relative flex items-center">
                      <User className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400" />
                      <input
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Full Name"
                        required
                        className="w-full rounded-xl border border-white/12 bg-white/[0.05] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-400 focus:border-emerald-400/70 focus:outline-none focus:ring-2 focus:ring-emerald-400/20 transition-all"
                      />
                    </div>
                    <div className="relative flex items-center">
                      <Car className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400" />
                      <input
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="Phone (+91 ...)"
                        className="w-full rounded-xl border border-white/12 bg-white/[0.05] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-400 focus:border-emerald-400/70 focus:outline-none focus:ring-2 focus:ring-emerald-400/20 transition-all"
                      />
                    </div>
                  </>
                )}

                <div className="relative flex items-center">
                  <Mail className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400" />
                  <input
                    ref={emailInputRef}
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email Address"
                    required
                    className="w-full rounded-xl border border-white/14 bg-white/[0.05] py-2.5 pl-10 pr-10 text-sm text-white placeholder:text-slate-400 focus:border-emerald-400/70 focus:outline-none focus:ring-2 focus:ring-emerald-400/20 transition-all"
                  />
                </div>

                <div className="relative flex items-center">
                  <Lock className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400" />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    required
                    className="w-full rounded-xl border border-white/14 bg-white/[0.05] py-2.5 pl-10 pr-10 text-sm text-white placeholder:text-slate-400 focus:border-emerald-400/70 focus:outline-none focus:ring-2 focus:ring-emerald-400/20 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 text-slate-400 hover:text-white cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-cyber-glow w-full rounded-xl py-2.5 px-4 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-transform active:scale-[0.99]"
                >
                  {submitting ? "Signing in..." : mode === "login" ? "Enter Command Center" : "Create Account"}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>

              {mode === "login" && demoAccounts.length > 0 && (
                <>
                  <div className="flex items-center gap-3 text-[10px] uppercase tracking-[0.16em] text-slate-400">
                    <span className="h-px flex-1 bg-white/10" />
                    quick demo access
                    <span className="h-px flex-1 bg-white/10" />
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {demoAccounts.map((acc) => (
                      <button
                        key={acc.email}
                        type="button"
                        disabled={submitting}
                        onClick={() => quickLogin(acc)}
                        className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-center text-[11px] font-medium text-slate-200 hover:border-white/25 hover:bg-white/[0.09] hover:text-white transition-colors cursor-pointer truncate"
                      >
                        <span className="text-emerald-300 font-semibold">{humanizeStatus(acc.role)}</span>
                        <span className="text-slate-400"> · {acc.name.split(" ")[0]}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}

              <p className="text-center text-xs text-slate-400 pt-0.5">
                {mode === "login" ? (
                  <>New owner? <button type="button" onClick={() => setMode("register")} className="text-emerald-300 font-semibold hover:underline cursor-pointer">Register here</button></>
                ) : (
                  <>Already registered? <button type="button" onClick={() => setMode("login")} className="text-emerald-300 font-semibold hover:underline cursor-pointer">Sign in</button></>
                )}
              </p>
            </div>
          </motion.div>
        </div>
      </main>

      {/* 3. COMPACT FOOTER FEATURE STRIP + ATTRIBUTION */}
      <footer className="relative z-10 px-5 sm:px-8 pb-2.5 pt-1 space-y-2 pointer-events-none">
        <div className="hidden sm:grid grid-cols-2 lg:grid-cols-4 gap-2.5 max-w-6xl mx-auto pointer-events-auto">
          {FEATURE_CARDS.map(({ icon: Icon, title, subtitle }) => (
            <div key={title} className="cyber-feature-pill px-3.5 py-2 flex items-center gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-emerald-300">
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-white truncate">{title}</p>
                <p className="text-[10px] text-slate-400 truncate">{subtitle}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/8 pt-2 text-[10px] text-slate-400">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-white">
              <Droplets className="h-3 w-3 text-emerald-400" /> AutoPulse
            </span>
            <span className="text-slate-600">|</span>
            <span>Drive Smarter. Manage Better.</span>
          </div>
          <p className="text-[10px] text-slate-400">
            Fluid Service OS v2.0 · 3D Model: BMW M4 Competition by SRT Performance (CC BY 4.0)
          </p>
        </div>
      </footer>
    </div>
  );
}
