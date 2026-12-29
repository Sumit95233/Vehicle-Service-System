export function FluidBackdrop() {
  return (
    <div className="no-print pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[var(--bg-canvas)]">
      {/* Unified Cyan → Emerald → Deep Indigo Liquid Aurora */}
      <div
        className="liquid-blob-a absolute -left-[15%] -top-[20%] h-[58vw] w-[58vw] max-h-[780px] max-w-[780px] rounded-full opacity-22 dark:opacity-32 blur-[110px]"
        style={{ background: "radial-gradient(circle at 40% 40%, #0d9488 0%, #06b6d4 45%, transparent 72%)" }}
      />
      <div
        className="liquid-blob-b absolute -right-[14%] top-[8%] h-[52vw] w-[52vw] max-h-[700px] max-w-[700px] rounded-full opacity-18 dark:opacity-28 blur-[120px]"
        style={{ background: "radial-gradient(circle at 60% 40%, #2563eb 0%, #4f46e5 42%, transparent 72%)" }}
      />
      <div
        className="liquid-blob-c absolute left-[24%] -bottom-[26%] h-[48vw] w-[48vw] max-h-[640px] max-w-[640px] rounded-full opacity-16 dark:opacity-24 blur-[120px]"
        style={{ background: "radial-gradient(circle at 50% 50%, #10b981 0%, #0ea5e9 40%, transparent 70%)" }}
      />
      {/* Ultra-subtle dot texture */}
      <div
        className="absolute inset-0 opacity-[0.04] dark:opacity-[0.07]"
        style={{
          backgroundImage: "radial-gradient(rgba(255,255,255,0.8) 1px, transparent 1px)",
          backgroundSize: "34px 34px",
        }}
      />
    </div>
  );
}
