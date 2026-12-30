import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { RotateCw, ScanLine, Waves } from "lucide-react";
import { createStudioEnvironment } from "./createStudioEnvironment";
import { buildGalleryStudio } from "./showroomProps";
import { LIQUID_SHEEN_FRAGMENT, LIQUID_SHEEN_VERTEX, SOFT_FLOOR_REFLECTOR_SHADER } from "./liquidShaders";
import { createCarbonFiberMaps, createLightSpillTexture, createMetallicFlakeMaps } from "./proceduralTextures";
import { cn } from "../../lib/format";

export interface BmwPaint {
  id: string;
  label: string;
  hex: string | null;
  metalness: number;
  roughness: number;
  clearcoat: number;
  accent: string;
  swatch: string;
}

export const BMW_PAINTS: BmwPaint[] = [
  { id: "iom_green", label: "Isle of Man Green", hex: "#064733", metalness: 0.62, roughness: 0.20, clearcoat: 1.0, accent: "#1f7a63", swatch: "linear-gradient(135deg,#0f7a58,#042a1e)" },
  { id: "sapphire", label: "Black Sapphire", hex: "#0c1017", metalness: 0.68, roughness: 0.18, clearcoat: 1.0, accent: "#64748b", swatch: "linear-gradient(135deg,#2a323f,#05070a)" },
  { id: "portimao", label: "Frozen Portimao Blue", hex: "#0e3875", metalness: 0.56, roughness: 0.34, clearcoat: 0.35, accent: "#476c9e", swatch: "linear-gradient(135deg,#2d60ad,#11203d)" },
  { id: "toronto", label: "Toronto Red", hex: "#7d1414", metalness: 0.58, roughness: 0.20, clearcoat: 1.0, accent: "#8f3b2e", swatch: "linear-gradient(135deg,#b52626,#450909)" },
  { id: "brooklyn", label: "Brooklyn Grey", hex: "#6e7682", metalness: 0.36, roughness: 0.22, clearcoat: 1.0, accent: "#7a8696", swatch: "linear-gradient(135deg,#aeb7c4,#3f4652)" },
  { id: "factory", label: "M Motorsport White", hex: null, metalness: 0.24, roughness: 0.22, clearcoat: 1.0, accent: "#7a8a9e", swatch: "linear-gradient(135deg,#e5e9ef 35%,#2554a6 65%,#a62424 100%)" },
];

export interface CarShowcaseHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetView: () => void;
  toggleOrbit: () => boolean;
  toggleScan: () => boolean;
  toggleRipples: () => boolean;
  setPaintById: (id: string) => void;
}

interface CarShowcase3DProps {
  className?: string;
  compact?: boolean;
  defaultPaletteId?: string;
  showControls?: boolean;
  showHud?: boolean;
  showroomMode?: boolean;
  defaultSurge?: boolean;
  defaultScan?: boolean;
  plateBadge?: string;
}

function createSoftEllipseTexture(coreOpacity: number, midStop: number, midOpacity: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.save();
    ctx.translate(256, 128);
    ctx.scale(1.0, 0.5);
    const grad = ctx.createRadialGradient(0, 0, 12, 0, 0, 240);
    grad.addColorStop(0.0, `rgba(0,0,0,${coreOpacity})`);
    grad.addColorStop(midStop, `rgba(0,0,0,${midOpacity})`);
    grad.addColorStop(0.84, "rgba(0,0,0,0.16)");
    grad.addColorStop(1.0, "rgba(0,0,0,0.0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 240, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function computeTireFootprints(model: THREE.Object3D, targetSpace: THREE.Object3D): THREE.Vector3[] {
  model.updateMatrixWorld(true);
  targetSpace.updateMatrixWorld(true);
  const invTarget = new THREE.Matrix4().copy(targetSpace.matrixWorld).invert();
  const buckets = [
    { sumX: 0, sumZ: 0, count: 0 }, // x<0, z<0
    { sumX: 0, sumZ: 0, count: 0 }, // x<0, z>=0
    { sumX: 0, sumZ: 0, count: 0 }, // x>=0, z<0
    { sumX: 0, sumZ: 0, count: 0 }, // x>=0, z>=0
  ];
  const v = new THREE.Vector3();

  model.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const isTire = mats.some((m) => { const n = (m.name || "").toLowerCase(); return n.includes("tireblur") || n.includes("m8rim001"); });
    if (!isTire) return;

    const pos = obj.geometry.getAttribute("position");
    if (!pos) return;
    const matToTarget = new THREE.Matrix4().multiplyMatrices(invTarget, obj.matrixWorld);
    const step = Math.max(1, Math.floor(pos.count / 1600));
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(matToTarget);
      if (v.y > 0.22) continue; // bottom contact patch region
      const idx = (v.x >= 0 ? 2 : 0) + (v.z >= 0 ? 1 : 0);
      buckets[idx].sumX += v.x;
      buckets[idx].sumZ += v.z;
      buckets[idx].count += 1;
    }
  });

  const centers = buckets
    .filter((b) => b.count > 0)
    .map((b) => new THREE.Vector3(b.sumX / b.count, 0.006, b.sumZ / b.count));

  if (centers.length === 4) return centers;
  return [
    new THREE.Vector3(-1.40, 0.006, -0.84),
    new THREE.Vector3(-1.40, 0.006, 0.84),
    new THREE.Vector3(1.40, 0.006, -0.84),
    new THREE.Vector3(1.40, 0.006, 0.84),
  ];
}

