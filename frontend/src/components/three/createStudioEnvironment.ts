import * as THREE from "three";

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

/**
 * Synthesizes a smooth 2048x1024 equirectangular automotive photography HDRI studio map
 * (Gaussian softbox banks, twin side-strip tubes, warm tungsten key, cool daylight rim).
 * Produces silky liquid-metal clearcoat reflections with ZERO blocking ceiling meshes!
 */
export function createStudioEnvironment(renderer: THREE.WebGLRenderer): {
  texture: THREE.Texture;
  dispose: () => void;
} {
  const W = 1024;
  const H = 512;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // Smooth studio cyclorama base (obsidian zenith -> soft slate horizon -> dark floor bounce)
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0.0, "#080c12");
  bg.addColorStop(0.32, "#111822");
  bg.addColorStop(0.49, "#24303e");
  bg.addColorStop(0.54, "#141b24");
  bg.addColorStop(0.75, "#0a0e14");
  bg.addColorStop(1.0, "#05070b");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Broad Gaussian overhead studio softbox canopy (smooth unbroken ribbon on hood & roof!)
  paintSoftRect(ctx, W * 0.5, H * 0.14, W * 0.34, H * 0.055, "rgba(255, 255, 255, 0.96)", 22);
  paintSoftRect(ctx, W * 0.5, H * 0.14, W * 0.24, H * 0.032, "rgba(255, 255, 255, 1.0)", 10);

  // Twin side architectural softbox tubes outlining shoulder crease & flared rear arches
  paintSoftRect(ctx, W * 0.22, H * 0.30, W * 0.16, H * 0.022, "rgba(226, 242, 255, 0.92)", 12);
  paintSoftRect(ctx, W * 0.78, H * 0.30, W * 0.16, H * 0.022, "rgba(255, 245, 232, 0.88)", 12);

  // Warm key softbox (front-left 3/4 illuminating kidney grille & metallic flake depth)
  paintSoftRect(ctx, W * 0.34, H * 0.42, W * 0.095, H * 0.09, "rgba(255, 244, 228, 0.88)", 18);

  // Cool daylight rim strip (rear-right outlining carbon wing & side sills)
  paintSoftRect(ctx, W * 0.85, H * 0.41, W * 0.10, H * 0.075, "rgba(196, 232, 255, 0.84)", 18);

  // Crisp narrow low-horizon reflection line (classic BMW/Porsche side-profile highlight!)
  ctx.save();
  ctx.filter = "blur(6px)";
  const hLine = ctx.createLinearGradient(0, 0, W, 0);
  hLine.addColorStop(0.0, "rgba(180,210,235,0.22)");
  hLine.addColorStop(0.28, "rgba(255,255,255,0.72)");
  hLine.addColorStop(0.55, "rgba(220,238,255,0.48)");
  hLine.addColorStop(0.82, "rgba(255,244,228,0.62)");
  hLine.addColorStop(1.0, "rgba(180,210,235,0.22)");
  ctx.fillStyle = hLine;
  ctx.fillRect(0, H * 0.468, W, H * 0.014);
  ctx.restore();

  const eqTex = new THREE.CanvasTexture(canvas);
  eqTex.mapping = THREE.EquirectangularReflectionMapping;
  eqTex.colorSpace = THREE.SRGBColorSpace;
  eqTex.needsUpdate = true;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromEquirectangular(eqTex);
  eqTex.dispose();
  pmrem.dispose();

  return {
    texture: rt.texture,
    dispose: () => rt.dispose(),
  };
}
