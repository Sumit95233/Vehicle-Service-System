import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  Box,
  Car,
  Database,
  Droplets,
  Eye,
  EyeOff,
  Home,
  Lock,
  Mail,
  Palette,
  Rocket,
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
  { icon: Car, title: "3D Visualization", subtitle: "Explore in full detail" },
  { icon: Database, title: "Multi-DB Access", subtitle: "5 isolated WAL engines" },
  { icon: Zap, title: "Real-Time Fluid", subtitle: "Live telemetry in action" },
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
  const [paintMenuOpen, setPaintMenuOpen] = useState(false);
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
      notify("AutoPulse v2.0 — Built with FastAPI, SQLAlchemy WAL, React 19 & Three.js.", "info");
    } else if (tab === "Contact") {
      notify("Workshop Desk: service@autopulse.in · +91 98100 45678", "info");
    }
  }

  return (
    <div className="relative h-screen w-full overflow-hidden bg-[#050914] text-white flex flex-col justify-between">
      {/* FULL-BLEED 3D FUTURISTIC BMW M4 SHOWROOM BACKGROUND */}
      <Suspense fallback={<div className="fixed inset-0 bg-[#050914]" />}>
        <CarShowcase3D
          ref={showcaseRef}
          className="fixed inset-0 w-full h-full z-0"
          showroomMode
          showHud={false}
          showControls={false}
          defaultPaletteId="iom_green"
        />
      </Suspense>

      {/* Atmospheric Edge Readability Vignettes (keeps center car crystal clear!) */}
      <div className="pointer-events-none fixed inset-0 z-[1] bg-gradient-to-r from-[#040812]/80 via-transparent to-[#040812]/82" />
      <div className="pointer-events-none fixed inset-x-0 top-0 h-28 z-[1] bg-gradient-to-b from-[#040812]/85 to-transparent" />
      <div className="pointer-events-none fixed inset-x-0 bottom-0 h-40 z-[1] bg-gradient-to-t from-[#040812]/92 via-[#040812]/45 to-transparent" />

      {/* 1. TOP FLOATING GLASS NAVIGATION BAR */}
      <header className="relative z-20 flex items-center justify-between gap-4 px-5 sm:px-8 pt-4 sm:pt-5 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 via-sky-500 to-blue-600 shadow-[0_0_24px_rgba(34,211,238,0.5)]">
            <Droplets className="h-5 w-5 text-white" />
          </div>
          <div className="leading-tight">
            <p className="font-[var(--font-display)] text-lg font-bold tracking-tight text-white">AutoPulse</p>
            <p className="text-[9px] font-medium uppercase tracking-[0.22em] text-cyan-200/75">Fluid Multi-DB Service OS</p>
          </div>
        </div>

        <nav className="pointer-events-auto hidden md:flex items-center gap-1 rounded-full cyber-nav-pill px-2 py-1.5">
          {NAV_LINKS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => handleNavClick(tab)}
              className={cn(
                "relative inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition-all cursor-pointer",
                activeNav === tab ? "text-cyan-300" : "text-slate-300 hover:text-white"
              )}
            >
              {tab === "Home" && <Home className="h-3.5 w-3.5" />}
              {tab}
              {activeNav === tab && (
                <motion.span
                  layoutId="cyber-nav-underline"
                  className="absolute left-3 right-3 -bottom-[2px] h-[2px] rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 shadow-[0_0_10px_#22d3ee]"
                />
              )}
            </button>
          ))}
        </nav>

        <button
          type="button"
          onClick={() => { setMode("register"); emailInputRef.current?.focus(); }}
          className="pointer-events-auto inline-flex items-center gap-2 rounded-full cyber-nav-pill px-4 py-2 text-xs font-semibold text-white hover:border-cyan-400/70 transition-all cursor-pointer"
        >
          <Rocket className="h-3.5 w-3.5 text-cyan-300" />
          Get Started
        </button>
      </header>

      {/* 2. MAIN FLOATING STAGE: LEFT HERO + SPEC CARD + 3D DOCK + RIGHT NEON SIGN IN CARD */}
      <main className="relative z-10 flex-1 grid lg:grid-cols-12 items-center gap-4 px-5 sm:px-8 py-2 pointer-events-none min-h-0">
        {/* Left Hero Typography + Holographic BMW M4 Spec Card */}
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col justify-between self-stretch py-2 sm:py-4">
          <motion.div
            initial={{ opacity: 0, y: -14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
            className="max-w-xl"
          >
            <h1 className="font-[var(--font-display)] text-3xl sm:text-4xl xl:text-[46px] font-bold italic leading-[1.04] tracking-tight drop-shadow-[0_6px_28px_rgba(0,0,0,0.85)]">
              <span className="text-white block">BMW M4 Competition.</span>
              <span className="bg-gradient-to-r from-cyan-300 via-teal-300 to-emerald-400 bg-clip-text text-transparent">
                Real-time fluid 3D.
              </span>
            </h1>
            <p className="mt-2.5 text-xs sm:text-sm text-slate-200/85 drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
              Drag to orbit · Scroll to zoom · Experience the next level.
            </p>
          </motion.div>

          {/* Mid-left Floating Spec Card + Right-edge Vertical 3D Control Dock */}
          <div className="hidden lg:flex items-start justify-between mt-3 flex-1 pr-2">
            <motion.div
              initial={{ opacity: 0, x: -18 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2, duration: 0.5 }}
              className="pointer-events-auto rounded-2xl border border-cyan-400/35 bg-[#071120]/62 backdrop-blur-xl px-3.5 py-2 shadow-[0_0_30px_rgba(34,211,238,0.16)] inline-flex items-center gap-3.5"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex gap-[2px]">
                  <span className="h-5 w-1 -skew-x-12 bg-[#00a2e8]" />
                  <span className="h-5 w-1 -skew-x-12 bg-[#1d3f8f]" />
                  <span className="h-5 w-1 -skew-x-12 bg-[#e11d48]" />
                </span>
                <div>
                  <p className="font-[var(--font-display)] text-sm font-bold text-white leading-tight">BMW M4</p>
                  <p className="text-[10px] text-cyan-200/80">Competition · G82</p>
                </div>
              </div>
              <span className="h-6 w-px bg-white/15" />
              <div className="text-[11px] font-mono leading-tight">
                <p className="text-white font-semibold">503 HP</p>
                <p className="text-emerald-300 text-[10px]">0–100 · 3.5s</p>
              </div>
            </motion.div>

            {/* Vertical Glass 3D Tool Dock */}
            <motion.div
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.28, duration: 0.45 }}
              className="pointer-events-auto relative flex flex-col items-center gap-1.5 rounded-2xl border border-cyan-400/30 bg-[#071120]/68 backdrop-blur-2xl p-2 shadow-[0_12px_36px_rgba(0,0,0,0.65)]"
            >
              <button
                type="button"
                title="Reset 3D view"
                onClick={() => showcaseRef.current?.resetView()}
                className="flex flex-col items-center gap-0.5 rounded-xl p-2 text-cyan-300 hover:bg-cyan-400/15 transition-colors cursor-pointer"
              >
                <Box className="h-4 w-4" />
                <span className="text-[9px] text-slate-300">Reset</span>
              </button>
              <button
                type="button"
                title="Zoom In"
                onClick={() => showcaseRef.current?.zoomIn()}
                className="flex flex-col items-center gap-0.5 rounded-xl p-2 text-slate-200 hover:bg-white/10 hover:text-cyan-300 transition-colors cursor-pointer"
              >
                <ZoomIn className="h-4 w-4" />
                <span className="text-[9px] text-slate-300">Zoom+</span>
              </button>
              <button
                type="button"
                title="Zoom Out"
                onClick={() => showcaseRef.current?.zoomOut()}
                className="flex flex-col items-center gap-0.5 rounded-xl p-2 text-slate-200 hover:bg-white/10 hover:text-cyan-300 transition-colors cursor-pointer"
              >
                <ZoomOut className="h-4 w-4" />
                <span className="text-[9px] text-slate-300">Zoom-</span>
              </button>
              <button
                type="button"
                title="Toggle auto turntable rotation"
                onClick={() => setOrbitOn(showcaseRef.current?.toggleOrbit() ?? !orbitOn)}
                className={cn(
                  "flex flex-col items-center gap-0.5 rounded-xl p-2 transition-colors cursor-pointer",
                  orbitOn ? "bg-cyan-400/20 text-cyan-300" : "text-slate-300 hover:bg-white/10"
                )}
              >
                <RotateCw className={cn("h-4 w-4", orbitOn && "animate-spin")} style={{ animationDuration: "10s" }} />
                <span className="text-[9px]">Rotate</span>
              </button>
              <button
                type="button"
                title="Toggle Laser Scan"
                onClick={() => setScanOn(showcaseRef.current?.toggleScan() ?? !scanOn)}
                className={cn(
                  "flex flex-col items-center gap-0.5 rounded-xl p-2 transition-colors cursor-pointer",
                  scanOn ? "bg-sky-500/25 text-sky-200" : "text-slate-300 hover:bg-white/10"
                )}
              >
                <ScanLine className="h-4 w-4" />
                <span className="text-[9px]">Scan</span>
              </button>
              <button
                type="button"
                title="Toggle Liquid Ripples"
                onClick={() => setRipplesOn(showcaseRef.current?.toggleRipples() ?? !ripplesOn)}
                className={cn(
                  "flex flex-col items-center gap-0.5 rounded-xl p-2 transition-colors cursor-pointer",
                  ripplesOn ? "bg-emerald-500/25 text-emerald-200" : "text-slate-300 hover:bg-white/10"
                )}
              >
                <Waves className="h-4 w-4" />
                <span className="text-[9px]">Fluid</span>
              </button>
              <button
                type="button"
                title="BMW Individual Paint"
                onClick={() => setPaintMenuOpen((v) => !v)}
                className={cn(
                  "flex flex-col items-center gap-0.5 rounded-xl p-2 transition-colors cursor-pointer",
                  paintMenuOpen ? "bg-white/15 text-white" : "text-slate-300 hover:bg-white/10"
                )}
              >
                <Palette className="h-4 w-4" />
                <span className="text-[9px]">Paint</span>
              </button>

              <AnimatePresence>
                {paintMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, x: 8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 8 }}
                    className="absolute right-full mr-3 bottom-0 flex items-center gap-2 rounded-full border border-cyan-400/35 bg-[#071120]/85 backdrop-blur-2xl px-3 py-2 shadow-2xl"
                  >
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
                          "h-5 w-5 rounded-full border transition-transform cursor-pointer",
                          selectedPaint === pt.id ? "border-white scale-120 ring-2 ring-cyan-400/60" : "border-white/30 hover:scale-110"
                        )}
                        style={{ background: pt.swatch }}
                      />
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </div>
          <div className="hidden lg:block h-4" />
        </div>

        {/* Right Floating Neon-Cyan Glass "Sign in" Card */}
        <div className="lg:col-span-5 xl:col-span-4 flex justify-center lg:justify-end pointer-events-none">
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.55 }}
            className="pointer-events-auto relative w-full max-w-[380px] pt-7"
          >
            {/* Overlapping Glowing Cyan User Avatar Medallion */}
            <div className="absolute left-1/2 -translate-x-1/2 top-0 z-20 flex h-16 w-16 items-center justify-center rounded-full border-2 border-cyan-300/80 bg-[#081628]/90 backdrop-blur-xl shadow-[0_0_32px_rgba(34,211,238,0.6),inset_0_0_18px_rgba(34,211,238,0.3)]">
              <User className="h-7 w-7 text-cyan-300" />
            </div>

            <div className="neon-glass-card px-6 pt-10 pb-5 space-y-3">
              <div className="text-center">
                <h2 className="font-[var(--font-display)] text-3xl font-bold italic tracking-tight text-white">
                  {mode === "login" ? (
                    <>Sign <span className="text-emerald-300">in</span></>
                  ) : (
                    <>Join <span className="text-cyan-300">AutoPulse</span></>
                  )}
                </h2>
                <p className="mt-1 text-xs text-slate-300/85">
                  {mode === "login" ? "Access the live service command center" : "Create your vehicle owner portal account"}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3.5">
                {mode === "register" && (
                  <>
                    <div className="relative flex items-center">
                      <User className="pointer-events-none absolute left-4 h-4 w-4 text-slate-400" />
                      <input
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Full Name"
                        required
                        className="w-full rounded-full border border-white/15 bg-white/[0.06] py-2.5 pl-11 pr-4 text-sm text-white placeholder:text-slate-400 focus:border-cyan-400/75 focus:outline-none focus:ring-2 focus:ring-cyan-400/25 transition-all"
                      />
                    </div>
                    <div className="relative flex items-center">
                      <Car className="pointer-events-none absolute left-4 h-4 w-4 text-slate-400" />
                      <input
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="Phone (+91 ...)"
                        className="w-full rounded-full border border-white/15 bg-white/[0.06] py-2.5 pl-11 pr-4 text-sm text-white placeholder:text-slate-400 focus:border-cyan-400/75 focus:outline-none focus:ring-2 focus:ring-cyan-400/25 transition-all"
                      />
                    </div>
                  </>
                )}

                <div className="relative flex items-center">
                  <Mail className="pointer-events-none absolute left-4 h-4 w-4 text-slate-300/80" />
                  <input
                    ref={emailInputRef}
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email Address"
                    required
                    className="w-full rounded-full border border-white/18 bg-white/[0.06] py-2.5 pl-11 pr-10 text-sm text-white placeholder:text-slate-400 focus:border-cyan-400/75 focus:outline-none focus:ring-2 focus:ring-cyan-400/25 transition-all"
                  />
                  <ArrowRight className="pointer-events-none absolute right-4 h-4 w-4 text-cyan-300/75" />
                </div>

                <div className="relative flex items-center">
                  <Lock className="pointer-events-none absolute left-4 h-4 w-4 text-slate-300/80" />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    required
                    className="w-full rounded-full border border-white/18 bg-white/[0.06] py-2.5 pl-11 pr-10 text-sm text-white placeholder:text-slate-400 focus:border-cyan-400/75 focus:outline-none focus:ring-2 focus:ring-cyan-400/25 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3.5 text-slate-300/80 hover:text-cyan-300 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-cyber-glow w-full rounded-full py-3 px-4 text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-transform active:scale-[0.99]"
                >
                  <Zap className="h-4 w-4" />
                  {submitting ? "Entering..." : mode === "login" ? "Enter Command Center" : "Create Account"}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>

              {mode === "login" && demoAccounts.length > 0 && (
                <>
                  <div className="flex items-center gap-3 text-[10px] uppercase tracking-widest text-slate-400">
                    <span className="h-px flex-1 bg-white/12" />
                    quick demo access
                    <span className="h-px flex-1 bg-white/12" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {demoAccounts.map((acc) => (
                      <button
                        key={acc.email}
                        type="button"
                        disabled={submitting}
                        onClick={() => quickLogin(acc)}
                        className="rounded-full border border-white/14 bg-white/[0.04] px-3 py-1.5 text-center text-[11px] font-medium text-slate-200 hover:border-cyan-400/65 hover:bg-cyan-400/12 hover:text-white transition-all cursor-pointer truncate"
                      >
                        <span className="text-cyan-300 font-semibold">{humanizeStatus(acc.role)}</span>
                        <span className="text-slate-400"> · {acc.name.split(" ")[0]}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}

              <p className="text-center text-xs text-slate-400 pt-1">
                {mode === "login" ? (
                  <>New owner? <button type="button" onClick={() => setMode("register")} className="text-emerald-300 font-semibold hover:underline cursor-pointer">Register here</button></>
                ) : (
                  <>Already registered? <button type="button" onClick={() => setMode("login")} className="text-cyan-300 font-semibold hover:underline cursor-pointer">Sign in</button></>
                )}
              </p>
            </div>
          </motion.div>
        </div>
      </main>

      {/* 3. BOTTOM 4 CHAMFERED GLASS FEATURE CARDS + SLEEK FOOTER */}
      <footer className="relative z-10 px-5 sm:px-8 pb-3 space-y-2.5 pointer-events-none">
        <div className="hidden sm:grid grid-cols-2 lg:grid-cols-4 gap-3.5 max-w-6xl mx-auto pointer-events-auto">
          {FEATURE_CARDS.map(({ icon: Icon, title, subtitle }) => (
            <div key={title} className="cyber-feature-pill px-5 py-3 flex items-center gap-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-400/12 text-cyan-300 shadow-[0_0_18px_rgba(34,211,238,0.2)]">
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">{title}</p>
                <p className="text-[10px] text-slate-300/80 truncate">{subtitle}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-cyan-400/15 pt-2.5 text-[11px] text-slate-400">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 font-semibold text-white">
              <Droplets className="h-3.5 w-3.5 text-cyan-400" /> AutoPulse
            </span>
            <span className="text-slate-600">|</span>
            <span>Drive Smarter. Manage Better.</span>
          </div>
          <p className="text-[10px] text-slate-400">
            Powered by 3D Technology · Fluid Service OS v2.0 · 3D Model: SRT Performance (CC BY 4.0)
          </p>
        </div>
      </footer>
    </div>
  );
}
