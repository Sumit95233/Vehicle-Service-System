import * as THREE from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";

function paintSoftRect(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
  blurPx: number
) {
  ctx.save();
  ctx.filter = `blur(${blurPx}px)`;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function buildFallbackStudio(pmrem: THREE.PMREMGenerator): THREE.WebGLRenderTarget {
  const W = 512;
  const H = 256;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0.0, "#090b0f");
  bg.addColorStop(0.47, "#1e2229");
  bg.addColorStop(0.52, "#12151a");
  bg.addColorStop(1.0, "#06070a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // Overhead photographic tunnel softbox + neutral-balanced side strips
  paintSoftRect(ctx, W * 0.5, H * 0.14, W * 0.36, H * 0.048, "rgba(248,246,242,0.92)", 10);
  paintSoftRect(ctx, W * 0.20, H * 0.31, W * 0.18, H * 0.018, "rgba(232,236,242,0.82)", 6);
  paintSoftRect(ctx, W * 0.80, H * 0.31, W * 0.18, H * 0.018, "rgba(242,238,232,0.80)", 6);

  const eqTex = new THREE.CanvasTexture(canvas);
  eqTex.mapping = THREE.EquirectangularReflectionMapping;
  eqTex.colorSpace = THREE.SRGBColorSpace;
  eqTex.needsUpdate = true;
  const rt = pmrem.fromEquirectangular(eqTex);
  eqTex.dispose();
  return rt;
}

/**
 * Loads the real CC0 Poly Haven 32-bit studio HDRI (/env/studio.hdr — studio_small_09)
 * using Three.js HDRLoader for authentic high-dynamic-range reflections on paint, glass,
 * drilled brake rotors, and carbon fiber. Neutral automotive softbox fallback renders instantly.
 */
export function createStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  onReady?: (tex: THREE.Texture) => void
): {
  texture: THREE.Texture;
  dispose: () => void;
} {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const fallbackRt = buildFallbackStudio(pmrem);
  let hdrRt: THREE.WebGLRenderTarget | null = null;
  let disposed = false;

  const hdrLoader = new HDRLoader();
  hdrLoader.load(
    "/env/studio.hdr",
    (hdrTex) => {
      if (disposed) {
        hdrTex.dispose();
        return;
      }
      hdrTex.mapping = THREE.EquirectangularReflectionMapping;
      hdrRt = pmrem.fromEquirectangular(hdrTex);
      hdrTex.dispose();
      onReady?.(hdrRt.texture);
    },
    undefined,
    () => {
      // Keep fallback gracefully if HDRI is unavailable
    }
  );

  return {
    texture: fallbackRt.texture,
    dispose: () => {
      disposed = true;
      fallbackRt.dispose();
      hdrRt?.dispose();
      pmrem.dispose();
    },
  };
}