export const CarShowcase3D = forwardRef<CarShowcaseHandle, CarShowcase3DProps>(function CarShowcase3D(
  {
    className,
    compact = false,
    defaultPaletteId = "iom_green",
    showControls = true,
    showHud = true,
    showroomMode = false,
    defaultSurge = false,
    defaultScan = false,
    plateBadge,
  },
  ref
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [paint, setPaint] = useState<BmwPaint>(
    () => BMW_PAINTS.find((p) => p.id === defaultPaletteId) || BMW_PAINTS[0]
  );
  const [surge, setSurge] = useState(defaultSurge);
  const [scanActive, setScanActive] = useState(defaultScan);
  const [autoOrbit, setAutoOrbit] = useState(true);
  const [loadProgress, setLoadProgress] = useState(0);
  const [modelReady, setModelReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const stateRef = useRef({ surge, scanActive, autoOrbit, paint });
  stateRef.current = { surge, scanActive, autoOrbit, paint };

  const applyPaintRef = useRef<((p: BmwPaint) => void) | null>(null);
  const cameraActionsRef = useRef<{
    zoomIn: () => void;
    zoomOut: () => void;
    resetView: () => void;
  } | null>(null);

  useEffect(() => {
    applyPaintRef.current?.(paint);
  }, [paint]);

  useImperativeHandle(ref, () => ({
    zoomIn: () => cameraActionsRef.current?.zoomIn(),
    zoomOut: () => cameraActionsRef.current?.zoomOut(),
    resetView: () => cameraActionsRef.current?.resetView(),
    toggleOrbit: () => {
      const next = !stateRef.current.autoOrbit;
      setAutoOrbit(next);
      return next;
    },
    toggleScan: () => {
      const next = !stateRef.current.scanActive;
      setScanActive(next);
      return next;
    },
    toggleRipples: () => {
      const next = !stateRef.current.surge;
      setSurge(next);
      return next;
    },
    setPaintById: (id: string) => {
      const found = BMW_PAINTS.find((p) => p.id === id);
      if (found) setPaint(found);
    },
  }));

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    } catch {
      setLoadError("WebGL is unavailable in this browser.");
      return;
    }

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 420;
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = showroomMode ? 0.88 : 0.85;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x080a0e);
    scene.fog = new THREE.Fog(0x090c11, showroomMode ? 22 : 16, showroomMode ? 52 : 38);

    const studioEnv = createStudioEnvironment(renderer, (hdrTex) => {
      scene.environment = hdrTex;
    });
    scene.environment = studioEnv.texture;
    scene.environmentIntensity = showroomMode ? 0.56 : 0.54;

    // Position car left-of-center on desktop /login; center cleanly & pull back on portrait/mobile/tablet!
    const stageShiftX = showroomMode ? -0.68 : 0;
    const computeFraming = (w: number, h: number) => {
      const aspect = w / Math.max(h, 1);
      if (showroomMode) {
        if (w < 1024) {
          // Stacked mobile/tablet layout: center directly on the BMW M4 and zoom out for narrow aspect
          const dist = aspect < 0.7 ? 11.4 : aspect < 1.1 ? 9.8 : 8.6;
          return {
            pos: new THREE.Vector3(stageShiftX + 0.9, 1.38, dist),
            target: new THREE.Vector3(stageShiftX, 0.52, 0),
          };
        }
        return {
          pos: new THREE.Vector3(0.78, 1.24, aspect < 1.45 ? 9.2 : 8.65),
          target: new THREE.Vector3(0.35, 0.56, 0),
        };
      }
      return {
        pos: new THREE.Vector3(compact ? 5.25 : 5.15, compact ? 1.26 : 1.28, compact ? 5.05 : 4.95),
        target: new THREE.Vector3(0, 0.44, 0),
      };
    };
    const initialFraming = computeFraming(width, height);
    const defaultCamPos = initialFraming.pos.clone();
    const defaultTarget = initialFraming.target.clone();

    const camera = new THREE.PerspectiveCamera(showroomMode ? 34 : compact ? 30 : 28, width / height, 0.1, 100);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.055;
    controls.enablePan = false;
    controls.minDistance = showroomMode ? 3.8 : 2.9;
    controls.maxDistance = showroomMode ? 13.5 : 9.5;
    controls.minPolarAngle = 0.36;
    controls.maxPolarAngle = Math.PI / 2 - 0.035;
    controls.target.copy(defaultTarget);
    controls.autoRotate = showroomMode ? false : stateRef.current.autoOrbit;
    controls.autoRotateSpeed = 0.4;
    controls.update();

    let isDragging = false;
    const handleStart = () => { isDragging = true; };
    const handleEnd = () => { isDragging = false; };
    controls.addEventListener("start", handleStart);
    controls.addEventListener("end", handleEnd);

    cameraActionsRef.current = {
      zoomIn: () => {
        const dir = camera.position.clone().sub(controls.target);
        const len = Math.max(controls.minDistance, dir.length() * 0.82);
        camera.position.copy(controls.target).add(dir.normalize().multiplyScalar(len));
      },
      zoomOut: () => {
        const dir = camera.position.clone().sub(controls.target);
        const len = Math.min(controls.maxDistance, dir.length() * 1.2);
        camera.position.copy(controls.target).add(dir.normalize().multiplyScalar(len));
      },
      resetView: () => {
        camera.position.copy(defaultCamPos);
        controls.target.copy(defaultTarget);
        controls.update();
      },
    };

    // Subtle satin-diffused concrete floor reflection (13-tap distance blur, zero mirror-clone harshness)
    const mirrorGeo = new THREE.CircleGeometry(22, 64);
    const mirror = new Reflector(mirrorGeo, {
      clipBias: 0.004,
      textureWidth: Math.min(1024, Math.max(512, Math.round(width * 0.85))),
      textureHeight: Math.min(1024, Math.max(512, Math.round(height * 0.85))),
      color: 0x3b414b,
      shader: SOFT_FLOOR_REFLECTOR_SHADER,
      multisample: 0,
    });
    mirror.rotation.x = -Math.PI / 2;
    mirror.position.set(stageShiftX, -0.002, 0);
    scene.add(mirror);

    // Translucent brushed wet-concrete overlay + optional liquid ripples centered under the car
    const sheenUniforms = {
      uTime: { value: 0 },
      uSurge: { value: defaultSurge ? 1 : 0 },
      uAccent: { value: new THREE.Color(stateRef.current.paint.accent) },
    };
    const sheenGeo = new THREE.PlaneGeometry(42, 42);
    const sheenMat = new THREE.ShaderMaterial({
      vertexShader: LIQUID_SHEEN_VERTEX,
      fragmentShader: LIQUID_SHEEN_FRAGMENT,
      uniforms: sheenUniforms,
      transparent: true,
      depthWrite: false,
    });
    const liquidSheen = new THREE.Mesh(sheenGeo, sheenMat);
    liquidSheen.rotation.x = -Math.PI / 2;
    liquidSheen.position.set(stageShiftX, 0.002, 0);
    scene.add(liquidSheen);

    // Minimalist BMW Welt / Porsche Studio gallery architecture (seamless sweep + overhead softboxes)
    const gallery = buildGalleryStudio(showroomMode);
    gallery.group.position.x = stageShiftX;
    scene.add(gallery.group);

    // Controlled low-key automotive photography rig (deep negative fill, neutral white key/rims)
    scene.add(new THREE.HemisphereLight(0xcbd1da, 0x090b0f, 0.24));

    const keyLight = new THREE.DirectionalLight(0xf6f1ea, 1.85);
    keyLight.position.set(stageShiftX + 5.2, 9.2, 5.8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 26;
    const sc = 4.2;
    keyLight.shadow.camera.left = -sc;
    keyLight.shadow.camera.right = sc;
    keyLight.shadow.camera.top = sc;
    keyLight.shadow.camera.bottom = -sc;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xd9dfe8, 0.34);
    fillLight.position.set(stageShiftX - 6.8, 4.4, -4.6);
    scene.add(fillLight);

    const accentRim = new THREE.DirectionalLight(0xe6ebf2, 0.56);
    accentRim.position.set(stageShiftX - 5.0, 2.9, 5.6);
    scene.add(accentRim);

    const backRim = new THREE.DirectionalLight(0xebeef2, 0.52);
    backRim.position.set(stageShiftX + 3.2, 3.8, -6.4);
    scene.add(backRim);

    // Car pivot sits directly at y = 0 on the wet dark concrete gallery floor
    const carPivot = new THREE.Group();
    carPivot.position.set(stageShiftX, 0, 0);
    if (showroomMode) {
      carPivot.rotation.y = -0.56;
    }
    scene.add(carPivot);

    // Feathered contact shadow textures (reused & disposed cleanly)
    const bodyShadowTex = createSoftEllipseTexture(0.92, 0.58, 0.60);
    const tireShadowTex = createSoftEllipseTexture(0.97, 0.48, 0.70);
    const headSpillTex = createLightSpillTexture("228, 232, 238", 0.08);
    const tailSpillTex = createLightSpillTexture("185, 32, 32", 0.075);
    const flakeMaps = createMetallicFlakeMaps(maxAniso);
    const carbonMaps = createCarbonFiberMaps(maxAniso);
    const extraDisposables: (THREE.BufferGeometry | THREE.Material)[] = [mirrorGeo, sheenGeo, sheenMat];

    // Subtle translucent diagnostic laser scan gate (toggled via Scan button)
    const scanGroup = new THREE.Group();
    const scanBarMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 });
    const postGeo = new THREE.BoxGeometry(0.014, 1.50, 0.014);
    const lPost = new THREE.Mesh(postGeo, scanBarMat); lPost.position.set(0, 0.75, 1.12);
    const rPost = new THREE.Mesh(postGeo, scanBarMat); rPost.position.set(0, 0.75, -1.12);
    const tBarGeo = new THREE.BoxGeometry(0.018, 0.014, 2.26);
    const tBar = new THREE.Mesh(tBarGeo, scanBarMat); tBar.position.set(0, 1.50, 0);
    const scanVeilGeo = new THREE.PlaneGeometry(2.22, 1.48);
    const scanVeilMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.045, side: THREE.DoubleSide, depthWrite: false });
    const scanVeil = new THREE.Mesh(scanVeilGeo, scanVeilMat);
    scanVeil.rotation.y = Math.PI / 2;
    scanVeil.position.y = 0.75;
    scanGroup.add(lPost, rPost, tBar, scanVeil);
    scanGroup.position.set(0, 0, 0);
    scanGroup.visible = defaultScan;
    carPivot.add(scanGroup);
    let scanAxisIsX = true;
    extraDisposables.push(scanBarMat, postGeo, tBarGeo, scanVeilGeo, scanVeilMat);

    const bodyMaterials: THREE.MeshPhysicalMaterial[] = [];
    const origBody = new Map<THREE.MeshPhysicalMaterial, { color: THREE.Color; map: THREE.Texture | null }>();
    let isDisposed = false;
    let modelLoaded = false;

    const applyPaint = (p: BmwPaint) => {
      const accentCol = new THREE.Color(p.accent);
      sheenUniforms.uAccent.value.copy(accentCol);
      // Keep studio rim light color-neutral so paint reads true-to-life without colored washes
      accentRim.color.set(0xe6ebf2);

      for (const mat of bodyMaterials) {
        if (p.hex === null) {
          const orig = origBody.get(mat);
          if (orig) {
            mat.color.copy(orig.color);
            mat.map = orig.map;
            mat.metalness = p.metalness;
            mat.roughness = p.roughness;
            mat.clearcoat = p.clearcoat;
            mat.clearcoatRoughness = 0.055;
            mat.iridescence = 0.02;
            mat.needsUpdate = true;
          }
        } else {
          mat.map = null;
          mat.color.set(p.hex);
          mat.metalness = p.metalness;
          mat.roughness = p.roughness;
          mat.clearcoat = p.clearcoat;
          mat.clearcoatRoughness = p.id === "portimao" ? 0.26 : 0.042;
          mat.iridescence = p.id === "iom_green" || p.id === "toronto" ? 0.05 : 0.02;
          mat.needsUpdate = true;
        }
      }
    };
    applyPaintRef.current = applyPaint;

    const loader = new GLTFLoader();
    loader.load(
      "/models/bmw_m4.glb",
      (gltf) => {
        if (isDisposed) return;
        const model = gltf.scene;

        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.z);
        const scale = 4.78 / Math.max(maxDim, 0.001);
        model.scale.setScalar(scale);
        model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

        model.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          const upgraded = mats.map((m) => {
            if (!(m instanceof THREE.MeshStandardMaterial)) return m;
            if (m.map) { m.map.anisotropy = maxAniso; m.map.minFilter = THREE.LinearMipmapLinearFilter; m.map.needsUpdate = true; }
            if (m.normalMap) { m.normalMap.anisotropy = maxAniso; }
            if (m.roughnessMap) { m.roughnessMap.anisotropy = maxAniso; }
            if (m.emissiveMap) { m.emissiveMap.anisotropy = maxAniso; }

            const name = (m.name || "").toLowerCase();

            // 1. Primary Body Paint Shell (ADRO G82: painttnr) — calibrated showroom basecoat + clearcoat
            if (name.includes("painttnr") || name.includes("body151") || name.includes("mesheszx1") || name.includes("white41") || name.includes("livery")) {
              const phys = new THREE.MeshPhysicalMaterial({
                color: m.color.clone(),
                map: m.map,
                normalMap: flakeMaps.normalMap,
                normalScale: new THREE.Vector2(0.02, 0.02),
                roughnessMap: flakeMaps.roughnessMap,
                metalness: 0.62,
                roughness: 0.20,
                clearcoat: 1.0,
                clearcoatRoughness: 0.042,
                iridescence: 0.04,
                iridescenceIOR: 1.38,
                specularIntensity: 0.88,
                reflectivity: 0.92,
                envMapIntensity: 0.92,
              });
              phys.name = m.name;
              origBody.set(phys, { color: m.color.clone(), map: m.map });
              bodyMaterials.push(phys);
              return phys;
            }

            // 2. Secondary trim (Coloured_Material_008) — deep BMW Shadowline satin black
            if (name.includes("coloured")) {
              const phys = new THREE.MeshPhysicalMaterial({
                color: 0x0c0e12,
                metalness: 0.32,
                roughness: 0.28,
                clearcoat: 0.55,
                clearcoatRoughness: 0.14,
                envMapIntensity: 0.36,
              });
              phys.name = m.name;
              return phys;
            }

            // 3. Smoked dark acoustic glass — deep tint avoids milky gray wash while revealing subtle silhouette
            if (name.includes("window")) {
              const win = new THREE.MeshPhysicalMaterial({
                color: 0x040508,
                metalness: 0.04,
                roughness: 0.025,
                clearcoat: 1.0,
                clearcoatRoughness: 0.02,
                transparent: true,
                opacity: 0.72,
                envMapIntensity: 0.90,
                depthWrite: false,
              });
              win.name = m.name;
              return win;
            }

            // 4. Deep vulcanized satin black rubber tires
            if (name.includes("tireblur") || name.includes("m8rim001")) {
              m.color.set(0x16181c);
              m.metalness = 0.0;
              m.roughness = 0.88;
              m.envMapIntensity = 0.12;
              m.needsUpdate = true;
              return m;
            }

            // 5. Brushed forged steel drilled brake discs
            if (name.includes("brakedisc")) {
              m.color.set(0x9ea5af);
              m.metalness = 0.90;
              m.roughness = 0.32;
              m.envMapIntensity = 0.78;
              m.needsUpdate = true;
              return m;
            }

            // 6. Machined dark gunmetal M alloy rims (rim_b uses alpha-cutout multi-spoke face!)
            if (name.includes("rim_b")) {
              m.color.set(0x6f7682);
              m.alphaTest = 0.40;
              m.transparent = false;
              m.side = THREE.DoubleSide;
              m.metalness = 0.88;
              m.roughness = 0.22;
              m.envMapIntensity = 0.82;
              m.needsUpdate = true;
              return m;
            }
            if (name.includes("m8rim") || name === "material") {
              m.color.set(0x181b20);
              m.metalness = 0.86;
              m.roughness = 0.26;
              m.envMapIntensity = 0.62;
              m.needsUpdate = true;
              return m;
            }

            // 7. Restrained satin M Carbon Ceramic Gold brake calipers
            if (name.includes("calliper") || name.includes("caliper")) {
              m.color.set(0x9d701d);
              m.metalness = 0.60;
              m.roughness = 0.28;
              m.envMapIntensity = 0.72;
              m.needsUpdate = true;
              return m;
            }

            // 8. ADRO 2x2 twill carbon fiber aero kit (deep gloss carbon — zero grey washout)
            if (name.includes("carbon1")) {
              const carbonParams: THREE.MeshPhysicalMaterialParameters = {
                color: 0x22252b,
                map: carbonMaps.map,
                metalness: 0.16,
                roughness: 0.36,
                clearcoat: 0.48,
                clearcoatRoughness: 0.18,
                envMapIntensity: 0.30,
              };
              if (m.normalMap) {
                carbonParams.normalMap = m.normalMap;
              } else {
                carbonParams.bumpMap = carbonMaps.bumpMap;
                carbonParams.bumpScale = 0.004;
              }
              const carbon = new THREE.MeshPhysicalMaterial(carbonParams);
              carbon.name = m.name;
              return carbon;
            }

            // 9. Taillight ruby OLED red glass (ADRO phong1 — rich deep crimson, no neon bloom)
            if (name === "phong1" || name.includes("redlight")) {
              m.color.set(0x580707);
              m.emissive = new THREE.Color(0xa61212);
              m.emissiveIntensity = 0.95;
              m.roughness = 0.14;
              m.metalness = 0.08;
              m.envMapIntensity = 0.65;
              m.transparent = false;
              m.opacity = 1.0;
              m.needsUpdate = true;
              return m;
            }

            // 10. Multi-element headlights & taillights texture (subtle crisp neutral DRL glow only)
            if (name.includes("lightd")) {
              m.emissive = new THREE.Color(0xdbe2ec);
              m.emissiveMap = m.map;
              m.emissiveIntensity = 0.34;
              m.roughness = 0.16;
              m.metalness = 0.25;
              m.envMapIntensity = 0.68;
              m.needsUpdate = true;
              return m;
            }

            // 11. Real alpha-cutout honeycomb grilles (deep matte black)
            if (name.includes("grillealpha")) {
              m.color.set(0x0b0d11);
              m.alphaTest = 0.3;
              m.side = THREE.DoubleSide;
              m.metalness = 0.08;
              m.roughness = 0.68;
              m.envMapIntensity = 0.14;
              m.needsUpdate = true;
              return m;
            }

            // 12. Solid grilles, intake blades, base underbody, hood vents (stealth matte obsidian)
            if (name.includes("grille") || name.includes("base_material")) {
              m.color.set(0x07080b);
              m.metalness = 0.08;
              m.roughness = 0.72;
              m.envMapIntensity = 0.12;
              m.needsUpdate = true;
              return m;
            }

            // 13. Real 3D Interior cabin, seats, steering wheel & engine bay (shaded realistically behind smoked glass)
            if (name.includes("interior") || name.includes("engine")) {
              m.color.multiplyScalar(0.55);
              m.metalness = 0.04;
              m.roughness = 0.88;
              m.envMapIntensity = 0.16;
              m.transparent = false;
              m.opacity = 1.0;
              m.needsUpdate = true;
              return m;
            }

            // 14. Badges, BMW roundels, wing badges, manufacturer plate (preserve crisp textures & normals)
            if (name.includes("badge") || name.includes("plate")) {
              m.roughness = 0.28;
              m.metalness = 0.48;
              m.envMapIntensity = 0.72;
              m.transparent = false;
              m.alphaTest = name.includes("badge") ? 0.35 : 0;
              m.needsUpdate = true;
              return m;
            }

            m.roughness = Math.max(m.roughness, 0.38);
            m.envMapIntensity = 0.36;
            return m;
          });
          obj.material = Array.isArray(obj.material) ? upgraded : upgraded[0];
          const primaryMat = upgraded[0];
          if (!(primaryMat instanceof THREE.MeshPhysicalMaterial && primaryMat.transparent)) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });

        // Seat wheels flush at exact y = 0
        const fittedBox = new THREE.Box3().setFromObject(model);
        model.position.y -= fittedBox.min.y;
        carPivot.add(model);

        // Attach grounded chassis underbody AO shadow + 4 exact per-tire contact patches directly to carPivot!
        const fittedSize = new THREE.Vector3();
        fittedBox.getSize(fittedSize);
        const isXLong = fittedSize.x >= fittedSize.z;
        scanAxisIsX = isXLong;
        scanGroup.rotation.y = isXLong ? 0 : Math.PI / 2;

        const bodyAoGeo = new THREE.PlaneGeometry(isXLong ? 5.25 : 2.42, isXLong ? 2.42 : 5.25);
        const bodyAoMat = new THREE.MeshBasicMaterial({ map: bodyShadowTex, transparent: true, opacity: 0.92, depthWrite: false });
        const bodyAo = new THREE.Mesh(bodyAoGeo, bodyAoMat);
        bodyAo.rotation.x = -Math.PI / 2;
        bodyAo.position.y = 0.004;
        carPivot.add(bodyAo);
        extraDisposables.push(bodyAoGeo, bodyAoMat);

        const tirePoints = computeTireFootprints(model, carPivot);
        const tireAoGeo = new THREE.PlaneGeometry(isXLong ? 1.00 : 0.62, isXLong ? 0.62 : 1.00);
        const tireAoMat = new THREE.MeshBasicMaterial({ map: tireShadowTex, transparent: true, opacity: 0.96, depthWrite: false });
        extraDisposables.push(tireAoGeo, tireAoMat);
        for (const pt of tirePoints) {
          const patch = new THREE.Mesh(tireAoGeo, tireAoMat);
          patch.rotation.x = -Math.PI / 2;
          patch.position.copy(pt);
          carPivot.add(patch);
        }


        // Dynamic headlight & taillight wet-floor light spills positioned at front (+Z) and rear (-Z)
        const carLenIsX = fittedSize.x >= fittedSize.z;
        const halfLen = (carLenIsX ? fittedSize.x : fittedSize.z) * 0.5;
        const frontSpillGeo = new THREE.PlaneGeometry(3.8, 3.2);
        const frontSpillMat = new THREE.MeshBasicMaterial({ map: headSpillTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
        const frontSpill = new THREE.Mesh(frontSpillGeo, frontSpillMat);
        frontSpill.rotation.x = -Math.PI / 2;
        frontSpill.position.set(carLenIsX ? halfLen + 0.72 : 0, 0.007, carLenIsX ? 0 : halfLen + 0.72);
        carPivot.add(frontSpill);
        const rearSpillGeo = new THREE.PlaneGeometry(3.2, 2.6);
        const rearSpillMat = new THREE.MeshBasicMaterial({ map: tailSpillTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
        const rearSpill = new THREE.Mesh(rearSpillGeo, rearSpillMat);
        rearSpill.rotation.x = -Math.PI / 2;
        rearSpill.position.set(carLenIsX ? -(halfLen + 0.52) : 0, 0.007, carLenIsX ? 0 : -(halfLen + 0.52));
        carPivot.add(rearSpill);
        extraDisposables.push(frontSpillGeo, frontSpillMat, rearSpillGeo, rearSpillMat);

        applyPaint(stateRef.current.paint);
        modelLoaded = true;
        setLoadProgress(100);
        setModelReady(true);
      },
      (evt) => {
        if (evt.total > 0) setLoadProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
      },
      () => {
        if (!isDisposed) setLoadError("Could not load BMW M4 3D model (/models/bmw_m4.glb).");
      }
    );

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (showroomMode && !isDragging) {
        const next = computeFraming(w, h);
        defaultCamPos.copy(next.pos);
        defaultTarget.copy(next.target);
        camera.position.copy(next.pos);
        controls.target.copy(next.target);
        controls.update();
      }
    });
    resizeObserver.observe(container);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let surgeSmooth = defaultSurge ? 1 : 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;
      const { surge: isSurge, scanActive: isScan, autoOrbit: isOrbit } = stateRef.current;

      surgeSmooth = THREE.MathUtils.lerp(surgeSmooth, isSurge ? 1.0 : 0.0, 0.045);
      sheenUniforms.uTime.value = elapsed;
      sheenUniforms.uSurge.value = surgeSmooth;

      if (showroomMode) {
        if (isOrbit && !isDragging && modelLoaded) {
          carPivot.rotation.y += (isSurge ? 0.28 : 0.11) * dt;
        }
        controls.autoRotate = false;
      } else {
        controls.autoRotate = isOrbit && !isDragging;
        controls.autoRotateSpeed = isSurge ? 1.15 : 0.4;
      }

      scanGroup.visible = isScan;
      if (isScan) {
        const offset = Math.sin(elapsed * 1.05) * 2.32;
        scanGroup.position.set(scanAxisIsX ? offset : 0, 0, scanAxisIsX ? 0 : offset);
      }

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      isDisposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener("start", handleStart);
      controls.removeEventListener("end", handleEnd);
      controls.dispose();
      gallery.dispose();
      studioEnv.dispose();
      bodyShadowTex.dispose();
      tireShadowTex.dispose();
      headSpillTex.dispose();
      tailSpillTex.dispose();
      flakeMaps.dispose();
      carbonMaps.dispose();
      extraDisposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, [compact, defaultScan, defaultSurge, showroomMode]);

  return (
    <div
      className={cn(
        "overflow-hidden select-none cursor-grab active:cursor-grabbing bg-[#080a0e]",
        !className?.includes("absolute") && !className?.includes("fixed") && "relative",
        className
      )}
    >
      <div ref={containerRef} className="absolute inset-0 w-full h-full" />

      {!modelReady && !loadError && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#080a0e]/90 backdrop-blur-md">
          <p className="font-[var(--font-display)] text-sm font-semibold tracking-wider uppercase text-white">
            Loading BMW M4 Studio
          </p>
          <div className="mt-3 h-1 w-44 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 transition-all duration-200"
              style={{ width: `${Math.max(8, loadProgress)}%` }}
            />
          </div>
          <p className="mt-2 font-mono text-[11px] text-slate-300 tabular-nums">{loadProgress}%</p>
        </div>
      )}

      {loadError && (
        <div className="absolute inset-0 z-20 flex items-center justify-center p-6 text-center text-xs text-slate-300">
          {loadError}
        </div>
      )}

      {showHud && (
        <div className="pointer-events-none absolute top-3.5 left-3.5 right-3.5 z-10 flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="rounded-full border border-white/12 bg-[#070a10]/72 backdrop-blur-xl px-3.5 py-1.5 flex items-center gap-2 shadow-lg">
              <span className="font-[var(--font-display)] text-xs font-semibold tracking-wide text-white">BMW M4</span>
              <span className="h-3 w-px bg-white/18" />
              <span className="font-mono text-[10px] uppercase tracking-wider text-slate-300">Competition · G82</span>
            </div>
            {plateBadge && (
              <span className="rounded-full border border-white/12 bg-[#070a10]/72 backdrop-blur-xl px-3 py-1.5 font-mono text-[10px] font-semibold text-slate-200">
                {plateBadge}
              </span>
            )}
          </div>
          <div className="rounded-full border border-white/12 bg-[#070a10]/72 backdrop-blur-xl px-3 py-1.5 inline-flex items-center gap-1.5 text-[10px] font-medium text-emerald-300">
            <span className="live-dot" /> STUDIO 3D
          </div>
        </div>
      )}

      {showControls && (
        <div className="absolute bottom-3.5 left-3.5 right-3.5 z-10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 rounded-full border border-white/12 bg-[#070a10]/75 backdrop-blur-2xl px-2 py-1.5 shadow-xl">
            {BMW_PAINTS.map((p) => (
              <button
                key={p.id}
                type="button"
                title={p.label}
                onClick={(e) => { e.stopPropagation(); setPaint(p); }}
                className={cn(
                  "h-5 w-5 rounded-full border transition-all duration-200 cursor-pointer",
                  paint.id === p.id ? "border-white scale-115 ring-2 ring-white/35" : "border-white/25 hover:scale-110"
                )}
                style={{ background: p.swatch }}
              />
            ))}
            <span className="hidden sm:inline pl-1.5 pr-1 text-[10px] font-medium text-slate-200 whitespace-nowrap">
              {paint.label}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setAutoOrbit((v) => !v); }}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium backdrop-blur-2xl transition-all cursor-pointer",
                autoOrbit ? "border-white/28 bg-white/14 text-white" : "border-white/12 bg-[#070a10]/68 text-slate-300 hover:border-white/25"
              )}
            >
              <RotateCw className={cn("h-3.5 w-3.5", autoOrbit && "animate-spin")} style={{ animationDuration: "12s" }} />
              Orbit
            </button>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setScanActive((v) => !v); }}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium backdrop-blur-2xl transition-all cursor-pointer",
                scanActive ? "border-sky-400/50 bg-sky-500/20 text-sky-100" : "border-white/12 bg-[#070a10]/68 text-slate-300 hover:border-white/25"
              )}
            >
              <ScanLine className="h-3.5 w-3.5" /> Scan
            </button>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setSurge((v) => !v); }}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium backdrop-blur-2xl transition-all cursor-pointer",
                surge ? "border-emerald-300/50 bg-emerald-500/20 text-emerald-100" : "border-white/12 bg-[#070a10]/68 text-slate-300 hover:border-white/25"
              )}
            >
              <Waves className="h-3.5 w-3.5" /> {surge ? "Ripples ON" : "Ripples"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
});
