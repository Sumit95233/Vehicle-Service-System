import * as THREE from "three";

export interface RotorTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates high-contrast lathe-turned brushed rotor textures with:
 * - Concentric pad-sweep micro-grooves
 * - Subtle anisotropic metallic bow-tie sheen so the disc catches light richly
 * - 10 curved motorsport J-slots with dark machined troughs & chamfered rims
 * - Matching roughness map (gleaming friction track, matte grooves/slots)
 */
export function createRotorFaceTextures(maxAniso: number): RotorTextureSet {
  const size = 1024;
  const cx = size / 2;
  const cy = size / 2;

  const cCanvas = document.createElement("canvas");
  cCanvas.width = size;
  cCanvas.height = size;
  const cCtx = cCanvas.getContext("2d")!;

  const bCanvas = document.createElement("canvas");
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext("2d")!;

  const rCanvas = document.createElement("canvas");
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext("2d")!;

  // Bright satin-silver metallic base (multiplied by rotorHex material color)
  cCtx.fillStyle = "#c8ced8";
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#888888";
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "#525252"; // ~0.32 base roughness
  rCtx.fillRect(0, 0, size, size);

  // Subtle anisotropic brushed bow-tie sheen across rotor surface
  for (let i = 0; i < 360; i++) {
    const a = (i / 360) * Math.PI * 2;
    const sheen = Math.pow(Math.abs(Math.cos(a - 0.65)), 3.0);
    const alpha = 0.025 + sheen * 0.14;
    cCtx.strokeStyle = sheen > 0.35 ? `rgba(255,255,255,${alpha.toFixed(3)})` : `rgba(20,22,28,${(0.06 - sheen * 0.04).toFixed(3)})`;
    cCtx.lineWidth = 5;
    cCtx.beginPath();
    cCtx.moveTo(cx + Math.cos(a) * 282, cy + Math.sin(a) * 282);
    cCtx.lineTo(cx + Math.cos(a) * 510, cy + Math.sin(a) * 510);
    cCtx.stroke();
  }

  // Concentric lathe-turned friction grooves
  for (let r = 285; r < 508; r += 2) {
    const wave = Math.sin(r * 0.42) * 22 + Math.cos(r * 1.18) * 14 + Math.sin(r * 0.11) * 10;
    const tone = Math.max(120, Math.min(238, Math.round(188 + wave)));
    cCtx.strokeStyle = `rgb(${tone},${tone + 2},${Math.min(255, tone + 6)})`;
    cCtx.lineWidth = 1.5;
    cCtx.beginPath();
    cCtx.arc(cx, cy, r, 0, Math.PI * 2);
    cCtx.stroke();

    const bt = Math.max(64, Math.min(220, Math.round(136 + Math.sin(r * 0.56) * 44)));
    bCtx.strokeStyle = `rgb(${bt},${bt},${bt})`;
    bCtx.lineWidth = 1.3;
    bCtx.beginPath();
    bCtx.arc(cx, cy, r, 0, Math.PI * 2);
    bCtx.stroke();

    const rt = Math.max(48, Math.min(130, Math.round(74 + Math.cos(r * 0.48) * 24)));
    rCtx.strokeStyle = `rgb(${rt},${rt},${rt})`;
    rCtx.lineWidth = 1.4;
    rCtx.beginPath();
    rCtx.arc(cx, cy, r, 0, Math.PI * 2);
    rCtx.stroke();
  }

  // Crisp inner & outer unworn chamfer lip shading
  cCtx.strokeStyle = "rgba(30,32,38,0.45)";
  cCtx.lineWidth = 10;
  cCtx.beginPath();
  cCtx.arc(cx, cy, 290, 0, Math.PI * 2);
  cCtx.stroke();
  cCtx.strokeStyle = "rgba(235,240,248,0.32)";
  cCtx.lineWidth = 5;
  cCtx.beginPath();
  cCtx.arc(cx, cy, 504, 0, Math.PI * 2);
  cCtx.stroke();

  // 10 precision curved motorsport J-slots with beveled highlight edges + dark trough
  const slotCount = 10;
  for (let s = 0; s < slotCount; s++) {
    const a = (s / slotCount) * Math.PI * 2;
    const strokeSlot = (ctx: CanvasRenderingContext2D, color: string, width: number, offsetAngle = 0) => {
      // Flip sin so canvas angle matches RingGeometry +Y-up UV coordinates exactly
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a + offsetAngle) * 316, cy - Math.sin(a + offsetAngle) * 316);
      ctx.quadraticCurveTo(
        cx + Math.cos(a + 0.15 + offsetAngle) * 406,
        cy - Math.sin(a + 0.15 + offsetAngle) * 406,
        cx + Math.cos(a + 0.25 + offsetAngle) * 484,
        cy - Math.sin(a + 0.25 + offsetAngle) * 484
      );
      ctx.stroke();
    };
    strokeSlot(cCtx, "rgba(245,248,255,0.42)", 13, 0.008);
    strokeSlot(cCtx, "#13151a", 8.5, 0);
    strokeSlot(bCtx, "#101010", 11, 0);
    strokeSlot(rCtx, "#dcdcdc", 11, 0); // matte machined groove
  }

  const makeTex = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const t = new THREE.CanvasTexture(canvas);
    t.anisotropy = maxAniso;
    t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.needsUpdate = true;
    return t;
  };
  const map = makeTex(cCanvas, true);
  const bumpMap = makeTex(bCanvas, false);
  const roughnessMap = makeTex(rCanvas, false);

  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/** Soft glowing thermal friction ring revealed smoothly during high-RPM heat test. */
