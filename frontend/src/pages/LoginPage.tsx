import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Gauge, ShieldCheck, ArrowRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../lib/api";
import { humanizeStatus } from "../lib/format";
import { Button, Field, Input } from "../components/ui/FormControls";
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
    <div className="min-h-screen grid lg:grid-cols-12 bg-[var(--bg-canvas)]">
      {/* Left Hero Panel */}
      <div className="hidden lg:flex lg:col-span-6 flex-col justify-between p-12 border-r border-[var(--border-color)] bg-gradient-to-br from-[#0e1420] via-[#11192a] to-[#1a1210] text-slate-100">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#d96230] text-white">
            <Gauge className="h-5 w-5" />
          </div>
          <div>
            <p className="font-[var(--font-display)] text-lg font-bold tracking-tight">AutoPulse</p>
            <p className="text-[11px] uppercase tracking-widest text-slate-400">Vehicle Service & Fleet OS</p>
          </div>
        </div>

        <div className="max-w-lg space-y-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-orange-500/30 bg-orange-500/10 px-3 py-1 text-xs font-medium text-orange-300">
            <ShieldCheck className="h-3.5 w-3.5" /> Role-based Workshop Command Center
          </span>
          <h1 className="font-[var(--font-display)] text-4xl font-bold leading-tight tracking-tight">
            Run every bay, job card, spare part &amp; GST invoice in one place.
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Built for modern automotive service centers and commercial fleets — track odometer trends, enforce job-card
            state machines, auto-deduct spare parts inventory, and generate print-ready GST invoices effortlessly.
          </p>
          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-white/10">
            <div>
              <p className="font-[var(--font-display)] text-2xl font-bold text-white tabular-nums">6</p>
              <p className="text-xs text-slate-400">Live Service Bays</p>
            </div>
            <div>
              <p className="font-[var(--font-display)] text-2xl font-bold text-white tabular-nums">18%</p>
              <p className="text-xs text-slate-400">CGST + SGST Ready</p>
            </div>
            <div>
              <p className="font-[var(--font-display)] text-2xl font-bold text-white tabular-nums">4</p>
              <p className="text-xs text-slate-400">RBAC Access Roles</p>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-500">AutoPulse Motors &amp; Service Center · FastAPI + React + TypeScript</p>
      </div>

      {/* Right Auth Form */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent)] text-white">
              <Gauge className="h-5 w-5" />
            </div>
            <span className="font-[var(--font-display)] text-xl font-bold">AutoPulse</span>
          </div>

          <div>
            <h2 className="font-[var(--font-display)] text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              {mode === "login" ? "Sign in to workspace" : "Create customer account"}
            </h2>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              {mode === "login" ? "Enter your credentials or pick a demo role below." : "Track your vehicle service history and GST invoices."}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="surface-card p-6 space-y-4">
            {mode === "register" && (
              <>
                <Field label="Full Name">
                  <Input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Priya Nair" required />
                </Field>
                <Field label="Phone">
                  <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98201 55412" />
                </Field>
              </>
            )}
            <Field label="Email Address">
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@autopulse.in" required />
            </Field>
            <Field label="Password">
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required />
            </Field>
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? "Please wait..." : mode === "login" ? "Sign In" : "Create Account"}
              <ArrowRight className="h-4 w-4" />
            </Button>
            <div className="text-center text-xs text-[var(--text-muted)]">
              {mode === "login" ? (
                <>
                  New vehicle owner?{" "}
                  <button type="button" onClick={() => setMode("register")} className="text-[var(--accent)] hover:underline cursor-pointer">
                    Register here
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{" "}
                  <button type="button" onClick={() => setMode("login")} className="text-[var(--accent)] hover:underline cursor-pointer">
                    Sign in
                  </button>
                </>
              )}
            </div>
          </form>

          {mode === "login" && demoAccounts.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Quick Demo Access (Password@123)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {demoAccounts.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={submitting}
                    onClick={() => quickLogin(acc)}
                    className="surface-card p-3 text-left hover:border-[var(--accent)] transition-colors cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-[var(--accent)] uppercase tracking-wider">{humanizeStatus(acc.role)}</p>
                    <p className="text-sm font-medium text-[var(--text-primary)] mt-0.5">{acc.name}</p>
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
