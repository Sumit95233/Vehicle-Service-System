import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Gauge, ShieldCheck, ArrowRight, Database, Layers, Zap } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../lib/api";
import { humanizeStatus } from "../lib/format";
import { Button, Field, Input } from "../components/ui/FormControls";
import { LicensePlate } from "../components/ui/LicensePlate";
import type { DemoAccount } from "../types";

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
    <div className="min-h-screen grid lg:grid-cols-12">
      <div className="hidden lg:flex lg:col-span-6 relative overflow-hidden flex-col justify-between p-12 border-r border-[var(--border-color)] bg-[#080c14] text-slate-100 blueprint-grid">
        <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-orange-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -right-20 bottom-10 h-72 w-72 rounded-full bg-sky-500/15 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#f08a56] to-[#c94f1c] text-white shadow-lg shadow-orange-500/25">
            <Gauge className="h-5 w-5" />
          </div>
          <div>
            <p className="font-[var(--font-display)] text-lg font-bold tracking-tight">AutoPulse</p>
            <p className="text-[10px] uppercase tracking-[0.2em] text-slate-400">Multi-DB Fleet &amp; Service OS</p>
          </div>
        </div>

        <div className="relative max-w-lg space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-orange-500/30 bg-orange-500/10 px-3 py-1 text-xs font-medium text-orange-300">
            <ShieldCheck className="h-3.5 w-3.5" /> 5 Isolated Domain Databases · WAL Mode
          </div>
          <h1 className="font-[var(--font-display)] text-4xl font-bold leading-[1.1] tracking-tight">
            Precision workshop ops without bottlenecks.
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Every domain runs on its own tuned database — keeping identity, fleet telemetry, live bays &amp; inventory,
            GST billing, and audit logs isolated for ultra-smooth concurrent operations.
          </p>

          <div className="rounded-2xl border border-white/10 bg-[#0f1624]/85 backdrop-blur-xl p-4 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <LicensePlate plate="HR-26-DQ-9045" size="sm" />
                <span className="text-xs font-medium text-slate-300">Tata Harrier</span>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-400"><span className="live-dot" /> BAY-01 Live</span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {["identity", "fleet", "workshop", "billing", "telemetry"].map((name) => (
                <div key={name} className="rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1.5 text-center">
                  <Database className="h-3 w-3 mx-auto text-orange-400 mb-0.5" />
                  <p className="font-mono text-[9px] text-slate-300 truncate">{name}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-2 border-t border-white/10">
            <div><p className="flex items-center gap-1.5 text-sm font-semibold text-white"><Database className="h-3.5 w-3.5 text-orange-400" /> 5 DB Shards</p><p className="text-xs text-slate-400 mt-0.5">Domain isolated</p></div>
            <div><p className="flex items-center gap-1.5 text-sm font-semibold text-white"><Layers className="h-3.5 w-3.5 text-sky-400" /> 18% GST</p><p className="text-xs text-slate-400 mt-0.5">CGST + SGST ready</p></div>
            <div><p className="flex items-center gap-1.5 text-sm font-semibold text-white"><Zap className="h-3.5 w-3.5 text-emerald-400" /> Real-time</p><p className="text-xs text-slate-400 mt-0.5">Kanban + bays sync</p></div>
          </div>
        </div>

        <p className="relative text-xs text-slate-500">AutoPulse Motors &amp; Service Center · v2.0 Multi-DB Architecture</p>
      </div>

      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md space-y-6 animate-fade-up">
          <div className="lg:hidden flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#f08a56] to-[#c94f1c] text-white"><Gauge className="h-5 w-5" /></div>
            <span className="font-[var(--font-display)] text-xl font-bold">AutoPulse</span>
          </div>

          <div>
            <h2 className="font-[var(--font-display)] text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              {mode === "login" ? "Sign in to workspace" : "Create customer account"}
            </h2>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              {mode === "login" ? "Use your credentials or jump in with a demo role below." : "Track your vehicle service history and GST invoices."}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="surface-card p-6 space-y-4">
            {mode === "register" && (
              <>
                <Field label="Full Name"><Input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Priya Nair" required /></Field>
                <Field label="Phone"><Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98201 55412" /></Field>
              </>
            )}
            <Field label="Email Address"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
            <Field label="Password"><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></Field>
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? "Signing in..." : mode === "login" ? "Sign In" : "Create Account"}
              <ArrowRight className="h-4 w-4" />
            </Button>
            <p className="text-center text-xs text-[var(--text-muted)]">
              {mode === "login" ? (
                <>New vehicle owner? <button type="button" onClick={() => setMode("register")} className="text-[var(--accent)] hover:underline cursor-pointer">Register here</button></>
              ) : (
                <>Already registered? <button type="button" onClick={() => setMode("login")} className="text-[var(--accent)] hover:underline cursor-pointer">Sign in</button></>
              )}
            </p>
          </form>

          {mode === "login" && demoAccounts.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">Quick Demo Roles (Password@123)</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {demoAccounts.map((acc) => (
                  <button key={acc.email} type="button" disabled={submitting} onClick={() => quickLogin(acc)} className="surface-card p-3.5 text-left hover:border-[var(--accent)] hover:-translate-y-0.5 transition-all cursor-pointer">
                    <p className="text-[10px] font-bold text-[var(--accent)] uppercase tracking-wider">{humanizeStatus(acc.role)}</p>
                    <p className="text-sm font-semibold text-[var(--text-primary)] mt-0.5">{acc.name}</p>
                    <p className="text-[11px] text-[var(--text-muted)] line-clamp-1 mt-0.5">{acc.hint}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
