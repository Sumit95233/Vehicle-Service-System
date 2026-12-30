import * as THREE from "three";
import type { CarbonFiberMaps, MetallicFlakeMaps } from "./proceduralTextures";

export type CarModelVariant = "ferrari" | "bmw";

export interface CarPaint {
  id: string;
  label: string;
  hex: string | null;
  metalness: number;
  roughness: number;
  clearcoat: number;
  accent: string;
  swatch: string;
}

export const BMW_PAINTS: CarPaint[] = [
  { id: "iom_green", label: "Isle of Man Green", hex: "#064733", metalness: 0.62, roughness: 0.20, clearcoat: 1.0, accent: "#1f7a63", swatch: "linear-gradient(135deg,#0f7a58,#042a1e)" },
  { id: "sapphire", label: "Black Sapphire", hex: "#0c1017", metalness: 0.68, roughness: 0.18, clearcoat: 1.0, accent: "#64748b", swatch: "linear-gradient(135deg,#2a323f,#05070a)" },
  { id: "portimao", label: "Frozen Portimao Blue", hex: "#0e3875", metalness: 0.56, roughness: 0.34, clearcoat: 0.35, accent: "#476c9e", swatch: "linear-gradient(135deg,#2d60ad,#11203d)" },
  { id: "toronto", label: "Toronto Red", hex: "#7d1414", metalness: 0.58, roughness: 0.20, clearcoat: 1.0, accent: "#8f3b2e", swatch: "linear-gradient(135deg,#b52626,#450909)" },
  { id: "brooklyn", label: "Brooklyn Grey", hex: "#6e7682", metalness: 0.36, roughness: 0.22, clearcoat: 1.0, accent: "#7a8696", swatch: "linear-gradient(135deg,#aeb7c4,#3f4652)" },
  { id: "factory", label: "M Motorsport White", hex: null, metalness: 0.24, roughness: 0.22, clearcoat: 1.0, accent: "#7a8a9e", swatch: "linear-gradient(135deg,#e5e9ef 35%,#2554a6 65%,#a62424 100%)" },
];

export const FERRARI_PAINTS: CarPaint[] = [
  { id: "rosso_corsa", label: "Rosso Corsa", hex: "#8e0f12", metalness: 0.50, roughness: 0.16, clearcoat: 1.0, accent: "#9e2a2b", swatch: "linear-gradient(135deg,#d62828,#5c0909)" },
  { id: "grigio", label: "Grigio Silverstone", hex: "#4f5660", metalness: 0.72, roughness: 0.18, clearcoat: 1.0, accent: "#64748b", swatch: "linear-gradient(135deg,#94a3b8,#272d36)" },
  { id: "nero", label: "Nero Daytona", hex: "#0c0f14", metalness: 0.72, roughness: 0.16, clearcoat: 1.0, accent: "#475569", swatch: "linear-gradient(135deg,#334155,#05070a)" },
  { id: "blu_pozzi", label: "Blu Pozzi", hex: "#102342", metalness: 0.64, roughness: 0.18, clearcoat: 1.0, accent: "#3b5998", swatch: "linear-gradient(135deg,#254f94,#0a1529)" },
  { id: "giallo", label: "Giallo Modena", hex: "#b5890c", metalness: 0.42, roughness: 0.18, clearcoat: 1.0, accent: "#a17c1a", swatch: "linear-gradient(135deg,#eab308,#715007)" },
  { id: "bianco", label: "Bianco Avus", hex: "#cfd4dc", metalness: 0.24, roughness: 0.19, clearcoat: 1.0, accent: "#94a3b8", swatch: "linear-gradient(135deg,#f1f5f9,#94a3b8)" },
];

export function getPaintsForVariant(variant: CarModelVariant): CarPaint[] {
  return variant === "ferrari" ? FERRARI_PAINTS : BMW_PAINTS;
}

export interface MaterialSetupResult {
  bodyMaterials: THREE.MeshPhysicalMaterial[];
  origBody: Map<THREE.MeshPhysicalMaterial, { color: THREE.Color; map: THREE.Texture | null }>;
  disposables: (THREE.BufferGeometry | THREE.Material)[];
  wheels: THREE.Object3D[];
}

