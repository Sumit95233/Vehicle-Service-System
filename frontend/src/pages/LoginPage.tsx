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
  Waves,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../lib/api";
import { cn, humanizeStatus } from "../lib/format";
import {
  SCULPTURE_FINISHES,
  type JetBlackHeroHandle,
  type SculptureFinishId,
} from "../components/three/JetBlackHero3D";
import type { DemoAccount } from "../types";

const JetBlackHero3D = lazy(() =>
  import("../components/three/JetBlackHero3D").then((m) => ({ default: m.JetBlackHero3D }))
);

export function LoginPage() {
  const { login, register } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const heroRef = useRef<JetBlackHeroHandle>(null);

  const [mode, setMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("admin@autopulse.in");
  const [password, setPassword] = useState("Password@123");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>([]);

  const [finishId, setFinishId] = useState<SculptureFinishId>("cherry_ceramic");
  const [orbitOn, setOrbitOn] = useState(true);
  const [surgeOn, setSurgeOn] = useState(false);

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

  const activeFinish = SCULPTURE_FINISHES.find((f) => f.id === finishId) || SCULPTURE_FINISHES[0];

  return (
    <div className="relative min-h-screen w-full overflow-x-clip bg-[#050507] text-[#f2f4f7] flex flex-col justify-between selection:bg-[#c81e3a]/35 selection:text-white">
      {/* FULL-BLEED JET BLACK + SMOKE GREY + CHERRY RED 3D SCULPTURE */}
      <Suspense fallback={<div className="fixed inset-0 bg-[#050507]" />}>
        <JetBlackHero3D
          ref={heroRef}
          heroLayout
          defaultFinishId="cherry_ceramic"
          className="fixed inset-0 w-full h-full z-0"
        />
      </Suspense>

      {/* Architectural directional smoke scrims */}
      <div className="pointer-events-none fixed inset-0 z-[1] bg-gradient-to-r from-[#050507]/72 via-transparent to-[#050507]/82" />
      <div className="pointer-events-none fixed left-0 top-0 h-[55vh] w-[52vw] z-[1] bg-[radial-gradient(ellipse_at_top_left,rgba(5,5,7,0.78)_0%,rgba(5,5,7,0.34)_48%,transparent_76%)]" />
      <div className="pointer-events-none fixed inset-x-0 top-0 h-28 z-[1] bg-gradient-to-b from-[#050507]/70 to-transparent" />
      <div className="pointer-events-none fixed inset-x-0 bottom-0 h-32 z-[1] bg-gradient-to-t from-[#050507]/82 to-transparent" />

      {/* Minimal brand header */}
      <header className="relative z-20 flex items-center justify-between px-6 sm:px-10 pt-5 sm:pt-7 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-3">
          <div className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-white/14 bg-gradient-to-br from-[#1d1e24] to-[#0a0a0d] text-white shadow-[0_8px_24px_-8px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.16)]">
            <Gauge className="h-4.5 w-4.5" strokeWidth={2.1} />
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[#d92646] shadow-[0_0_10px_#d92646]" />
          </div>
          <div className="leading-none">
            <p className="font-[var(--font-display)] text-[15px] font-semibold tracking-tight text-white">AutoPulse</p>
            <p className="mt-1 text-[10px] uppercase tracking-[0.18em] text-[#8d929c]">Vehicle Service System</p>
          </div>
        </div>

        <div className="pointer-events-auto hidden sm:inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#0d0d11]/70 backdrop-blur-xl px-3.5 py-1.5 text-[11px] font-mono text-[#a3a8b3]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#d92646] shadow-[0_0_8px_#d92646]" />
          <span>V3.3 · MULTI-DB</span>
        </div>
      </header>

      {/* Main split: unobstructed 3D sculpture left | smoked obsidian Sign in card right */}
      <main className="relative z-10 flex-1 grid lg:grid-cols-12 items-stretch gap-6 px-6 sm:px-10 py-4 pointer-events-none">
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col justify-between min-h-[220px] sm:min-h-[300px] lg:min-h-0">
          <div className="pt-2 lg:pt-8 max-w-sm">
            <motion.p
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#d92646] mb-3"
            >
              Fleet &amp; Workshop OS
            </motion.p>
            <motion.h1
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.04 }}
              className="font-[var(--font-display)] text-3xl sm:text-4xl lg:text-[38px] font-semibold tracking-tight leading-[1.08] text-[#f4f5f7] drop-shadow-[0_4px_24px_rgba(0,0,0,0.85)]"
            >
              Precision workshop control<span className="text-[#d92646]">.</span>
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.09 }}
              className="mt-3 text-sm text-[#9ca2ad] max-w-[300px] leading-relaxed drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]"
            >
              Job cards, bays, spare parts, preventive schedules, and GST billing — engineered on one quiet, fast workspace.
            </motion.p>
          </div>

          {/* Minimal frosted smoke-glass finish & orbit dock */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, delay: 0.14 }}
            className="pointer-events-auto self-start mt-4 lg:mt-0 flex flex-wrap items-center gap-1.5 rounded-2xl sm:rounded-full border border-white/10 bg-[#0c0c10]/74 backdrop-blur-xl px-2.5 py-1.5 shadow-[0_14px_36px_-14px_rgba(0,0,0,0.95)]"
          >
            <div className="flex items-center gap-1.5 pr-1" aria-label="Surface finish">
              {SCULPTURE_FINISHES.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  title={f.label}
                  aria-label={`Finish: ${f.label}`}
                  aria-pressed={finishId === f.id}
                  onClick={() => {
                    setFinishId(f.id);
                    heroRef.current?.setFinishById(f.id);
                  }}
                  className={cn(
                    "h-4 w-4 rounded-full border transition-all cursor-pointer",
                    finishId === f.id
                      ? "border-[#e11d48] scale-115 ring-2 ring-[#e11d48]/30"
                      : "border-white/25 hover:scale-110"
                  )}
                  style={{ background: f.swatch }}
                />
              ))}
              <span className="hidden xl:inline pl-1 text-[11px] font-medium text-[#c7cbd3] whitespace-nowrap">
                {activeFinish.label}
              </span>
            </div>

            <span className="hidden sm:inline-block h-3.5 w-px bg-white/12 mx-0.5" />

            <button
              type="button"
              title="Reset view"
              onClick={() => heroRef.current?.resetView()}
              className="rounded-full p-1.5 text-[#9ca2ad] hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
              aria-label="Reset view"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Zoom out"
              onClick={() => heroRef.current?.zoomOut()}
              className="rounded-full p-1.5 text-[#9ca2ad] hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
              aria-label="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Zoom in"
              onClick={() => heroRef.current?.zoomIn()}
              className="rounded-full p-1.5 text-[#9ca2ad] hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
              aria-label="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Toggle rotation"
              aria-pressed={orbitOn}
              onClick={() => setOrbitOn(heroRef.current?.toggleOrbit() ?? !orbitOn)}
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                orbitOn ? "bg-[#c81e3a]/22 text-[#ffccd5] border border-[#d92646]/35" : "text-[#9ca2ad] hover:bg-white/10"
              )}
            >
              <RotateCw className={cn("h-3 w-3", orbitOn && "animate-spin")} style={{ animationDuration: "12s" }} />
              <span>Spin</span>
            </button>
            <button
              type="button"
              title="Toggle high-RPM thermal heat test"
              aria-pressed={surgeOn}
              onClick={() => setSurgeOn(heroRef.current?.toggleSurge() ?? !surgeOn)}
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                surgeOn ? "bg-[#c81e3a]/28 text-[#ffccd5] border border-[#d92646]/45" : "text-[#9ca2ad] hover:bg-white/10"
              )}
            >
              <Waves className="h-3 w-3" />
              <span>{surgeOn ? "Heat ON" : "RPM Heat"}</span>
            </button>
          </motion.div>
        </div>

        {/* Right Sign In Card — Smoked Obsidian Glass + Cherry Red Accent */}
        <div className="lg:col-span-5 xl:col-span-4 flex items-center justify-center lg:justify-end pointer-events-none">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-auto relative w-full max-w-[388px] overflow-hidden rounded-2xl border border-white/[0.11] bg-[#0b0b0f]/84 backdrop-blur-2xl p-6 sm:p-7 shadow-[0_28px_72px_-20px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(255,255,255,0.09)]"
          >
            {/* Razor-thin signature Cherry top highlight line */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#d92646]/80 to-transparent" />

            <div>
              <h2 className="font-[var(--font-display)] text-2xl font-semibold tracking-tight text-white">
                {mode === "login" ? "Sign in" : "Create account"}
              </h2>
              <p className="mt-1 text-xs text-[#8d929c]">
                {mode === "login" ? "Enter your credentials to access the workshop." : "Register a vehicle owner account."}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
              {mode === "register" && (
                <>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#c5cad3]">Full name</span>
                    <input
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Rahul Verma"
                      required
                      className="w-full rounded-xl border border-white/10 bg-[#14151a]/90 px-3.5 py-2.5 text-sm text-white placeholder:text-[#666b75] focus:border-[#d92646]/70 focus:outline-none focus:ring-2 focus:ring-[#d92646]/20 transition-colors"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#c5cad3]">Phone (optional)</span>
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98100 00000"
                      className="w-full rounded-xl border border-white/10 bg-[#14151a]/90 px-3.5 py-2.5 text-sm text-white placeholder:text-[#666b75] focus:border-[#d92646]/70 focus:outline-none focus:ring-2 focus:ring-[#d92646]/20 transition-colors"
                    />
                  </label>
                </>
              )}

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#c5cad3]">Email</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  required
                  className="w-full rounded-xl border border-white/10 bg-[#14151a]/90 px-3.5 py-2.5 text-sm text-white placeholder:text-[#666b75] focus:border-[#d92646]/70 focus:outline-none focus:ring-2 focus:ring-[#d92646]/20 transition-colors"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#c5cad3]">Password</span>
                <div className="relative flex items-center">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="w-full rounded-xl border border-white/10 bg-[#14151a]/90 px-3.5 py-2.5 pr-10 text-sm text-white placeholder:text-[#666b75] focus:border-[#d92646]/70 focus:outline-none focus:ring-2 focus:ring-[#d92646]/20 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 text-[#8d929c] hover:text-white cursor-pointer transition-colors"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="btn-cherry w-full mt-1.5 rounded-xl py-2.5 px-4 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 active:scale-[0.99] transition-all"
              >
                {submitting ? "Signing in..." : mode === "login" ? "Sign in" : "Create account"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {mode === "login" && demoAccounts.length > 0 && (
              <div className="mt-5 space-y-2.5">
                <div className="flex items-center gap-3 text-[11px] text-[#787e8a]">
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
                      className="rounded-lg border border-white/[0.09] bg-[#131418]/80 px-2.5 py-2 text-left text-[11px] hover:border-[#d92646]/45 hover:bg-[#191418] transition-colors cursor-pointer truncate"
                    >
                      <span className="font-semibold text-[#f1f3f6]">{humanizeStatus(acc.role)}</span>
                      <span className="block text-[10px] text-[#8d929c] truncate">{acc.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <p className="mt-5 text-center text-xs text-[#8d929c]">
              {mode === "login" ? (
                <>New customer? <button type="button" onClick={() => setMode("register")} className="text-[#f4f5f7] font-medium hover:text-[#ff4d6d] transition-colors cursor-pointer">Create account</button></>
              ) : (
                <>Already have an account? <button type="button" onClick={() => setMode("login")} className="text-[#f4f5f7] font-medium hover:text-[#ff4d6d] transition-colors cursor-pointer">Sign in</button></>
              )}
            </p>
          </motion.div>
        </div>
      </main>

      {/* Clean minimal footer */}
      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-6 sm:px-10 py-3.5 text-[11px] text-[#727884] border-t border-white/[0.06]">
        <span>AutoPulse · Vehicle Service System</span>
        <span>3D Carbon-Ceramic Brake Assembly · Poly Haven HDRI (CC0)</span>
      </footer>
    </div>
  );
}