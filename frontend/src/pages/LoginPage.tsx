import { lazy, Suspense, useEffect, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight, Box, Camera, ChevronLeft, ChevronRight, Eye, EyeOff,
  Film, Gauge, MoveHorizontal, Pause, Play, RotateCcw, RotateCw,
  ScanLine, Sun, ZoomIn, ZoomOut,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../lib/api";
import { cn, humanizeStatus } from "../lib/format";
import { getPaintsForVariant, type CarModelVariant, type CarShowcaseHandle } from "../components/three/CarShowcase3D";
import { RealCarShowcase, type RealCarSlide } from "../components/showcase/RealCarShowcase";
import type { DemoAccount } from "../types";

const CarShowcase3D = lazy(() =>
  import("../components/three/CarShowcase3D").then((m) => ({ default: m.CarShowcase3D }))
);

type StageMode = "3d" | "photos" | "film";

const PHOTO_SLIDES: RealCarSlide[] = [
  { id: "porsche_gt2rs", label: "Porsche 911 GT2 RS", spec: "Showroom · Clubsport", src: "/images/cars/porsche-gt2rs.jpg", objectPosition: "36% 58%", toneLowKey: "brightness(0.84) saturate(0.82) contrast(1.06)", toneStudio: "brightness(0.96) saturate(0.92) contrast(1.03)" },
  { id: "bmw_m4", label: "BMW M4 Competition", spec: "G82 · Toronto Red", src: "/images/cars/bmw-m4.jpg", objectPosition: "28% 58%", toneLowKey: "brightness(0.72) saturate(0.74) contrast(1.08)", toneStudio: "brightness(0.88) saturate(0.88) contrast(1.04)" },
  { id: "mercedes_cls", label: "Mercedes-Benz Studio", spec: "Low-key · Silhouette", src: "/images/cars/mercedes-studio.jpg", objectPosition: "38% 56%", toneLowKey: "brightness(0.86) saturate(0.80) contrast(1.06)", toneStudio: "brightness(1.0) saturate(0.90) contrast(1.02)" },
];

const FILM_SLIDE: RealCarSlide = {
  id: "garage_film", label: "Underground Garage Film", spec: "Real Footage · Scrub",
  src: "/images/cars/bmw-m4.jpg", videoSrc: "/videos/garage-reveal.mp4", videoStartSec: 6.2,
  objectPosition: "56% 58%", toneLowKey: "brightness(0.86) saturate(0.86) contrast(1.08)", toneStudio: "brightness(1.02) saturate(0.96) contrast(1.04)",
};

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

  const [stageMode, setStageMode] = useState<StageMode>("3d");
  const [modelVariant, setModelVariant] = useState<CarModelVariant>("ferrari");
  const [selectedPaint, setSelectedPaint] = useState("rosso_corsa");
  const [orbitOn, setOrbitOn] = useState(true);
  const [scanOn, setScanOn] = useState(false);

  const [slideIdx, setSlideIdx] = useState(0);
  const [motionOn, setMotionOn] = useState(true);
  const [lowKeyTone, setLowKeyTone] = useState(true);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const [scrubAngle, setScrubAngle] = useState<number | null>(null);

  const paints = getPaintsForVariant(modelVariant);
  const activePaintObj = paints.find((p) => p.id === selectedPaint) || paints[0];

  function switchVariant(next: CarModelVariant) {
    setModelVariant(next);
    setSelectedPaint(next === "ferrari" ? "rosso_corsa" : "iom_green");
    setScanOn(false);
  }

  useEffect(() => { api.get<DemoAccount[]>("/auth/demo-accounts").then(setDemoAccounts).catch(() => setDemoAccounts([])); }, []);
  useEffect(() => { PHOTO_SLIDES.forEach((s) => { const img = new Image(); img.src = s.src; }); }, []);
  useEffect(() => {
    if (stageMode !== "photos" || !motionOn) return;
    const t = window.setInterval(() => setSlideIdx((p) => (p + 1) % PHOTO_SLIDES.length), 9000);
    return () => window.clearInterval(t);
  }, [motionOn, stageMode]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (stageMode !== "photos") return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowLeft") setSlideIdx((p) => (p - 1 + PHOTO_SLIDES.length) % PHOTO_SLIDES.length);
      else if (e.key === "ArrowRight") setSlideIdx((p) => (p + 1) % PHOTO_SLIDES.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stageMode]);

  function handleMouseMove(e: MouseEvent<HTMLDivElement>) {
    if (stageMode !== "photos" || !motionOn) return;
    setParallax({ x: -(e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 14, y: -(e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 8 });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault(); setSubmitting(true);
    try {
      if (mode === "login") { await login(email, password); notify("Signed in."); }
      else { await register({ full_name: fullName, email, phone: phone || undefined, password }); notify("Account created."); }
      navigate("/");
    } catch (err) { notify(err instanceof Error ? err.message : "Authentication failed", "error"); }
    finally { setSubmitting(false); }
  }

  async function quickLogin(acc: DemoAccount) {
    setEmail(acc.email); setPassword(acc.password); setSubmitting(true);
    try { await login(acc.email, acc.password); notify(`Signed in as ${acc.name}.`); navigate("/"); }
    catch (err) { notify(err instanceof Error ? err.message : "Sign in failed", "error"); }
    finally { setSubmitting(false); }
  }

  const activePhotoSlide = stageMode === "film" ? FILM_SLIDE : PHOTO_SLIDES[slideIdx];

  return (
    <div onMouseMove={handleMouseMove} onMouseLeave={() => setParallax({ x: 0, y: 0 })} className="relative min-h-screen w-full overflow-x-clip bg-[#080a0e] text-white flex flex-col justify-between">
      {stageMode === "3d" ? (
        <Suspense fallback={<div className="fixed inset-0 bg-[#080a0e]" />}>
          <CarShowcase3D ref={showcaseRef} className="fixed inset-0 w-full h-full z-0" modelVariant={modelVariant} defaultPaletteId={modelVariant === "ferrari" ? "rosso_corsa" : "iom_green"} showroomMode showHud={false} showControls={false} />
        </Suspense>
      ) : (
        <RealCarShowcase slide={activePhotoSlide} motionOn={motionOn} lowKeyTone={lowKeyTone} parallax={parallax} onScrubAngle={setScrubAngle} />
      )}

      <div className="pointer-events-none fixed inset-0 z-[1] bg-gradient-to-r from-[#07090d]/42 via-transparent to-[#07090d]/74" />
      <div className="pointer-events-none fixed inset-x-0 top-0 h-28 z-[1] bg-gradient-to-b from-[#07090d]/60 to-transparent" />
      <div className="pointer-events-none fixed inset-x-0 bottom-0 h-32 z-[1] bg-gradient-to-t from-[#07090d]/72 to-transparent" />

      <header className="relative z-20 flex flex-wrap items-center justify-between gap-3 px-6 sm:px-9 pt-5 sm:pt-6 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-slate-950 shadow-sm">
            <Gauge className="h-4.5 w-4.5" strokeWidth={2.2} />
          </div>
          <div className="leading-none">
            <p className="font-[var(--font-display)] text-[15px] font-semibold tracking-tight text-white">AutoPulse</p>
            <p className="mt-0.5 text-[10px] tracking-wide text-slate-300/80">Vehicle Service System</p>
          </div>
        </div>
        <div className="pointer-events-auto flex items-center gap-2">
          {stageMode === "film" && (
            <div className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#080b10]/78 backdrop-blur-xl px-3 py-1.5 text-[11px] font-mono text-slate-100 shadow-lg">
              <MoveHorizontal className="h-3.5 w-3.5 text-emerald-400" />
              <span>{scrubAngle !== null ? `Scrub · ${scrubAngle}°` : "Drag horizontally to scrub"}</span>
            </div>
          )}
          <div className="inline-flex items-center rounded-full border border-white/14 bg-[#080b10]/78 backdrop-blur-xl p-1 shadow-lg" role="tablist" aria-label="Showroom mode">
            <button type="button" role="tab" aria-selected={stageMode === "3d"} onClick={() => setStageMode("3d")} className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium transition-colors cursor-pointer", stageMode === "3d" ? "bg-white text-slate-950" : "text-slate-300 hover:text-white")}><Box className="h-3.5 w-3.5" /> 360° 3D</button>
            <button type="button" role="tab" aria-selected={stageMode === "photos"} onClick={() => setStageMode("photos")} className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium transition-colors cursor-pointer", stageMode === "photos" ? "bg-white text-slate-950" : "text-slate-300 hover:text-white")}><Camera className="h-3.5 w-3.5" /> Real Photos</button>
            <button type="button" role="tab" aria-selected={stageMode === "film"} onClick={() => setStageMode("film")} className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium transition-colors cursor-pointer", stageMode === "film" ? "bg-white text-slate-950" : "text-slate-300 hover:text-white")}><Film className="h-3.5 w-3.5" /> Film</button>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 grid lg:grid-cols-12 items-stretch gap-6 px-6 sm:px-9 py-4 pointer-events-none">
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col justify-between min-h-[210px] sm:min-h-[280px] lg:min-h-0">
          <div className="pt-2 lg:pt-6 max-w-md">
            <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl font-semibold tracking-tight text-white/95 drop-shadow-[0_2px_18px_rgba(0,0,0,0.85)]">Fleet &amp; workshop portal.</h1>
            <p className="mt-1.5 text-xs sm:text-[13px] text-slate-200/85 drop-shadow-[0_1px_10px_rgba(0,0,0,0.9)]">
              {stageMode === "3d" ? "Drag anywhere to rotate 360° smoothly at 60fps — switch cars, paints, or zoom right in." : "Jobs, bays, inventory, and GST billing — unified in one workspace."}
            </p>
          </div>

          {stageMode === "3d" ? (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="pointer-events-auto self-start mt-4 lg:mt-0 flex flex-wrap items-center gap-1.5 rounded-2xl sm:rounded-full border border-white/12 bg-[#080b10]/74 backdrop-blur-xl px-2.5 py-1.5 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.85)]">
              <div className="inline-flex items-center rounded-full bg-white/[0.06] p-0.5">
                <button type="button" onClick={() => switchVariant("ferrari")} className={cn("rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap", modelVariant === "ferrari" ? "bg-white text-slate-950" : "text-slate-300 hover:text-white")}>Ferrari 458</button>
                <button type="button" onClick={() => switchVariant("bmw")} className={cn("rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap", modelVariant === "bmw" ? "bg-white text-slate-950" : "text-slate-300 hover:text-white")}>BMW M4</button>
              </div>
              <span className="hidden sm:inline-block h-3.5 w-px bg-white/14 mx-0.5" />
              <div className="flex items-center gap-1.5 pr-1" aria-label="Vehicle paint">
                {paints.map((pt) => (
                  <button key={pt.id} type="button" title={pt.label} onClick={() => { setSelectedPaint(pt.id); showcaseRef.current?.setPaintById(pt.id); }} className={cn("h-3.5 w-3.5 rounded-full border transition-transform cursor-pointer", selectedPaint === pt.id ? "border-white scale-120 ring-2 ring-white/25" : "border-white/30 hover:scale-110")} style={{ background: pt.swatch }} />
                ))}
                <span className="hidden xl:inline pl-1 text-[11px] text-slate-300 whitespace-nowrap">{activePaintObj.label}</span>
              </div>
              <span className="hidden sm:inline-block h-3.5 w-px bg-white/14 mx-0.5" />
              <button type="button" title="Reset view" onClick={() => showcaseRef.current?.resetView()} className="rounded-full p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer" aria-label="Reset view"><RotateCcw className="h-3.5 w-3.5" /></button>
              <button type="button" title="Zoom out" onClick={() => showcaseRef.current?.zoomOut()} className="rounded-full p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer" aria-label="Zoom out"><ZoomOut className="h-3.5 w-3.5" /></button>
              <button type="button" title="Zoom in" onClick={() => showcaseRef.current?.zoomIn()} className="rounded-full p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer" aria-label="Zoom in"><ZoomIn className="h-3.5 w-3.5" /></button>
              <button type="button" title="Toggle 360° rotation" onClick={() => setOrbitOn(showcaseRef.current?.toggleOrbit() ?? !orbitOn)} className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer", orbitOn ? "bg-white/14 text-white" : "text-slate-300 hover:bg-white/10")}><RotateCw className={cn("h-3 w-3", orbitOn && "animate-spin")} style={{ animationDuration: "12s" }} /><span>360°</span></button>
              <button type="button" title="Toggle diagnostic scan" onClick={() => setScanOn(showcaseRef.current?.toggleScan() ?? !scanOn)} className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer", scanOn ? "bg-sky-500/25 text-sky-200" : "text-slate-300 hover:bg-white/10")}><ScanLine className="h-3 w-3" /><span>Scan</span></button>
            </motion.div>
          ) : (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="pointer-events-auto self-start mt-4 lg:mt-0 flex flex-wrap items-center gap-1.5 rounded-2xl sm:rounded-full border border-white/12 bg-[#080b10]/74 backdrop-blur-xl px-2.5 py-1.5 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.85)]">
              {stageMode === "photos" && (
                <>
                  <button type="button" onClick={() => setSlideIdx((p) => (p - 1 + PHOTO_SLIDES.length) % PHOTO_SLIDES.length)} aria-label="Previous vehicle" className="rounded-full p-1 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"><ChevronLeft className="h-3.5 w-3.5" /></button>
                  <div className="flex items-center gap-1" role="tablist" aria-label="Showroom vehicle">
                    {PHOTO_SLIDES.map((s, idx) => (
                      <button key={s.id} type="button" role="tab" aria-selected={idx === slideIdx} onClick={() => setSlideIdx(idx)} title={s.label} className={cn("h-1.5 rounded-full transition-all duration-300 cursor-pointer", idx === slideIdx ? "w-5 bg-white" : "w-1.5 bg-white/35 hover:bg-white/60")} />
                    ))}
                  </div>
                  <button type="button" onClick={() => setSlideIdx((p) => (p + 1) % PHOTO_SLIDES.length)} aria-label="Next vehicle" className="rounded-full p-1 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"><ChevronRight className="h-3.5 w-3.5" /></button>
                  <span className="hidden sm:inline-block h-3.5 w-px bg-white/14 mx-0.5" />
                </>
              )}
              <div className="flex items-center gap-1.5 px-1 leading-tight">
                {stageMode === "film" && <Film className="h-3 w-3 text-emerald-400 shrink-0" />}
                <span className="text-[11px] font-medium text-white whitespace-nowrap">{activePhotoSlide.label}</span>
                <span className="hidden xl:inline text-[10px] text-slate-400 whitespace-nowrap">{activePhotoSlide.spec}</span>
              </div>
              <span className="hidden sm:inline-block h-3.5 w-px bg-white/14 mx-0.5" />
              <button type="button" onClick={() => setLowKeyTone((v) => !v)} className={cn("inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer", lowKeyTone ? "text-slate-300 hover:bg-white/10" : "bg-white/14 text-white")}><Sun className="h-3 w-3" /><span>{lowKeyTone ? "Low-key" : "Studio"}</span></button>
              <button type="button" onClick={() => setMotionOn((v) => !v)} className={cn("inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer", motionOn ? "bg-white/14 text-white" : "text-slate-300 hover:bg-white/10")}>{motionOn ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}<span>{motionOn ? "Auto" : "Paused"}</span></button>
            </motion.div>
          )}
        </div>

        <div className="lg:col-span-5 xl:col-span-4 flex items-center justify-center lg:justify-end pointer-events-none">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="pointer-events-auto w-full max-w-[380px] rounded-2xl border border-white/12 bg-[#090c11]/82 backdrop-blur-2xl p-6 sm:p-7 shadow-[0_24px_64px_-20px_rgba(0,0,0,0.92),inset_0_1px_0_rgba(255,255,255,0.08)]">
            <div>
              <h2 className="font-[var(--font-display)] text-2xl font-semibold tracking-tight text-white">{mode === "login" ? "Sign in" : "Create account"}</h2>
              <p className="mt-1 text-xs text-slate-400">{mode === "login" ? "Enter your credentials to continue." : "Register a vehicle owner account."}</p>
            </div>
            <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
              {mode === "register" && (
                <>
                  <label className="block space-y-1.5"><span className="text-xs font-medium text-slate-300">Full name</span><input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Rahul Verma" required className="w-full rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-white/35 focus:outline-none focus:ring-2 focus:ring-white/10 transition-colors" /></label>
                  <label className="block space-y-1.5"><span className="text-xs font-medium text-slate-300">Phone (optional)</span><input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98100 00000" className="w-full rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-white/35 focus:outline-none focus:ring-2 focus:ring-white/10 transition-colors" /></label>
                </>
              )}
              <label className="block space-y-1.5"><span className="text-xs font-medium text-slate-300">Email</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" required className="w-full rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-white/35 focus:outline-none focus:ring-2 focus:ring-white/10 transition-colors" /></label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Password</span>
                <div className="relative flex items-center">
                  <input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required className="w-full rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2.5 pr-10 text-sm text-white placeholder:text-slate-500 focus:border-white/35 focus:outline-none focus:ring-2 focus:ring-white/10 transition-colors" />
                  <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute right-3 text-slate-400 hover:text-white cursor-pointer transition-colors">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
                </div>
              </label>
              <button type="submit" disabled={submitting} className="w-full mt-1 rounded-xl bg-white py-2.5 px-4 text-sm font-semibold text-slate-950 hover:bg-slate-200 active:scale-[0.99] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-all">{submitting ? "Signing in..." : mode === "login" ? "Sign in" : "Create account"}<ArrowRight className="h-4 w-4" /></button>
            </form>
            {mode === "login" && demoAccounts.length > 0 && (
              <div className="mt-5 space-y-2.5">
                <div className="flex items-center gap-3 text-[11px] text-slate-400"><span className="h-px flex-1 bg-white/12" />Demo accounts<span className="h-px flex-1 bg-white/12" /></div>
                <div className="grid grid-cols-2 gap-2">
                  {demoAccounts.map((acc) => (
                    <button key={acc.email} type="button" disabled={submitting} onClick={() => quickLogin(acc)} className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-2 text-left text-[11px] hover:border-white/25 hover:bg-white/[0.09] transition-colors cursor-pointer truncate">
                      <span className="font-semibold text-white">{humanizeStatus(acc.role)}</span>
                      <span className="block text-[10px] text-slate-400 truncate">{acc.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <p className="mt-5 text-center text-xs text-slate-400">
              {mode === "login" ? (<>New customer? <button type="button" onClick={() => setMode("register")} className="text-white font-medium hover:underline cursor-pointer">Create account</button></>) : (<>Already have an account? <button type="button" onClick={() => setMode("login")} className="text-white font-medium hover:underline cursor-pointer">Sign in</button></>)}
            </p>
          </motion.div>
        </div>
      </main>

      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-6 sm:px-9 py-3.5 text-[11px] text-slate-400/80 border-t border-white/[0.07]">
        <span>AutoPulse · Vehicle Service System</span>
        <span>{stageMode === "3d" ? "Ferrari 458: vicent091036 (CC BY 4.0) · BMW G82 M4: heynic / vecarz (CC BY 4.0) · HDRI: Poly Haven (CC0)" : "Photography: Unsplash (Free License) · Film: Mixkit (Free License)"}</span>
      </footer>
    </div>
  );
}