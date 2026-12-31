import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Flame,
  Gauge,
  RotateCcw,
  RotateCw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../lib/api";
import { cn, humanizeStatus } from "../lib/format";
import {
  BRAKE_CAMERA_PRESETS,
  SCULPTURE_FINISHES,
  type BrakeCameraPresetId,
  type BrakeTelemetry,
  type JetBlackHeroHandle,
  type SculptureFinishId,
} from "../components/three/JetBlackHero3D";
import type { DemoAccount } from "../types";

const JetBlackHero3D = lazy(() =>
  import("../components/three/JetBlackHero3D").then((m) => ({ default: m.JetBlackHero3D }))
);

const STUDIO_EASE = [0.32, 0.72, 0, 1] as const;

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
  const [cameraPreset, setCameraPreset] = useState<BrakeCameraPresetId>("overview");
  const [orbitOn, setOrbitOn] = useState(true);
  const [surgeOn, setSurgeOn] = useState(false);
  const [telemetry, setTelemetry] = useState<BrakeTelemetry>({ rpm: 212, tempC: 66, torqueNm: 22 });

  useEffect(() => {
    api.get<DemoAccount[]>("/auth/demo-accounts").then(setDemoAccounts).catch(() => setDemoAccounts([]));
  }, []);

  // Keyboard shortcuts for hypercar showroom controls (ignored while typing)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "1" || e.key === "2" || e.key === "3" || e.key === "4") {
        const preset = BRAKE_CAMERA_PRESETS[Number(e.key) - 1];
        if (preset) {
          setCameraPreset(preset.id);
          heroRef.current?.setCameraPreset(preset.id);
        }
      } else if (e.key.toLowerCase() === "h") {
        setSurgeOn(heroRef.current?.toggleSurge() ?? false);
      } else if (e.key === " ") {
        e.preventDefault();
        setOrbitOn(heroRef.current?.toggleOrbit() ?? false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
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
    <div className="relative min-h-[100dvh] w-full overflow-x-clip bg-[#050507] text-[#f2f4f7] flex flex-col justify-between selection:bg-[#c81e3a]/35 selection:text-white">
      <Suspense fallback={<div className="fixed inset-0 bg-[#050507]" />}>
        <JetBlackHero3D
          ref={heroRef}
          heroLayout
          defaultFinishId="cherry_ceramic"
          onTelemetry={setTelemetry}
          className="fixed inset-0 w-full h-full z-0"
        />
      </Suspense>

      {/* Directional smoke scrims + micro film grain */}
      <div className="pointer-events-none fixed inset-0 z-[1] bg-gradient-to-r from-[#050507]/76 via-transparent to-[#050507]/84" />
      <div className="pointer-events-none fixed left-0 top-0 h-[55vh] w-[52vw] z-[1] bg-[radial-gradient(ellipse_at_top_left,rgba(5,5,7,0.82)_0%,rgba(5,5,7,0.34)_48%,transparent_76%)]" />
      <div className="pointer-events-none fixed inset-x-0 top-0 h-28 z-[1] bg-gradient-to-b from-[#050507]/74 to-transparent" />
      <div className="pointer-events-none fixed inset-x-0 bottom-0 h-36 z-[1] bg-gradient-to-t from-[#050507]/88 to-transparent" />
      <div className="grain-overlay" aria-hidden="true" />

      {/* Header */}
      <header className="relative z-20 flex items-center justify-between px-6 sm:px-10 pt-5 sm:pt-7 pointer-events-none">
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: STUDIO_EASE }}
          className="pointer-events-auto flex items-center gap-3"
        >
          <div className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-white/14 bg-gradient-to-br from-[#1d1e24] to-[#0a0a0d] text-white shadow-[0_8px_24px_-8px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.16)]">
            <Gauge className="h-4.5 w-4.5" strokeWidth={2} />
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[#d92646] shadow-[0_0_10px_#d92646]" />
          </div>
          <div className="leading-none">
            <p className="font-[var(--font-display)] text-[15px] font-semibold tracking-tight text-white">AutoPulse</p>
            <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[#8d929c]">Fleet &amp; Service OS</p>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.05, ease: STUDIO_EASE }}
          className="pointer-events-auto hidden sm:inline-flex items-center gap-2 rounded-full border border-white/12 bg-[#0d0d11]/76 backdrop-blur-xl px-3.5 py-1.5 text-[11px] font-mono text-[#a3a8b3]"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#d92646] shadow-[0_0_8px_#d92646]" />
          <span>V3.5 · DYNO STUDIO</span>
        </motion.div>
      </header>

      {/* Main split */}
      <main className="relative z-10 flex-1 grid lg:grid-cols-12 items-stretch gap-6 px-6 sm:px-10 py-4 pointer-events-none">
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col justify-between min-h-[240px] sm:min-h-[300px] lg:min-h-0">
          <div className="pt-2 lg:pt-8 max-w-sm">
            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: STUDIO_EASE }}
              className="inline-flex items-center gap-2 rounded-full border border-[#d92646]/25 bg-[#d92646]/10 px-3 py-1 text-[10px] font-mono uppercase tracking-[0.2em] text-[#ff8fa3] mb-3.5"
            >
              Fleet &amp; Workshop OS
            </motion.p>
            <motion.h1
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.05, ease: STUDIO_EASE }}
              className="font-[var(--font-display)] text-3xl sm:text-4xl lg:text-[42px] font-semibold tracking-[-0.025em] leading-[1.04] text-[#f4f5f7] drop-shadow-[0_6px_28px_rgba(0,0,0,0.88)]"
            >
              Precision workshop control<span className="text-[#d92646]">.</span>
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.11, ease: STUDIO_EASE }}
              className="mt-3.5 text-sm text-[#a1a7b3] max-w-[312px] leading-relaxed drop-shadow-[0_2px_12px_rgba(0,0,0,0.92)]"
            >
              Job cards, bays, spare parts, preventive schedules, and GST billing — engineered on one quiet, fast workspace.
            </motion.p>
          </div>

          {/* Controls + Live DYNO SIM Micro-HUD (unobstructed rotor view) */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.2, ease: STUDIO_EASE }}
            className="pointer-events-auto self-start mt-4 lg:mt-0 space-y-2"
          >
            <div className="inline-flex items-center gap-3.5 rounded-full border border-white/10 bg-[#0b0b0f]/76 backdrop-blur-xl px-3.5 py-1.5 font-mono shadow-[0_12px_30px_-14px_rgba(0,0,0,0.95)]">
              <span className="inline-flex items-baseline gap-1.5">
                <span className="text-[9px] uppercase tracking-[0.16em] text-[#727884]">RPM</span>
                <span className="text-[11px] font-semibold tabular-nums text-white">{telemetry.rpm.toLocaleString()}</span>
              </span>
              <span className="h-3 w-px bg-white/12" />
              <span className="inline-flex items-baseline gap-1.5">
                <span className="text-[9px] uppercase tracking-[0.16em] text-[#727884]">Rotor</span>
                <span className={cn("text-[11px] font-semibold tabular-nums transition-colors", surgeOn ? "text-[#ff6b81]" : "text-[#d4d8e0]")}>
                  {telemetry.tempC}°C
                </span>
              </span>
              <span className="h-3 w-px bg-white/12" />
              <span className="inline-flex items-baseline gap-1.5">
                <span className="text-[9px] uppercase tracking-[0.16em] text-[#727884]">Load</span>
                <span className="text-[11px] font-semibold tabular-nums text-[#d4d8e0]">{telemetry.torqueNm} N·m</span>
              </span>
              <span className="hidden sm:inline-block rounded-full bg-white/[0.06] border border-white/10 px-2 py-0.5 text-[8px] uppercase tracking-[0.16em] text-[#8d929c]">
                Dyno Sim
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="3D camera angles"
                className="inline-flex flex-wrap items-center gap-0.5 rounded-full border border-white/10 bg-[#0b0b0f]/78 backdrop-blur-xl p-1 shadow-[0_14px_34px_-14px_rgba(0,0,0,0.95)]"
              >
                {BRAKE_CAMERA_PRESETS.map((preset, idx) => {
                  const active = cameraPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      title={`${preset.label} (Key ${idx + 1})`}
                      aria-pressed={active}
                      onClick={() => {
                        setCameraPreset(preset.id);
                        heroRef.current?.setCameraPreset(preset.id);
                      }}
                      className={cn(
                        "relative rounded-full px-3 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                        active ? "text-white" : "text-[#9ca2ad] hover:text-white"
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="login-cam-pill"
                          transition={{ type: "spring", stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-full bg-[#c81e3a]/30 border border-[#d92646]/45"
                        />
                      )}
                      <span className="relative z-10">{preset.label}</span>
                    </button>
                  );
                })}
              </div>
              <span className="hidden xl:inline text-[10px] font-mono text-[#6e7480]">
                Keys 1-4 · Space · H
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 rounded-2xl sm:rounded-full border border-white/10 bg-[#0c0c10]/78 backdrop-blur-xl px-2.5 py-1.5 shadow-[0_14px_36px_-14px_rgba(0,0,0,0.95)]">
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
                onClick={() => {
                  setCameraPreset("overview");
                  heroRef.current?.resetView();
                }}
                className="rounded-full p-1.5 text-[#9ca2ad] hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                aria-label="Reset view"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button type="button" title="Zoom out" onClick={() => heroRef.current?.zoomOut()} className="rounded-full p-1.5 text-[#9ca2ad] hover:bg-white/10 hover:text-white transition-colors cursor-pointer" aria-label="Zoom out">
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <button type="button" title="Zoom in" onClick={() => heroRef.current?.zoomIn()} className="rounded-full p-1.5 text-[#9ca2ad] hover:bg-white/10 hover:text-white transition-colors cursor-pointer" aria-label="Zoom in">
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Toggle rotation (Space)"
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
                title="Toggle high-RPM thermal heat test (H)"
                aria-pressed={surgeOn}
                onClick={() => setSurgeOn(heroRef.current?.toggleSurge() ?? !surgeOn)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                  surgeOn
                    ? "bg-[#c81e3a]/36 text-white border border-[#ff4d6d]/60 shadow-[0_0_20px_rgba(217,38,70,0.45)]"
                    : "text-[#9ca2ad] hover:bg-white/10"
                )}
              >
                <Flame className={cn("h-3 w-3", surgeOn && "text-[#ff8fa3]")} />
                <span>{surgeOn ? "Heat ON" : "RPM Heat"}</span>
              </button>
            </div>
          </motion.div>
        </div>

        {/* Right Sign In Card — Concentric Double-Bezel + Animated Cherry Scanline */}
        <div className="lg:col-span-5 xl:col-span-4 flex items-center justify-center lg:justify-end pointer-events-none">
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.55, delay: 0.08, ease: STUDIO_EASE }}
            className="pointer-events-auto w-full max-w-[400px] p-1.5 rounded-[26px] bg-white/[0.045] border border-white/[0.11] shadow-[0_38px_96px_-24px_rgba(0,0,0,0.96),inset_0_1px_0_rgba(255,255,255,0.08)]"
          >
            <div className="relative overflow-hidden rounded-[20px] border border-white/[0.09] bg-[#0b0b0f]/90 backdrop-blur-2xl p-6 sm:p-7 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] bg-white/[0.06] overflow-hidden"><div className="relative h-full w-full cherry-scanline" /></div>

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
                      <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Rahul Verma" required className="w-full rounded-xl border border-white/10 bg-[#14151a]/90 px-3.5 py-2.5 text-sm text-white placeholder:text-[#666b75] focus:border-[#d92646]/70 focus:outline-none focus:ring-2 focus:ring-[#d92646]/20 transition-colors" />
                    </label>
                    <label className="block space-y-1.5">
                      <span className="text-xs font-medium text-[#c5cad3]">Phone (optional)</span>
                      <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98100 00000" className="w-full rounded-xl border border-white/10 bg-[#14151a]/90 px-3.5 py-2.5 text-sm text-white placeholder:text-[#666b75] focus:border-[#d92646]/70 focus:outline-none focus:ring-2 focus:ring-[#d92646]/20 transition-colors" />
                    </label>
                  </>
                )}

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#c5cad3]">Email</span>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" required className="w-full rounded-xl border border-white/10 bg-[#14151a]/90 px-3.5 py-2.5 text-sm text-white placeholder:text-[#666b75] focus:border-[#d92646]/70 focus:outline-none focus:ring-2 focus:ring-[#d92646]/20 transition-colors" />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#c5cad3]">Password</span>
                  <div className="relative flex items-center">
                    <input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required className="w-full rounded-xl border border-white/10 bg-[#14151a]/90 px-3.5 py-2.5 pr-10 text-sm text-white placeholder:text-[#666b75] focus:border-[#d92646]/70 focus:outline-none focus:ring-2 focus:ring-[#d92646]/20 transition-colors" />
                    <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute right-3 text-[#8d929c] hover:text-white cursor-pointer transition-colors">
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </label>

                <button type="submit" disabled={submitting} className="group btn-cherry w-full mt-2 rounded-full py-2 pl-5 pr-2 text-sm font-semibold inline-flex items-center justify-between cursor-pointer disabled:opacity-60">
                  <span>{submitting ? "Signing in..." : mode === "login" ? "Sign in" : "Create account"}</span>
                  <span className="cta-icon-disc h-8 w-8"><ArrowRight className="h-4 w-4" /></span>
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
                        className="rounded-xl border border-white/[0.09] bg-[#131418]/80 px-3 py-2 text-left text-[11px] hover:border-[#d92646]/45 hover:bg-[#1b1316] transition-colors cursor-pointer truncate"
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
            </div>
          </motion.div>
        </div>
      </main>

      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-6 sm:px-10 py-3.5 text-[11px] text-[#727884] border-t border-white/[0.06]">
        <span>AutoPulse · Fleet &amp; Service OS</span>
        <span>3D Carbon-Ceramic Brake Assembly · Poly Haven HDRI (CC0)</span>
      </footer>
    </div>
  );
}