export function createThermalGlowTexture(): THREE.CanvasTexture {
  const size = 512;
  const cx = size / 2;
  const cy = size / 2;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(cx, cy, 134, cx, cy, 248);
  grad.addColorStop(0.0, "rgba(200,18,45,0.0)");
  grad.addColorStop(0.26, "rgba(215,20,48,0.62)");
  grad.addColorStop(0.56, "rgba(255,34,62,0.96)");
  grad.addColorStop(0.84, "rgba(220,24,52,0.55)");
  grad.addColorStop(1.0, "rgba(200,18,45,0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Laser-etched brushed aluminum center-lock nut cap texture. */
export function createCenterCapTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const cx = size / 2;
  const cy = size / 2;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 128);
  grad.addColorStop(0, "#1c1e24");
  grad.addColorStop(0.66, "#14151a");
  grad.addColorStop(0.88, "#2a2e37");
  grad.addColorStop(1, "#0d0e12");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle concentric CNC ring lines
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 1.2;
  for (const r of [36, 56, 86, 102]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Stylized AutoPulse gauge arc emblem in the center
  ctx.strokeStyle = "#f2f4f7";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx, cy + 4, 24, Math.PI * 0.85, Math.PI * 2.15);
  ctx.stroke();
  ctx.strokeStyle = "#d92646";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy + 4);
  ctx.lineTo(cx + 14, cy - 8);
  ctx.stroke();

  // Technical spec ring markings
  ctx.fillStyle = "#c5cad3";
  ctx.font = "600 13px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.textAlign = "center";
  ctx.fillText("AUTOPULSE", cx, cy + 54);
  ctx.fillStyle = "#8d929c";
  ctx.font = "600 9px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText("600 Nm LOCK", cx, cy - 46);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = maxAniso;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Curved motorsport wordmark decal rendered cleanly along the caliper spine face. */
export function createCaliperLogoTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 128;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.fillStyle = "rgba(246,247,250,0.94)";
  ctx.font = "italic 800 50px ui-sans-serif, system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("AUTOPULSE", 0, -6);

  ctx.fillStyle = "rgba(220,224,232,0.82)";
  ctx.font = "600 16px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText("6-PISTON  ·  CARBON CERAMIC", 0, 34);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = maxAniso;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}