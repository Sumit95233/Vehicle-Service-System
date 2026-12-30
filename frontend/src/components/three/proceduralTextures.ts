import * as THREE from "three";

export interface MetallicFlakeMaps {
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

export interface CarbonFiberMaps {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Generates seamless micro-metallic flake normal & subtle orange-peel roughness maps
 * so BMW Individual metallic paints catch authentic sparkle under studio softboxes.
 */
export function createMetallicFlakeMaps(maxAniso: number): MetallicFlakeMaps {
  const size = 256;
  const rand = seededRand(8204);

  const nCanvas = document.createElement("canvas");
  nCanvas.width = size;
  nCanvas.height = size;
  const nCtx = nCanvas.getContext("2d")!;
  const nImg = nCtx.createImageData(size, size);

  const rCanvas = document.createElement("canvas");
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext("2d")!;
  const rImg = rCtx.createImageData(size, size);

  for (let i = 0; i < size * size; i++) {
    const o = i * 4;
    // Ultra-subtle random metallic flake orientation (keeps reflections silky, adds micro sparkle!)
    const isFlake = rand() > 0.72;
    const nx = isFlake ? 128 + (rand() - 0.5) * 34 : 128 + (rand() - 0.5) * 6;
    const ny = isFlake ? 128 + (rand() - 0.5) * 34 : 128 + (rand() - 0.5) * 6;
    nImg.data[o] = nx;
    nImg.data[o + 1] = ny;
    nImg.data[o + 2] = 252;
    nImg.data[o + 3] = 255;

    const rough = isFlake ? 170 + rand() * 55 : 215 + rand() * 24;
    rImg.data[o] = rough;
    rImg.data[o + 1] = rough;
    rImg.data[o + 2] = rough;
    rImg.data[o + 3] = 255;
  }
  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const setup = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(22, 22);
    tex.anisotropy = maxAniso;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const normalMap = setup(nCanvas, false);
  const roughnessMap = setup(rCanvas, false);

  return {
    normalMap,
    roughnessMap,
    dispose: () => {
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Generates seamless 2x2 twill carbon fiber weave texture + bump map
 * for dry-carbon splitter, mirror caps, side trim, and rear diffuser.
 */
export function createCarbonFiberMaps(maxAniso: number): CarbonFiberMaps {
  const size = 128;
  const cell = 16;

  const cCanvas = document.createElement("canvas");
  cCanvas.width = size;
  cCanvas.height = size;
  const cCtx = cCanvas.getContext("2d")!;

  const bCanvas = document.createElement("canvas");
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext("2d")!;

  cCtx.fillStyle = "#08090c";
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#505050";
  bCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const ix = x / cell;
      const iy = y / cell;
      const diag = (ix + iy) % 4 < 2;

      const cGrad = diag
        ? cCtx.createLinearGradient(x, y, x + cell, y)
        : cCtx.createLinearGradient(x, y, x, y + cell);
      cGrad.addColorStop(0.0, "#07080a");
      cGrad.addColorStop(0.5, diag ? "#1b1f26" : "#15181e");
      cGrad.addColorStop(1.0, "#07080a");
      cCtx.fillStyle = cGrad;
      cCtx.fillRect(x, y, cell, cell);

      const bGrad = diag
        ? bCtx.createLinearGradient(x, y, x + cell, y)
        : bCtx.createLinearGradient(x, y, x, y + cell);
      bGrad.addColorStop(0.0, "#2a2a2a");
      bGrad.addColorStop(0.5, "#d8d8d8");
      bGrad.addColorStop(1.0, "#2a2a2a");
      bCtx.fillStyle = bGrad;
      bCtx.fillRect(x, y, cell, cell);
    }
  }

  const setup = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 16);
    tex.anisotropy = maxAniso;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const map = setup(cCanvas, true);
  const bumpMap = setup(bCanvas, false);

  return {
    map,
    bumpMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
    },
  };
}

/**
 * Generates ultra-soft feathered light spill decal placed on the wet concrete floor
 * beneath the BMW G82 Angel-Eye headlamps and ruby OLED taillights.
 */
export function createLightSpillTexture(rgb: string, peakAlpha: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(128, 128, 6, 128, 128, 126);
  grad.addColorStop(0.0, `rgba(${rgb}, ${peakAlpha})`);
  grad.addColorStop(0.42, `rgba(${rgb}, ${peakAlpha * 0.42})`);
  grad.addColorStop(0.75, `rgba(${rgb}, ${peakAlpha * 0.1})`);
  grad.addColorStop(1.0, `rgba(${rgb}, 0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
