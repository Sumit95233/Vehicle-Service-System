import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { RotateCw, ScanLine, Waves } from "lucide-react";
import { createStudioEnvironment } from "./createStudioEnvironment";
import { buildGalleryStudio } from "./showroomProps";
import { LIQUID_SHEEN_FRAGMENT, LIQUID_SHEEN_VERTEX, SOFT_FLOOR_REFLECTOR_SHADER } from "./liquidShaders";
import { createCarbonFiberMaps, createLightSpillTexture, createMetallicFlakeMaps } from "./proceduralTextures";
import {
  applyBmwMaterials,
  applyFerrariMaterials,
  BMW_PAINTS,
  convertAoToAlphaShadow,
  FERRARI_PAINTS,
  getPaintsForVariant,
  type CarModelVariant,
  type CarPaint,
} from "./carMaterialSetup";
import { cn } from "../../lib/format";

export { BMW_PAINTS, FERRARI_PAINTS, getPaintsForVariant };
export type { CarModelVariant, CarPaint as BmwPaint };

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
  modelVariant?: CarModelVariant;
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
    { sumX: 0, sumZ: 0, count: 0 }, { sumX: 0, sumZ: 0, count: 0 },
    { sumX: 0, sumZ: 0, count: 0 }, { sumX: 0, sumZ: 0, count: 0 },
  ];
  const v = new THREE.Vector3();
  model.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const isTire = mats.some((m) => { const n = (m.name || "").toLowerCase(); return n.includes("tireblur") || n.includes("m8rim001") || n === "tires"; });
    if (!isTire) return;
    const pos = obj.geometry.getAttribute("position");
    if (!pos) return;
    const matToTarget = new THREE.Matrix4().multiplyMatrices(invTarget, obj.matrixWorld);
    const step = Math.max(1, Math.floor(pos.count / 1600));
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(matToTarget);
      if (v.y > 0.22) continue;
      const idx = (v.x >= 0 ? 2 : 0) + (v.z >= 0 ? 1 : 0);
      buckets[idx].sumX += v.x; buckets[idx].sumZ += v.z; buckets[idx].count += 1;
    }
  });
  const centers = buckets.filter((b) => b.count > 0).map((b) => new THREE.Vector3(b.sumX / b.count, 0.006, b.sumZ / b.count));
  return centers.length === 4 ? centers : [
    new THREE.Vector3(-1.4, 0.006, -0.84), new THREE.Vector3(-1.4, 0.006, 0.84),
    new THREE.Vector3(1.4, 0.006, -0.84), new THREE.Vector3(1.4, 0.006, 0.84),
  ];
}

