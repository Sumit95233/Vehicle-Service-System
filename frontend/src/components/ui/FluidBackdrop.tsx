export function FluidBackdrop() {
  return (
    <>
      <div className="no-print pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[var(--bg-canvas)]">
        <div
          className="liquid-blob-a absolute -left-[16%] -top-[22%] h-[58vw] w-[58vw] max-h-[760px] max-w-[760px] rounded-full opacity-14 dark:opacity-26 blur-[125px]"
          style={{ background: "radial-gradient(circle at 42% 42%, #8f1328 0%, #4f0b17 48%, transparent 74%)" }}
        />
        <div
          className="liquid-blob-b absolute -right-[14%] top-[10%] h-[54vw] w-[54vw] max-h-[720px] max-w-[720px] rounded-full opacity-18 dark:opacity-30 blur-[130px]"
          style={{ background: "radial-gradient(circle at 58% 42%, #3a3e47 0%, #1d1f25 46%, transparent 74%)" }}
        />
        <div
          className="liquid-blob-c absolute left-[28%] -bottom-[28%] h-[48vw] w-[48vw] max-h-[640px] max-w-[640px] rounded-full opacity-10 dark:opacity-20 blur-[130px]"
          style={{ background: "radial-gradient(circle at 50% 50%, #525761 0%, #1f1215 48%, transparent 72%)" }}
        />
        <div
          className="absolute inset-0 opacity-[0.03] dark:opacity-[0.048]"
          style={{
            backgroundImage: "radial-gradient(rgba(220,224,232,0.85) 1px, transparent 1px)",
            backgroundSize: "34px 34px",
          }}
        />
      </div>
      <div className="grain-overlay no-print" aria-hidden="true" />
    </>
  );
}