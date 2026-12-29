import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { RotateCw, ScanLine, Waves } from "lucide-react";
import { createStudioEnvironment } from "./createStudioEnvironment";
import { buildGalleryStudio } from "./showroomProps";
import { LIQUID_SHEEN_FRAGMENT, LIQUID_SHEEN_VERTEX } from "./liquidShaders";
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
  { id: "iom_green", label: "Isle of Man Green", hex: "#0c6e4e", metalness: 0.72, roughness: 0.20, clearcoat: 1.0, accent: "#14b8a6", swatch: "linear-gradient(135deg,#10b981,#06402f)" },
  { id: "sapphire", label: "Black Sapphire", hex: "#11161f", metalness: 0.88, roughness: 0.16, clearcoat: 1.0, accent: "#38bdf8", swatch: "linear-gradient(135deg,#334155,#05070c)" },
  { id: "portimao", label: "Frozen Portimao Blue", hex: "#104599", metalness: 0.68, roughness: 0.34, clearcoat: 0.42, accent: "#38bdf8", swatch: "linear-gradient(135deg,#38bdf8,#172554)" },
  { id: "toronto", label: "Toronto Red", hex: "#a31919", metalness: 0.76, roughness: 0.20, clearcoat: 1.0, accent: "#f97316", swatch: "linear-gradient(135deg,#ef4444,#5c0b0b)" },
  { id: "brooklyn", label: "Brooklyn Grey", hex: "#8d97a4", metalness: 0.46, roughness: 0.22, clearcoat: 1.0, accent: "#38bdf8", swatch: "linear-gradient(135deg,#e2e8f0,#475569)" },
  { id: "factory", label: "M Motorsport White", hex: null, metalness: 0.32, roughness: 0.22, clearcoat: 1.0, accent: "#22d3ee", swatch: "linear-gradient(135deg,#ffffff 35%,#1d4ed8 65%,#dc2626 100%)" },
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
    const isTire = mats.some((m) => (m.name || "").toLowerCase().includes("m8rim001"));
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
    renderer.toneMappingExposure = showroomMode ? 1.22 : 1.14;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x06090f);
    scene.fog = new THREE.Fog(0x06090f, showroomMode ? 15 : 11, showroomMode ? 36 : 26);

    const studioEnv = createStudioEnvironment(renderer);
    scene.environment = studioEnv.texture;
    scene.environmentIntensity = showroomMode ? 1.38 : 1.24;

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

    // Real-time planar mirror floor (dark wet slate automotive gallery)
    const mirrorGeo = new THREE.CircleGeometry(24, 64);
    const mirror = new Reflector(mirrorGeo, {
      clipBias: 0.004,
      textureWidth: Math.min(2048, Math.max(1024, Math.round(width * 1.5))),
      textureHeight: Math.min(2048, Math.max(1024, Math.round(height * 1.5))),
      color: 0x687686,
    });
    mirror.rotation.x = -Math.PI / 2;
    mirror.position.y = -0.002;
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

    // Photographic studio lighting rig (calibrated neutral-warm key + cool fill + rim)
    scene.add(new THREE.HemisphereLight(0xd8e4f2, 0x090d14, 0.68));

    const keyLight = new THREE.DirectionalLight(0xfffaf2, 1.95);
    keyLight.position.set(stageShiftX + 5.5, 9.5, 6.2);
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

    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.85);
    fillLight.position.set(stageShiftX - 6.5, 4.8, -5.0);
    scene.add(fillLight);

    const accentRim = new THREE.DirectionalLight(0xcfe9f8, 0.82);
    accentRim.position.set(stageShiftX - 5.2, 3.0, 5.8);
    scene.add(accentRim);

    // Car pivot sits directly at y = 0 on the wet dark concrete gallery floor
    const carPivot = new THREE.Group();
    carPivot.position.set(stageShiftX, 0, 0);
    if (showroomMode) {
      carPivot.rotation.y = -0.56;
    }
    scene.add(carPivot);

    // Feathered contact shadow textures (reused & disposed cleanly)
    const bodyShadowTex = createSoftEllipseTexture(0.88, 0.56, 0.54);
    const tireShadowTex = createSoftEllipseTexture(0.95, 0.45, 0.64);
    const headSpillTex = createLightSpillTexture("218, 236, 255", 0.24);
    const tailSpillTex = createLightSpillTexture("225, 38, 38", 0.20);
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

    const applyPaint = (p: BmwPaint) => {
      const accentCol = new THREE.Color(p.accent);
      sheenUniforms.uAccent.value.copy(accentCol);
      accentRim.color.copy(p.id === "iom_green" ? new THREE.Color(0xcff3ec) : new THREE.Color(0xdbeafe));

      for (const mat of bodyMaterials) {
        if (p.hex === null) {
          const orig = origBody.get(mat);
          if (orig) {
            mat.color.copy(orig.color);
            mat.map = orig.map;
            mat.metalness = p.metalness;
            mat.roughness = p.roughness;
            mat.clearcoat = p.clearcoat;
            mat.clearcoatRoughness = 0.05;
            mat.needsUpdate = true;
          }
        } else {
          mat.map = null;
          mat.color.set(p.hex);
          mat.metalness = p.metalness;
          mat.roughness = p.roughness;
          mat.clearcoat = p.clearcoat;
          mat.clearcoatRoughness = p.id === "portimao" ? 0.24 : 0.032;
          mat.iridescence = p.id === "iom_green" || p.id === "toronto" ? 0.16 : p.id === "portimao" ? 0.08 : 0.05;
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

            // 1. Body shell paint panels (all 4 materials unified so full car switches paint cleanly)
            if (name.includes("body151") || name.includes("mesheszx1") || name.includes("white41") || name.includes("livery")) {
              const phys = new THREE.MeshPhysicalMaterial({
                color: m.color.clone(),
                map: m.map,
                normalMap: flakeMaps.normalMap,
                normalScale: new THREE.Vector2(0.06, 0.06),
                roughnessMap: flakeMaps.roughnessMap,
                metalness: 0.74,
                roughness: 0.20,
                clearcoat: 1.0,
                clearcoatRoughness: 0.032,
                iridescence: 0.14,
                iridescenceIOR: 1.38,
                specularIntensity: 1.0,
                reflectivity: 1.0,
                envMapIntensity: 1.5,
              });
              phys.name = m.name;
              origBody.set(phys, { color: m.color.clone(), map: m.map });
              bodyMaterials.push(phys);
              return phys;
            }

            // 2. Outer headlight & taillight clear polycarbonate glass
            if (name.includes("headlight51")) {
              const glass = new THREE.MeshPhysicalMaterial({
                color: 0x0a0e14,
                metalness: 0.08,
                roughness: 0.04,
                clearcoat: 1.0,
                clearcoatRoughness: 0.02,
                transparent: true,
                opacity: 0.24,
                envMapIntensity: 1.6,
                depthWrite: false,
              });
              glass.name = m.name;
              return glass;
            }

            // 3. Smoked automotive cabin windows
            if (name.includes("window")) {
              const win = new THREE.MeshPhysicalMaterial({
                color: 0x03050a,
                metalness: 0.10,
                roughness: 0.06,
                clearcoat: 1.0,
                clearcoatRoughness: 0.03,
                transparent: true,
                opacity: 0.92,
                envMapIntensity: 0.95,
              });
              win.name = m.name;
              return win;
            }

            // 4. Tires MUST be matched BEFORE forged rims (`m8rim001` vs `m8rim`) — matte vulcanized rubber!
            if (name.includes("m8rim001")) {
              m.color.set(0x454950);
              m.metalness = 0.02;
              m.roughness = 0.88;
              m.envMapIntensity = 0.22;
              m.needsUpdate = true;
              return m;
            }

            // 5. Forged M alloy rims & brake rotors
            if (name.includes("m8rim")) {
              m.color.set(0xbec6d2);
              m.metalness = 0.90;
              m.roughness = 0.22;
              m.envMapIntensity = 1.25;
              m.needsUpdate = true;
              return m;
            }

            // 6. Brushed aluminum trim (removes Sketchfab greenish tint on chrome51)
            if (name.includes("chrome")) {
              m.color.set(0xc2cad4);
              m.metalness = 0.88;
              m.roughness = 0.24;
              m.envMapIntensity = 1.15;
              m.needsUpdate = true;
              return m;
            }

            // 7. Anodized M Carbon Gold brake calipers
            if (name.includes("caliper")) {
              m.color.set(0xc9972c);
              m.metalness = 0.68;
              m.roughness = 0.26;
              m.envMapIntensity = 1.05;
              m.needsUpdate = true;
              return m;
            }

            // 8. Front BMW G82 Angel-Eye DRL signatures
            if (name === "meshesled111mtl") {
              m.map = null;
              m.emissiveMap = null;
              m.color.set(0xf8fbff);
              m.emissive = new THREE.Color(0xeaf5ff);
              m.emissiveIntensity = 2.8;
              m.roughness = 0.10;
              m.needsUpdate = true;
              return m;
            }

            // 9. Secondary LED trim / indicators (restrained, no blowout)
            if (name === "meshesled11mtl") {
              m.metalness = 0.2;
              m.roughness = 0.24;
              m.envMapIntensity = 0.8;
              m.needsUpdate = true;
              return m;
            }

            // 10. Front headlight chrome projector housings
            if (name.includes("light51")) {
              m.metalness = 0.65;
              m.roughness = 0.22;
              m.envMapIntensity = 1.1;
              m.needsUpdate = true;
              return m;
            }

            // 11. Rear OLED ruby taillights ONLY (never lower bumper diffuser `tail71`!)
            if (name.includes("redlight")) {
              m.color.set(0x990f0f);
              m.emissive = new THREE.Color(0xc91a1a);
              m.emissiveIntensity = 1.55;
              m.roughness = 0.14;
              m.needsUpdate = true;
              return m;
            }

            // 12. Rear lower exhaust/diffuser trim
            if (name.includes("tail71")) {
              m.color.set(0x1b1e24);
              m.metalness = 0.55;
              m.roughness = 0.36;
              m.envMapIntensity = 0.7;
              m.needsUpdate = true;
              return m;
            }

            // 13. Dark stealth radiator/intercooler mesh behind bumper ducts
            if (name.includes("raidiator")) {
              m.color.set(0x14181f);
              m.metalness = 0.35;
              m.roughness = 0.62;
              m.envMapIntensity = 0.4;
              m.needsUpdate = true;
              return m;
            }

            // 14. Dry 2x2 twill carbon fiber (splitter, mirror caps, pillars, diffuser trim)
            if (name.includes("black") || name.includes("pillar") || name.includes("ff41")) {
              const carbon = new THREE.MeshPhysicalMaterial({
                color: 0xffffff,
                map: carbonMaps.map,
                bumpMap: carbonMaps.bumpMap,
                bumpScale: 0.008,
                metalness: 0.28,
                roughness: 0.40,
                clearcoat: 0.55,
                clearcoatRoughness: 0.22,
                envMapIntensity: 0.72,
              });
              carbon.name = m.name;
              return carbon;
            }

            // 15. Matte black kidney grille mesh
            if (name.includes("piggrill")) {
              m.color.set(0x1a1e24);
              m.metalness = 0.30;
              m.roughness = 0.54;
              m.envMapIntensity = 0.48;
              m.needsUpdate = true;
              return m;
            }

            // 14. Interior leather / alcantara / engine bay
            if (name.includes("interior") || name.includes("dash") || name.includes("engine")) {
              m.metalness = 0.05;
              m.roughness = 0.82;
              m.envMapIntensity = 0.35;
              m.needsUpdate = true;
              return m;
            }

            m.roughness = Math.max(m.roughness, 0.32);
            m.envMapIntensity = 0.58;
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

        const bodyAoGeo = new THREE.PlaneGeometry(isXLong ? 5.15 : 2.38, isXLong ? 2.38 : 5.15);
        const bodyAoMat = new THREE.MeshBasicMaterial({ map: bodyShadowTex, transparent: true, opacity: 0.86, depthWrite: false });
        const bodyAo = new THREE.Mesh(bodyAoGeo, bodyAoMat);
        bodyAo.rotation.x = -Math.PI / 2;
        bodyAo.position.y = 0.004;
        carPivot.add(bodyAo);
        extraDisposables.push(bodyAoGeo, bodyAoMat);

        const tirePoints = computeTireFootprints(model, carPivot);
        const tireAoGeo = new THREE.PlaneGeometry(isXLong ? 0.96 : 0.58, isXLong ? 0.58 : 0.96);
        const tireAoMat = new THREE.MeshBasicMaterial({ map: tireShadowTex, transparent: true, opacity: 0.94, depthWrite: false });
        extraDisposables.push(tireAoGeo, tireAoMat);
        for (const pt of tirePoints) {
          const patch = new THREE.Mesh(tireAoGeo, tireAoMat);
          patch.rotation.x = -Math.PI / 2;
          patch.position.copy(pt);
          carPivot.add(patch);
        }

        // Dynamic headlight & taillight wet-floor light spill pools derived directly from GLB light meshes
        carPivot.updateMatrixWorld(true);
        const invPivot = new THREE.Matrix4().copy(carPivot.matrixWorld).invert();
        const addLightSpill = (matchName: string, tex: THREE.CanvasTexture, radiusX: number, radiusZ: number, pushOut: number) => {
          const localBox = new THREE.Box3();
          const tmpBox = new THREE.Box3();
          model.traverse((obj) => {
            if (!(obj instanceof THREE.Mesh)) return;
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            if (!mats.some((mm) => (mm.name || "").toLowerCase().includes(matchName))) return;
            obj.geometry.computeBoundingBox();
            if (!obj.geometry.boundingBox) return;
            tmpBox.copy(obj.geometry.boundingBox).applyMatrix4(new THREE.Matrix4().multiplyMatrices(invPivot, obj.matrixWorld));
            localBox.union(tmpBox);
          });
          if (localBox.isEmpty()) return;
          const c = new THREE.Vector3();
          localBox.getCenter(c);
          const dir = c.clone().setY(0).normalize();
          const spillGeo = new THREE.PlaneGeometry(radiusX, radiusZ);
          const spillMat = new THREE.MeshBasicMaterial({
            map: tex,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          });
          const spill = new THREE.Mesh(spillGeo, spillMat);
          spill.rotation.x = -Math.PI / 2;
          spill.position.set(c.x + dir.x * pushOut, 0.007, c.z + dir.z * pushOut);
          carPivot.add(spill);
          extraDisposables.push(spillGeo, spillMat);
        };
        addLightSpill("meshesled111mtl", headSpillTex, 3.6, 3.0, 0.85);
        addLightSpill("meshesredlight1mtl", tailSpillTex, 3.2, 2.8, 0.65);

        applyPaint(stateRef.current.paint);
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
        if (isOrbit && !isDragging) {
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
        "overflow-hidden select-none cursor-grab active:cursor-grabbing bg-[#06090f]",
        !className?.includes("absolute") && !className?.includes("fixed") && "relative",
        className
      )}
    >
      <div ref={containerRef} className="absolute inset-0 w-full h-full" />

      {!modelReady && !loadError && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#06090f]/90 backdrop-blur-md">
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