export const CarShowcase3D = forwardRef<CarShowcaseHandle, CarShowcase3DProps>(function CarShowcase3D(
  { className, compact = false, modelVariant = "bmw", defaultPaletteId, showControls = true, showHud = true, showroomMode = false, defaultSurge = false, defaultScan = false, plateBadge },
  ref
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const paints = getPaintsForVariant(modelVariant);
  const [paint, setPaint] = useState<CarPaint>(() => paints.find((p) => p.id === defaultPaletteId) || paints[0]);
  const [surge, setSurge] = useState(defaultSurge);
  const [scanActive, setScanActive] = useState(defaultScan);
  const [autoOrbit, setAutoOrbit] = useState(true);
  const [loadProgress, setLoadProgress] = useState(0);
  const [modelReady, setModelReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    const next = getPaintsForVariant(modelVariant);
    setPaint(next.find((p) => p.id === defaultPaletteId) || next[0]);
  }, [modelVariant, defaultPaletteId]);

  const stateRef = useRef({ surge, scanActive, autoOrbit, paint });
  stateRef.current = { surge, scanActive, autoOrbit, paint };
  const applyPaintRef = useRef<((p: CarPaint) => void) | null>(null);
  const cameraActionsRef = useRef<{ zoomIn: () => void; zoomOut: () => void; resetView: () => void } | null>(null);

  useEffect(() => { applyPaintRef.current?.(paint); }, [paint]);

  useImperativeHandle(ref, () => ({
    zoomIn: () => cameraActionsRef.current?.zoomIn(),
    zoomOut: () => cameraActionsRef.current?.zoomOut(),
    resetView: () => cameraActionsRef.current?.resetView(),
    toggleOrbit: () => { const n = !stateRef.current.autoOrbit; setAutoOrbit(n); return n; },
    toggleScan: () => { const n = !stateRef.current.scanActive; setScanActive(n); return n; },
    toggleRipples: () => { const n = !stateRef.current.surge; setSurge(n); return n; },
    setPaintById: (id: string) => { const f = getPaintsForVariant(modelVariant).find((p) => p.id === id); if (f) setPaint(f); },
  }), [modelVariant]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    setModelReady(false); setLoadProgress(0); setLoadError(null);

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
    renderer.toneMappingExposure = modelVariant === "ferrari" ? (showroomMode ? 0.94 : 0.90) : (showroomMode ? 0.88 : 0.85);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x080a0e);
    scene.fog = new THREE.Fog(0x090c11, showroomMode ? 22 : 16, showroomMode ? 52 : 38);

    const studioEnv = createStudioEnvironment(renderer, (hdrTex) => { scene.environment = hdrTex; });
    scene.environment = studioEnv.texture;
    scene.environmentIntensity = modelVariant === "ferrari" ? 0.72 : showroomMode ? 0.56 : 0.54;

    const stageShiftX = showroomMode ? -0.68 : 0;
    const computeFraming = (w: number, h: number) => {
      const aspect = w / Math.max(h, 1);
      if (showroomMode) {
        if (w < 1024) {
          const dist = aspect < 0.7 ? 10.6 : aspect < 1.1 ? 9.0 : 8.2;
          return { pos: new THREE.Vector3(stageShiftX + 1.0, 1.38, dist), target: new THREE.Vector3(stageShiftX, 0.52, 0) };
        }
        return { pos: new THREE.Vector3(0.88, 1.32, aspect < 1.45 ? 8.6 : 8.0), target: new THREE.Vector3(0.32, 0.52, 0) };
      }
      return { pos: new THREE.Vector3(compact ? 5.05 : 4.95, compact ? 1.24 : 1.26, compact ? 4.85 : 4.75), target: new THREE.Vector3(0, 0.44, 0) };
    };
    const initialFraming = computeFraming(width, height);
    const defaultCamPos = initialFraming.pos.clone();
    const defaultTarget = initialFraming.target.clone();

    const camera = new THREE.PerspectiveCamera(showroomMode ? 33 : compact ? 30 : 28, width / height, 0.1, 100);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.055;
    controls.enablePan = false;
    controls.minDistance = showroomMode ? 3.2 : 2.8;
    controls.maxDistance = showroomMode ? 12.8 : 9.2;
    controls.minPolarAngle = 0.22;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.target.copy(defaultTarget);
    controls.autoRotate = showroomMode ? false : stateRef.current.autoOrbit;
    controls.autoRotateSpeed = 0.45;
    controls.update();

    let isDragging = false;
    const handleStart = () => { isDragging = true; };
    const handleEnd = () => { isDragging = false; };
    controls.addEventListener("start", handleStart);
    controls.addEventListener("end", handleEnd);

    cameraActionsRef.current = {
      zoomIn: () => { const dir = camera.position.clone().sub(controls.target); camera.position.copy(controls.target).add(dir.normalize().multiplyScalar(Math.max(controls.minDistance, dir.length() * 0.82))); },
      zoomOut: () => { const dir = camera.position.clone().sub(controls.target); camera.position.copy(controls.target).add(dir.normalize().multiplyScalar(Math.min(controls.maxDistance, dir.length() * 1.2))); },
      resetView: () => { camera.position.copy(defaultCamPos); controls.target.copy(defaultTarget); controls.update(); },
    };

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

    const sheenUniforms = { uTime: { value: 0 }, uSurge: { value: defaultSurge ? 1 : 0 }, uAccent: { value: new THREE.Color(stateRef.current.paint.accent) } };
    const sheenGeo = new THREE.PlaneGeometry(42, 42);
    const sheenMat = new THREE.ShaderMaterial({ vertexShader: LIQUID_SHEEN_VERTEX, fragmentShader: LIQUID_SHEEN_FRAGMENT, uniforms: sheenUniforms, transparent: true, depthWrite: false });
    const liquidSheen = new THREE.Mesh(sheenGeo, sheenMat);
    liquidSheen.rotation.x = -Math.PI / 2;
    liquidSheen.position.set(stageShiftX, 0.002, 0);
    scene.add(liquidSheen);

    const gallery = buildGalleryStudio(showroomMode);
    gallery.group.position.x = stageShiftX;
    scene.add(gallery.group);

    scene.add(new THREE.HemisphereLight(0xcbd1da, 0x090b0f, modelVariant === "ferrari" ? 0.30 : 0.24));
    const keyLight = new THREE.DirectionalLight(0xf7f2eb, modelVariant === "ferrari" ? 2.05 : 1.85);
    keyLight.position.set(stageShiftX + 5.2, 9.2, 5.8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2; keyLight.shadow.camera.far = 26;
    const sc = 4.2;
    keyLight.shadow.camera.left = -sc; keyLight.shadow.camera.right = sc; keyLight.shadow.camera.top = sc; keyLight.shadow.camera.bottom = -sc;
    keyLight.shadow.bias = -0.0005; keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xd9dfe8, 0.40); fillLight.position.set(stageShiftX - 6.8, 4.4, -4.6); scene.add(fillLight);
    const accentRim = new THREE.DirectionalLight(0xe6ebf2, 0.58); accentRim.position.set(stageShiftX - 5.0, 2.9, 5.6); scene.add(accentRim);
    const backRim = new THREE.DirectionalLight(0xebeef2, 0.56); backRim.position.set(stageShiftX + 3.2, 3.8, -6.4); scene.add(backRim);

    const carPivot = new THREE.Group();
    carPivot.position.set(stageShiftX, 0, 0);
    if (showroomMode) carPivot.rotation.y = modelVariant === "ferrari" ? -2.52 : -0.56;
    scene.add(carPivot);

    const bodyShadowTex = createSoftEllipseTexture(0.92, 0.58, 0.60);
    const tireShadowTex = createSoftEllipseTexture(0.97, 0.48, 0.70);
    const headSpillTex = createLightSpillTexture("228, 232, 238", 0.075);
    const tailSpillTex = createLightSpillTexture("185, 32, 32", 0.07);
    const flakeMaps = createMetallicFlakeMaps(maxAniso);
    const carbonMaps = createCarbonFiberMaps(maxAniso);
    const extraDisposables: (THREE.BufferGeometry | THREE.Material)[] = [mirrorGeo, sheenGeo, sheenMat];
    const extraTextures: THREE.Texture[] = [];

    const scanGroup = new THREE.Group();
    const scanBarMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 });
    const postGeo = new THREE.BoxGeometry(0.014, 1.48, 0.014);
    const lPost = new THREE.Mesh(postGeo, scanBarMat); lPost.position.set(0, 0.74, 1.12);
    const rPost = new THREE.Mesh(postGeo, scanBarMat); rPost.position.set(0, 0.74, -1.12);
    const tBarGeo = new THREE.BoxGeometry(0.018, 0.014, 2.26);
    const tBar = new THREE.Mesh(tBarGeo, scanBarMat); tBar.position.set(0, 1.48, 0);
    const scanVeilGeo = new THREE.PlaneGeometry(2.22, 1.46);
    const scanVeilMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.045, side: THREE.DoubleSide, depthWrite: false });
    const scanVeil = new THREE.Mesh(scanVeilGeo, scanVeilMat);
    scanVeil.rotation.y = Math.PI / 2; scanVeil.position.y = 0.73;
    scanGroup.add(lPost, rPost, tBar, scanVeil);
    scanGroup.visible = defaultScan;
    carPivot.add(scanGroup);
    extraDisposables.push(scanBarMat, postGeo, tBarGeo, scanVeilGeo, scanVeilMat);

    let scanAxisIsX = true;
    let bodyMaterials: THREE.MeshPhysicalMaterial[] = [];
    let origBody = new Map<THREE.MeshPhysicalMaterial, { color: THREE.Color; map: THREE.Texture | null }>();
    let wheelMeshes: THREE.Object3D[] = [];
    let isDisposed = false;
    let modelLoaded = false;

    const applyPaint = (p: CarPaint) => {
      sheenUniforms.uAccent.value.copy(new THREE.Color(p.accent));
      accentRim.color.set(0xe6ebf2);
      for (const mat of bodyMaterials) {
        if (p.hex === null) {
          const orig = origBody.get(mat);
          if (orig) {
            mat.color.copy(orig.color); mat.map = orig.map; mat.metalness = p.metalness; mat.roughness = p.roughness;
            mat.clearcoat = p.clearcoat; mat.clearcoatRoughness = 0.055; mat.iridescence = 0.02; mat.needsUpdate = true;
          }
        } else {
          mat.map = null; mat.color.set(p.hex); mat.metalness = p.metalness; mat.roughness = p.roughness;
          mat.clearcoat = p.clearcoat; mat.clearcoatRoughness = p.id === "portimao" ? 0.26 : 0.036;
          mat.iridescence = p.id === "iom_green" || p.id === "toronto" || p.id === "rosso_corsa" ? 0.05 : 0.02; mat.needsUpdate = true;
        }
      }
    };
    applyPaintRef.current = applyPaint;

    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath("/draco/gltf/");
    const loader = new GLTFLoader();
    loader.setDRACOLoader(dracoLoader);
    const modelPath = modelVariant === "ferrari" ? "/models/ferrari.glb" : "/models/bmw_m4.glb";

    loader.load(
      modelPath,
      (gltf) => {
        if (isDisposed) return;
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3(); const center = new THREE.Vector3();
        box.getSize(size); box.getCenter(center);
        const scale = (modelVariant === "ferrari" ? 4.65 : 4.78) / Math.max(Math.max(size.x, size.z), 0.001);
        model.scale.setScalar(scale);
        model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

        const setup = modelVariant === "ferrari"
          ? applyFerrariMaterials(model, stateRef.current.paint, flakeMaps, carbonMaps)
          : applyBmwMaterials(model, maxAniso, flakeMaps, carbonMaps);
        bodyMaterials = setup.bodyMaterials;
        origBody = setup.origBody;
        wheelMeshes = setup.wheels;
        extraDisposables.push(...setup.disposables);

        const fittedBox = new THREE.Box3().setFromObject(model);
        model.position.y -= fittedBox.min.y;
        carPivot.add(model);
        const fittedSize = new THREE.Vector3(); fittedBox.getSize(fittedSize);
        const isXLong = fittedSize.x >= fittedSize.z;
        scanAxisIsX = isXLong; scanGroup.rotation.y = isXLong ? 0 : Math.PI / 2;

        const bodyAoGeo = new THREE.PlaneGeometry(isXLong ? 5.25 : 2.45, isXLong ? 2.45 : 5.25);
        const bodyAoMat = new THREE.MeshBasicMaterial({ map: bodyShadowTex, transparent: true, opacity: 0.94, depthWrite: false });
        const bodyAo = new THREE.Mesh(bodyAoGeo, bodyAoMat); bodyAo.rotation.x = -Math.PI / 2; bodyAo.position.y = 0.004;
        carPivot.add(bodyAo); extraDisposables.push(bodyAoGeo, bodyAoMat);
        const tireAoGeo = new THREE.PlaneGeometry(isXLong ? 1.02 : 0.66, isXLong ? 0.66 : 1.02);
        const tireAoMat = new THREE.MeshBasicMaterial({ map: tireShadowTex, transparent: true, opacity: 0.98, depthWrite: false });
        extraDisposables.push(tireAoGeo, tireAoMat);
        for (const pt of computeTireFootprints(model, carPivot)) {
          const patch = new THREE.Mesh(tireAoGeo, tireAoMat); patch.rotation.x = -Math.PI / 2; patch.position.copy(pt); carPivot.add(patch);
        }
        if (modelVariant === "ferrari") {
          const aoImg = new Image();
          aoImg.onload = () => {
            if (isDisposed) return;
            const aoTex = convertAoToAlphaShadow(aoImg); extraTextures.push(aoTex);
            const aoGeo = new THREE.PlaneGeometry(isXLong ? 5.75 : 2.95, isXLong ? 2.95 : 5.75);
            const aoMat = new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, opacity: 0.85, depthWrite: false });
            const aoMesh = new THREE.Mesh(aoGeo, aoMat);
            aoMesh.rotation.x = -Math.PI / 2; aoMesh.position.y = 0.005;
            if (isXLong) aoMesh.rotation.z = Math.PI / 2;
            carPivot.add(aoMesh); extraDisposables.push(aoGeo, aoMat);
          };
          aoImg.src = "/models/ferrari_ao.png";
        }

        const halfLen = (isXLong ? fittedSize.x : fittedSize.z) * 0.5;
        const frontSpillGeo = new THREE.PlaneGeometry(3.8, 3.2);
        const frontSpillMat = new THREE.MeshBasicMaterial({ map: headSpillTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
        const frontSpill = new THREE.Mesh(frontSpillGeo, frontSpillMat); frontSpill.rotation.x = -Math.PI / 2;
        frontSpill.position.set(isXLong ? halfLen + 0.72 : 0, 0.007, isXLong ? 0 : (modelVariant === "ferrari" ? -(halfLen + 0.72) : halfLen + 0.72));
        carPivot.add(frontSpill);
        const rearSpillGeo = new THREE.PlaneGeometry(3.2, 2.6);
        const rearSpillMat = new THREE.MeshBasicMaterial({ map: tailSpillTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
        const rearSpill = new THREE.Mesh(rearSpillGeo, rearSpillMat); rearSpill.rotation.x = -Math.PI / 2;
        rearSpill.position.set(isXLong ? -(halfLen + 0.52) : 0, 0.007, isXLong ? 0 : (modelVariant === "ferrari" ? halfLen + 0.52 : -(halfLen + 0.52)));
        carPivot.add(rearSpill);
        extraDisposables.push(frontSpillGeo, frontSpillMat, rearSpillGeo, rearSpillMat);

        applyPaint(stateRef.current.paint);
        modelLoaded = true; setLoadProgress(100); setModelReady(true);
      },
      (evt) => { if (evt.total > 0) setLoadProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100))); },
      () => { if (!isDisposed) setLoadError(`Could not load 3D model (${modelPath}).`); }
    );

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || 640; const h = container.clientHeight || 420;
      camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h);
      if (showroomMode && !isDragging) {
        const next = computeFraming(w, h);
        defaultCamPos.copy(next.pos); defaultTarget.copy(next.target);
        camera.position.copy(next.pos); controls.target.copy(next.target); controls.update();
      }
    });
    resizeObserver.observe(container);

    let rafId = 0; let lastTime = performance.now(); let elapsed = 0; let surgeSmooth = defaultSurge ? 1 : 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const now = performance.now(); const dt = Math.min((now - lastTime) / 1000, 0.05); lastTime = now; elapsed += dt;
      const { surge: isSurge, scanActive: isScan, autoOrbit: isOrbit } = stateRef.current;
      surgeSmooth = THREE.MathUtils.lerp(surgeSmooth, isSurge ? 1.0 : 0.0, 0.045);
      sheenUniforms.uTime.value = elapsed; sheenUniforms.uSurge.value = surgeSmooth;
      if (showroomMode) { if (isOrbit && !isDragging && modelLoaded) carPivot.rotation.y += (isSurge ? 0.30 : 0.14) * dt; controls.autoRotate = false; }
      else { controls.autoRotate = isOrbit && !isDragging; controls.autoRotateSpeed = isSurge ? 1.15 : 0.45; }
      if (isSurge && wheelMeshes.length > 0) for (const w of wheelMeshes) w.rotation.x -= dt * Math.PI * 2;
      scanGroup.visible = isScan;
      if (isScan) { const offset = Math.sin(elapsed * 1.05) * 2.25; scanGroup.position.set(scanAxisIsX ? offset : 0, 0, scanAxisIsX ? 0 : offset); }
      controls.update(); renderer.render(scene, camera);
    };
    animate();

    return () => {
      isDisposed = true; cancelAnimationFrame(rafId); resizeObserver.disconnect(); dracoLoader.dispose();
      controls.removeEventListener("start", handleStart); controls.removeEventListener("end", handleEnd); controls.dispose();
      gallery.dispose(); studioEnv.dispose(); bodyShadowTex.dispose(); tireShadowTex.dispose();
      headSpillTex.dispose(); tailSpillTex.dispose(); flakeMaps.dispose(); carbonMaps.dispose();
      extraTextures.forEach((t) => t.dispose()); extraDisposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, [compact, defaultScan, defaultSurge, modelVariant, showroomMode]);

  return (
    <div className={cn("overflow-hidden select-none cursor-grab active:cursor-grabbing bg-[#080a0e]", !className?.includes("absolute") && !className?.includes("fixed") && "relative", className)}>
      <div ref={containerRef} className="absolute inset-0 w-full h-full" />
      {!modelReady && !loadError && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#080a0e]/90 backdrop-blur-md">
          <p className="font-[var(--font-display)] text-sm font-semibold tracking-wider uppercase text-white">
            {modelVariant === "ferrari" ? "Loading Ferrari 458 360°" : "Loading BMW M4 360°"}
          </p>
          <div className="mt-3 h-1 w-44 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 transition-all duration-200" style={{ width: `${Math.max(8, loadProgress)}%` }} />
          </div>
          <p className="mt-2 font-mono text-[11px] text-slate-300 tabular-nums">{loadProgress}%</p>
        </div>
      )}
      {loadError && <div className="absolute inset-0 z-20 flex items-center justify-center p-6 text-center text-xs text-slate-300">{loadError}</div>}
      {showHud && (
        <div className="pointer-events-none absolute top-3.5 left-3.5 right-3.5 z-10 flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="rounded-full border border-white/12 bg-[#070a10]/72 backdrop-blur-xl px-3.5 py-1.5 flex items-center gap-2 shadow-lg">
              <span className="font-[var(--font-display)] text-xs font-semibold tracking-wide text-white">{modelVariant === "ferrari" ? "Ferrari 458" : "BMW M4"}</span>
              <span className="h-3 w-px bg-white/18" />
              <span className="font-mono text-[10px] uppercase tracking-wider text-slate-300">{modelVariant === "ferrari" ? "Italia · 360°" : "Competition · G82"}</span>
            </div>
            {plateBadge && <span className="rounded-full border border-white/12 bg-[#070a10]/72 backdrop-blur-xl px-3 py-1.5 font-mono text-[10px] font-semibold text-slate-200">{plateBadge}</span>}
          </div>
          <div className="rounded-full border border-white/12 bg-[#070a10]/72 backdrop-blur-xl px-3 py-1.5 inline-flex items-center gap-1.5 text-[10px] font-medium text-emerald-300">
            <span className="live-dot" /> 360° · 60FPS
          </div>
        </div>
      )}
      {showControls && (
        <div className="absolute bottom-3.5 left-3.5 right-3.5 z-10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 rounded-full border border-white/12 bg-[#070a10]/75 backdrop-blur-2xl px-2 py-1.5 shadow-xl">
            {paints.map((p) => (
              <button key={p.id} type="button" title={p.label} onClick={(e) => { e.stopPropagation(); setPaint(p); }}
                className={cn("h-5 w-5 rounded-full border transition-all duration-200 cursor-pointer", paint.id === p.id ? "border-white scale-115 ring-2 ring-white/35" : "border-white/25 hover:scale-110")}
                style={{ background: p.swatch }} />
            ))}
            <span className="hidden sm:inline pl-1.5 pr-1 text-[10px] font-medium text-slate-200 whitespace-nowrap">{paint.label}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={(e) => { e.stopPropagation(); setAutoOrbit((v) => !v); }} className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium backdrop-blur-2xl transition-all cursor-pointer", autoOrbit ? "border-white/28 bg-white/14 text-white" : "border-white/12 bg-[#070a10]/68 text-slate-300 hover:border-white/25")}>
              <RotateCw className={cn("h-3.5 w-3.5", autoOrbit && "animate-spin")} style={{ animationDuration: "12s" }} /> Orbit
            </button>
            <button type="button" onClick={(e) => { e.stopPropagation(); setScanActive((v) => !v); }} className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium backdrop-blur-2xl transition-all cursor-pointer", scanActive ? "border-sky-400/50 bg-sky-500/20 text-sky-100" : "border-white/12 bg-[#070a10]/68 text-slate-300 hover:border-white/25")}>
              <ScanLine className="h-3.5 w-3.5" /> Scan
            </button>
            <button type="button" onClick={(e) => { e.stopPropagation(); setSurge((v) => !v); }} className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium backdrop-blur-2xl transition-all cursor-pointer", surge ? "border-emerald-300/50 bg-emerald-500/20 text-emerald-100" : "border-white/12 bg-[#070a10]/68 text-slate-300 hover:border-white/25")}>
              <Waves className="h-3.5 w-3.5" /> {surge ? "Ripples ON" : "Ripples"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
});