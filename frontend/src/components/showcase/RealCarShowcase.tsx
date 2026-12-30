import { useEffect, useRef, useState, type PointerEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MoveHorizontal } from "lucide-react";

export interface RealCarSlide {
  id: string;
  label: string;
  spec: string;
  src: string;
  /** Optional local MP4/WebM orbit or reveal clip (e.g., Veo 360° export or real garage film). */
  videoSrc?: string;
  /** Optional start offset in seconds for looping reveal clips. */
  videoStartSec?: number;
  objectPosition: string;
  toneLowKey: string;
  toneStudio: string;
}

export function RealCarShowcase({
  slide,
  motionOn,
  lowKeyTone,
  parallax,
}: {
  slide: RealCarSlide;
  motionOn: boolean;
  lowKeyTone: boolean;
  parallax: { x: number; y: number };
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const dragState = useRef<{ active: boolean; startX: number; startTime: number; duration: number }>({
    active: false,
    startX: 0,
    startTime: 0,
    duration: 0,
  });
  const [scrubAngle, setScrubAngle] = useState<number | null>(null);

  // Sync play / pause with Auto / Paused button
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !slide.videoSrc) return;
    if (motionOn && !dragState.current.active) {
      void vid.play().catch(() => {});
    } else {
      vid.pause();
    }
  }, [motionOn, slide.videoSrc, slide.id]);

  function handlePointerDown(e: PointerEvent<HTMLDivElement>) {
    const vid = videoRef.current;
    if (!slide.videoSrc || !vid || !vid.duration || Number.isNaN(vid.duration)) return;
    dragState.current = {
      active: true,
      startX: e.clientX,
      startTime: vid.currentTime,
      duration: vid.duration,
    };
    vid.pause();
    e.currentTarget.setPointerCapture(e.pointerId);
    setScrubAngle(Math.round((vid.currentTime / vid.duration) * 360));
  }

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    const vid = videoRef.current;
    if (!dragState.current.active || !vid || !dragState.current.duration) return;
    const dx = e.clientX - dragState.current.startX;
    const deltaRatio = dx / Math.max(window.innerWidth * 0.65, 360);
    const wrapped = ((dragState.current.startTime + deltaRatio * dragState.current.duration) % dragState.current.duration + dragState.current.duration) % dragState.current.duration;
    vid.currentTime = wrapped;
    setScrubAngle(Math.round((wrapped / dragState.current.duration) * 360));
  }

  function handlePointerUp(e: PointerEvent<HTMLDivElement>) {
    if (!dragState.current.active) return;
    dragState.current.active = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setScrubAngle(null);
    if (motionOn && videoRef.current) {
      void videoRef.current.play().catch(() => {});
    }
  }

  const filterValue = lowKeyTone ? slide.toneLowKey : slide.toneStudio;

  return (
    <div
      className={slide.videoSrc ? "fixed inset-0 z-0 overflow-hidden bg-[#07090d] cursor-grab active:cursor-grabbing" : "pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#07090d]"}
      onPointerDown={slide.videoSrc ? handlePointerDown : undefined}
      onPointerMove={slide.videoSrc ? handlePointerMove : undefined}
      onPointerUp={slide.videoSrc ? handlePointerUp : undefined}
      onPointerCancel={slide.videoSrc ? handlePointerUp : undefined}
    >
      <AnimatePresence mode="sync">
        <motion.div
          key={slide.id}
          initial={{ opacity: 0, scale: 1.04 }}
          animate={{
            opacity: 1,
            scale: slide.videoSrc ? 1.01 : motionOn ? 1.07 : 1.02,
            x: slide.videoSrc ? 0 : motionOn ? parallax.x : 0,
            y: slide.videoSrc ? 0 : motionOn ? parallax.y : 0,
          }}
          exit={{ opacity: 0 }}
          transition={{
            opacity: { duration: 0.6, ease: [0.22, 1, 0.36, 1] },
            scale: { duration: slide.videoSrc ? 0.5 : motionOn ? 14 : 0.6, ease: "easeOut" },
            x: { type: "spring", stiffness: 55, damping: 18 },
            y: { type: "spring", stiffness: 55, damping: 18 },
          }}
          className="absolute inset-[-18px]"
        >
          {slide.videoSrc ? (
            <video
              ref={videoRef}
              src={slide.videoSrc}
              poster={slide.src}
              autoPlay={motionOn}
              muted
              loop
              playsInline
              preload="auto"
              onLoadedMetadata={(e) => {
                if (slide.videoStartSec && e.currentTarget.duration > slide.videoStartSec) {
                  e.currentTarget.currentTime = slide.videoStartSec;
                }
              }}
              className="h-full w-full object-cover select-none transition-[filter] duration-500"
              style={{
                objectPosition: slide.objectPosition,
                filter: filterValue,
              }}
            />
          ) : (
            <img
              src={slide.src}
              alt={slide.label}
              draggable={false}
              className="h-full w-full object-cover select-none transition-[filter] duration-500"
              style={{
                objectPosition: slide.objectPosition,
                filter: filterValue,
              }}
            />
          )}
        </motion.div>
      </AnimatePresence>

      {/* Subtle scrub hint & live angle indicator when interacting with a 360° / reveal video */}
      {slide.videoSrc && (
        <div className="pointer-events-none fixed top-5 sm:top-6 right-6 sm:right-9 z-20 inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-[#080b10]/70 backdrop-blur-xl px-3 py-1 text-[10px] font-mono text-slate-200">
          <MoveHorizontal className="h-3 w-3 text-slate-300" />
          <span>{scrubAngle !== null ? `Scrub · ${scrubAngle}°` : "Drag horizontally to scrub"}</span>
        </div>
      )}
    </div>
  );
}