export function applyFerrariMaterials(
  model: THREE.Object3D,
  initialPaint: CarPaint,
  flakeMaps: MetallicFlakeMaps,
  carbonMaps: CarbonFiberMaps
): MaterialSetupResult {
  const wheels: THREE.Object3D[] = [];
  for (const wn of ["wheel_fl", "wheel_fr", "wheel_rl", "wheel_rr"]) {
    const wObj = model.getObjectByName(wn);
    if (wObj) wheels.push(wObj);
  }

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialPaint.hex || "#9c1214"),
    normalMap: flakeMaps.normalMap,
    normalScale: new THREE.Vector2(0.015, 0.015),
    roughnessMap: flakeMaps.roughnessMap,
    metalness: initialPaint.metalness,
    roughness: initialPaint.roughness,
    clearcoat: 1.0,
    clearcoatRoughness: 0.036,
    iridescence: 0.04,
    specularIntensity: 0.92,
    reflectivity: 0.95,
    envMapIntensity: 1.08,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x4b525e,
    metalness: 0.92,
    roughness: 0.22,
    envMapIntensity: 0.92,
  });
  const trimMat = new THREE.MeshPhysicalMaterial({
    color: 0x101318,
    metalness: 0.30,
    roughness: 0.34,
    clearcoat: 0.45,
    clearcoatRoughness: 0.20,
    envMapIntensity: 0.36,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x050609,
    metalness: 0.04,
    roughness: 0.018,
    clearcoat: 1.0,
    clearcoatRoughness: 0.012,
    transparent: true,
    opacity: 0.42,
    envMapIntensity: 1.45,
    depthWrite: false,
  });
  const carbonMat = new THREE.MeshPhysicalMaterial({
    color: 0x22252b,
    map: carbonMaps.map,
    bumpMap: carbonMaps.bumpMap,
    bumpScale: 0.004,
    metalness: 0.18,
    roughness: 0.34,
    clearcoat: 0.56,
    clearcoatRoughness: 0.16,
    envMapIntensity: 0.38,
  });

  model.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const nodeName = (obj.name || "").toLowerCase();
    const mat = obj.material as THREE.MeshStandardMaterial;
    const mName = (mat?.name || "").toLowerCase();

    if (nodeName === "body" || mName === "body_color") obj.material = bodyMat;
    else if (nodeName === "glass" || mName === "glass_gray") obj.material = glassMat;
    else if (["rim_fl", "rim_fr", "rim_rl", "rim_rr"].includes(nodeName)) obj.material = rimMat;
    else if (nodeName === "trim" || mName === "metal_gray") obj.material = trimMat;
    else if (mName === "carbon_fiber" || nodeName.includes("carbon")) obj.material = carbonMat;
    else if (mName === "tires") {
      mat.color.set(0x14161a); mat.metalness = 0.0; mat.roughness = 0.88; mat.envMapIntensity = 0.12; mat.needsUpdate = true;
    } else if (mName === "taillight_glass") {
      mat.color.set(0x6b0808); mat.emissive = new THREE.Color(0xb81414); mat.emissiveIntensity = 1.05; mat.roughness = 0.14; mat.needsUpdate = true;
    } else if (mName === "projector_glass" || mName === "turn_signal_led") {
      mat.emissive = new THREE.Color(0xdbe2ec); mat.emissiveIntensity = 0.36; mat.roughness = 0.14; mat.needsUpdate = true;
    } else if (mName === "ferrari_yellow") {
      mat.color.set(0xc99c10); mat.metalness = 0.35; mat.roughness = 0.24; mat.needsUpdate = true;
    } else if (mName === "metal_chrome") {
      mat.color.set(0xb8bfc9); mat.metalness = 0.94; mat.roughness = 0.16; mat.envMapIntensity = 0.95; mat.needsUpdate = true;
    } else if (nodeName === "grills" || mName === "plastic_gray") {
      mat.color.set(0x07080a); mat.metalness = 0.08; mat.roughness = 0.76; mat.envMapIntensity = 0.12; mat.needsUpdate = true;
    } else if (mName === "leather_red") {
      mat.color.set(0x3a0f10); mat.roughness = 0.80; mat.metalness = 0.02; mat.envMapIntensity = 0.16; mat.needsUpdate = true;
    } else if (mName === "interior_light") {
      mat.color.set(0x1b1e24); mat.roughness = 0.86; mat.metalness = 0.03; mat.envMapIntensity = 0.14; mat.needsUpdate = true;
    } else if (mName === "carpet") {
      mat.color.set(0x0d0f13); mat.roughness = 0.96; mat.metalness = 0.0; mat.envMapIntensity = 0.08; mat.needsUpdate = true;
    } else if (mName.includes("interior") || mName.includes("leather")) {
      mat.color.set(0x14161a); mat.roughness = 0.84; mat.metalness = 0.03; mat.envMapIntensity = 0.14; mat.needsUpdate = true;
    } else if (mat) {
      mat.envMapIntensity = 0.55;
    }

    if (obj.material !== glassMat) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return {
    bodyMaterials: [bodyMat],
    origBody: new Map(),
    disposables: [bodyMat, rimMat, trimMat, glassMat, carbonMat],
    wheels,
  };
}

