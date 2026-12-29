import { Component, type ErrorInfo, type ReactNode } from "react";
import { Loader2, AlertTriangle } from "lucide-react";
import { Button } from "./FormControls";

export function LoadingSpinner({ label = "Loading..." }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-[var(--text-muted)] gap-2.5">
      <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || "Unexpected rendering error" };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("UI ErrorBoundary caught:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
          <div className="surface-card max-w-md w-full p-6 text-center space-y-3">
            <AlertTriangle className="h-8 w-8 mx-auto text-rose-400" />
            <h1 className="font-[var(--font-display)] text-lg font-semibold">Something went wrong</h1>
            <p className="text-sm text-[var(--text-muted)]">{this.state.message}</p>
            <Button onClick={() => window.location.reload()}>Reload App</Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
