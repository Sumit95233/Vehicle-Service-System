export function FluidBackdrop() {
  return (
    <div className="no-print pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[var(--bg-canvas)]">
      {/* Flowing Liquid Aurora Blobs */}
      <div
        className="liquid-blob-a absolute -left-[15%] -top-[20%] h-[58vw] w-[58vw] max-h-[780px] max-w-[780px] rounded-full opacity-25 dark:opacity-35 blur-[110px]"
        style={{ background: "radial-gradient(circle at 40% 40%, #0d9488 0%, #06b6d4 45%, transparent 72%)" }}
      />
      <div
        className="liquid-blob-b absolute -right-[14%] top-[8%] h-[52vw] w-[52vw] max-h-[700px] max-w-[700px] rounded-full opacity-20 dark:opacity-30 blur-[120px]"
        style={{ background: "radial-gradient(circle at 60% 40%, #3b82f6 0%, #6366f1 42%, transparent 72%)" }}
      />
      <div
        className="liquid-blob-c absolute left-[24%] -bottom-[26%] h-[48vw] w-[48vw] max-h-[640px] max-w-[640px] rounded-full opacity-18 dark:opacity-28 blur-[120px]"
        style={{ background: "radial-gradient(circle at 50% 50%, #ec7d47 0%, #e11d48 38%, transparent 70%)" }}
      />
      {/* Ultra-subtle dot texture */}
      <div
        className="absolute inset-0 opacity-[0.04] dark:opacity-[0.08]"
        style={{
          backgroundImage: "radial-gradient(rgba(255,255,255,0.8) 1px, transparent 1px)",
          backgroundSize: "34px 34px",
        }}
      />
    </div>
  );
}