export function applyBmwMaterials(
  model: THREE.Object3D,
  maxAniso: number,
  flakeMaps: MetallicFlakeMaps,
  carbonMaps: CarbonFiberMaps
): MaterialSetupResult {
  const bodyMaterials: THREE.MeshPhysicalMaterial[] = [];
  const origBody = new Map<THREE.MeshPhysicalMaterial, { color: THREE.Color; map: THREE.Texture | null }>();
  const disposables: (THREE.BufferGeometry | THREE.Material)[] = [];

  model.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const upgraded = mats.map((m) => {
      if (!(m instanceof THREE.MeshStandardMaterial)) return m;
      if (m.map) { m.map.anisotropy = maxAniso; m.map.minFilter = THREE.LinearMipmapLinearFilter; m.map.needsUpdate = true; }
      if (m.normalMap) m.normalMap.anisotropy = maxAniso;
      if (m.roughnessMap) m.roughnessMap.anisotropy = maxAniso;
      if (m.emissiveMap) m.emissiveMap.anisotropy = maxAniso;
      const name = (m.name || "").toLowerCase();

      if (name.includes("painttnr") || name.includes("body151") || name.includes("mesheszx1") || name.includes("white41") || name.includes("livery")) {
        const phys = new THREE.MeshPhysicalMaterial({
          color: m.color.clone(), map: m.map, normalMap: flakeMaps.normalMap, normalScale: new THREE.Vector2(0.02, 0.02),
          roughnessMap: flakeMaps.roughnessMap, metalness: 0.62, roughness: 0.20, clearcoat: 1.0, clearcoatRoughness: 0.042,
          iridescence: 0.04, iridescenceIOR: 1.38, specularIntensity: 0.88, reflectivity: 0.92, envMapIntensity: 0.92,
        });
        phys.name = m.name; origBody.set(phys, { color: m.color.clone(), map: m.map }); bodyMaterials.push(phys); disposables.push(phys); return phys;
      }
      if (name.includes("coloured")) {
        const p = new THREE.MeshPhysicalMaterial({ color: 0x0c0e12, metalness: 0.32, roughness: 0.28, clearcoat: 0.55, clearcoatRoughness: 0.14, envMapIntensity: 0.36 });
        p.name = m.name; disposables.push(p); return p;
      }
      if (name.includes("window")) {
        const w = new THREE.MeshPhysicalMaterial({ color: 0x040508, metalness: 0.04, roughness: 0.025, clearcoat: 1.0, clearcoatRoughness: 0.02, transparent: true, opacity: 0.72, envMapIntensity: 0.90, depthWrite: false });
        w.name = m.name; disposables.push(w); return w;
      }
      if (name.includes("tireblur") || name.includes("m8rim001")) { m.color.set(0x16181c); m.metalness = 0.0; m.roughness = 0.88; m.envMapIntensity = 0.12; m.needsUpdate = true; return m; }
      if (name.includes("brakedisc")) { m.color.set(0x9ea5af); m.metalness = 0.90; m.roughness = 0.32; m.envMapIntensity = 0.78; m.needsUpdate = true; return m; }
      if (name.includes("rim_b")) { m.color.set(0x6f7682); m.alphaTest = 0.40; m.transparent = false; m.side = THREE.DoubleSide; m.metalness = 0.88; m.roughness = 0.22; m.envMapIntensity = 0.82; m.needsUpdate = true; return m; }
      if (name.includes("m8rim") || name === "material") { m.color.set(0x181b20); m.metalness = 0.86; m.roughness = 0.26; m.envMapIntensity = 0.62; m.needsUpdate = true; return m; }
      if (name.includes("calliper") || name.includes("caliper")) { m.color.set(0x9d701d); m.metalness = 0.60; m.roughness = 0.28; m.envMapIntensity = 0.72; m.needsUpdate = true; return m; }
      if (name.includes("carbon1")) {
        const cp: THREE.MeshPhysicalMaterialParameters = { color: 0x22252b, map: carbonMaps.map, metalness: 0.16, roughness: 0.36, clearcoat: 0.48, clearcoatRoughness: 0.18, envMapIntensity: 0.30 };
        if (m.normalMap) cp.normalMap = m.normalMap; else { cp.bumpMap = carbonMaps.bumpMap; cp.bumpScale = 0.004; }
        const c = new THREE.MeshPhysicalMaterial(cp); c.name = m.name; disposables.push(c); return c;
      }
      if (name === "phong1" || name.includes("redlight")) { m.color.set(0x580707); m.emissive = new THREE.Color(0xa61212); m.emissiveIntensity = 0.95; m.roughness = 0.14; m.metalness = 0.08; m.envMapIntensity = 0.65; m.transparent = false; m.opacity = 1.0; m.needsUpdate = true; return m; }
      if (name.includes("lightd")) { m.emissive = new THREE.Color(0xdbe2ec); m.emissiveMap = m.map; m.emissiveIntensity = 0.34; m.roughness = 0.16; m.metalness = 0.25; m.envMapIntensity = 0.68; m.needsUpdate = true; return m; }
      if (name.includes("grillealpha")) { m.color.set(0x0b0d11); m.alphaTest = 0.3; m.side = THREE.DoubleSide; m.metalness = 0.08; m.roughness = 0.68; m.envMapIntensity = 0.14; m.needsUpdate = true; return m; }
      if (name.includes("grille") || name.includes("base_material")) { m.color.set(0x07080b); m.metalness = 0.08; m.roughness = 0.72; m.envMapIntensity = 0.12; m.needsUpdate = true; return m; }
      if (name.includes("interior") || name.includes("engine")) { m.color.multiplyScalar(0.55); m.metalness = 0.04; m.roughness = 0.88; m.envMapIntensity = 0.16; m.transparent = false; m.opacity = 1.0; m.needsUpdate = true; return m; }
      if (name.includes("badge") || name.includes("plate")) { m.roughness = 0.28; m.metalness = 0.48; m.envMapIntensity = 0.72; m.transparent = false; m.alphaTest = name.includes("badge") ? 0.35 : 0; m.needsUpdate = true; return m; }
      m.roughness = Math.max(m.roughness, 0.38); m.envMapIntensity = 0.36; return m;
    });
    obj.material = Array.isArray(obj.material) ? upgraded : upgraded[0];
    if (!(upgraded[0] instanceof THREE.MeshPhysicalMaterial && upgraded[0].transparent)) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return { bodyMaterials, origBody, disposables, wheels: [] };
}

export function convertAoToAlphaShadow(img: HTMLImageElement): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = img.width || 256;
  canvas.height = img.height || 512;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = (d[i] + d[i + 1] + d[i + 2]) / 3;
    d[i] = 0; d[i + 1] = 0; d[i + 2] = 0;
    d[i + 3] = Math.min(255, Math.max(0, Math.round((255 - lum) * 1.15)));
  }
  ctx.putImageData(imgData, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}