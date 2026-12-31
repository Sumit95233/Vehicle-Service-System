import { useRef, useState, type MouseEvent, type ReactNode } from "react";
import { cn } from "../../lib/format";

export function TiltCard3D({
  children,
  className,
  maxTilt = 6,
  glowColor = "rgba(217, 38, 70, 0.16)",
}: {
  children: ReactNode;
  className?: string;
  maxTilt?: number;
  glowColor?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [transform, setTransform] = useState("perspective(900px) rotateX(0deg) rotateY(0deg)");
  const [glow, setGlow] = useState<{ x: number; y: number; active: boolean }>({ x: 50, y: 50, active: false });

  const reducedMotion = () =>
    typeof window !== "undefined" && (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);

  const onMove = (e: MouseEvent<HTMLDivElement>) => {
    if (reducedMotion()) return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * maxTilt * 2;
    const ry = (px - 0.5) * maxTilt * 2;
    setTransform(`perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateZ(3px)`);
    setGlow({ x: px * 100, y: py * 100, active: true });
  };

  const onLeave = () => {
    setTransform("perspective(900px) rotateX(0deg) rotateY(0deg) translateZ(0px)");
    setGlow((g) => ({ ...g, active: false }));
  };

  return (
    <div
      ref={ref}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      style={{ transform, transformStyle: "preserve-3d" }}
      className={cn("relative transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] will-change-transform", className)}
    >
      <div
        className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300 z-10"
        style={{
          opacity: glow.active ? 1 : 0,
          background: `radial-gradient(280px circle at ${glow.x}% ${glow.y}%, ${glowColor}, transparent 66%)`,
        }}
      />
      {children}
    </div>
  );
}