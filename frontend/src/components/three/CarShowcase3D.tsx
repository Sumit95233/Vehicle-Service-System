import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { RotateCw, ScanLine, Waves } from "lucide-react";
import { createStudioEnvironment } from "./createStudioEnvironment";
import { buildFuturisticShowroom } from "./showroomProps";
import { LIQUID_SHEEN_FRAGMENT, LIQUID_SHEEN_VERTEX } from "./liquidShaders";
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
  { id: "iom_green", label: "Isle of Man Green", hex: "#0b5c43", metalness: 0.78, roughness: 0.22, clearcoat: 1.0, accent: "#22d3ee", swatch: "linear-gradient(135deg,#10b981,#063b2b)" },
  { id: "sapphire", label: "Black Sapphire", hex: "#0e131b", metalness: 0.88, roughness: 0.16, clearcoat: 1.0, accent: "#38bdf8", swatch: "linear-gradient(135deg,#334155,#05070c)" },
  { id: "portimao", label: "Frozen Portimao Blue", hex: "#0f3c85", metalness: 0.72, roughness: 0.34, clearcoat: 0.45, accent: "#38bdf8", swatch: "linear-gradient(135deg,#38bdf8,#172554)" },
  { id: "toronto", label: "Toronto Red", hex: "#9b1717", metalness: 0.78, roughness: 0.22, clearcoat: 1.0, accent: "#f97316", swatch: "linear-gradient(135deg,#ef4444,#5c0b0b)" },
  { id: "brooklyn", label: "Brooklyn Grey", hex: "#858f9c", metalness: 0.45, roughness: 0.24, clearcoat: 1.0, accent: "#38bdf8", swatch: "linear-gradient(135deg,#e2e8f0,#475569)" },
  { id: "factory", label: "M Motorsport White", hex: null, metalness: 0.35, roughness: 0.24, clearcoat: 1.0, accent: "#22d3ee", swatch: "linear-gradient(135deg,#ffffff 35%,#1d4ed8 65%,#dc2626 100%)" },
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

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(256, 128, 30, 256, 128, 240);
    grad.addColorStop(0.0, "rgba(0,0,0,0.95)");
    grad.addColorStop(0.55, "rgba(0,0,0,0.68)");
    grad.addColorStop(0.82, "rgba(0,0,0,0.22)");
    grad.addColorStop(1.0, "rgba(0,0,0,0.0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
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
    renderer.toneMappingExposure = showroomMode ? 1.06 : 1.02;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050914);
    scene.fog = new THREE.Fog(0x050914, showroomMode ? 13 : 10, showroomMode ? 32 : 26);

    const studioEnv = createStudioEnvironment(renderer);
    scene.environment = studioEnv.texture;
    scene.environmentIntensity = showroomMode ? 1.08 : 1.0;

    // Position the BMW M4 slightly left of center in full-bleed showroom mode so the right Sign-in glass card breathes!
    const stageShiftX = showroomMode ? -1.35 : 0;
    const defaultCamPos = showroomMode
      ? new THREE.Vector3(1.15, 1.48, 9.25)
      : new THREE.Vector3(compact ? 4.8 : 5.15, compact ? 1.28 : 1.35, compact ? 4.6 : 4.95);
    const defaultTarget = showroomMode
      ? new THREE.Vector3(0.55, 0.78, 0)
      : new THREE.Vector3(0, 0.52, 0);

    const camera = new THREE.PerspectiveCamera(showroomMode ? 35 : compact ? 31 : 28, width / height, 0.1, 100);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.055;
    controls.enablePan = false;
    controls.minDistance = showroomMode ? 4.2 : 3.0;
    controls.maxDistance = showroomMode ? 14.0 : 10.0;
    controls.minPolarAngle = 0.22;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.target.copy(defaultTarget);
    controls.autoRotate = showroomMode ? false : stateRef.current.autoOrbit;
    controls.autoRotateSpeed = 0.45;
    controls.update();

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

    // Real-Time Planar Floor Mirror reflecting the BMW M4 & glowing turntable
    const mirror = new Reflector(new THREE.CircleGeometry(22, 64), {
      clipBias: 0.004,
      textureWidth: Math.min(2048, Math.max(1024, Math.round(width * 1.5))),
      textureHeight: Math.min(2048, Math.max(1024, Math.round(height * 1.5))),
      color: showroomMode ? 0x617594 : 0x555d6e,
    });
    mirror.rotation.x = -Math.PI / 2;
    mirror.position.y = -0.002;
    scene.add(mirror);

    // Translucent liquid-mercury ripple overlay sitting on top of the mirror
    const sheenUniforms = {
      uTime: { value: 0 },
      uSurge: { value: defaultSurge ? 1 : 0 },
      uAccent: { value: new THREE.Color(stateRef.current.paint.accent) },
    };
    const liquidSheen = new THREE.Mesh(
      new THREE.PlaneGeometry(42, 42),
      new THREE.ShaderMaterial({
        vertexShader: LIQUID_SHEEN_VERTEX,
        fragmentShader: LIQUID_SHEEN_FRAGMENT,
        uniforms: sheenUniforms,
        transparent: true,
        depthWrite: false,
      })
    );
    liquidSheen.rotation.x = -Math.PI / 2;
    liquidSheen.position.set(stageShiftX, 0.003, 0);
    scene.add(liquidSheen);

    // Stepped Glowing Cyan BMW M4 Turntable Podium + Showroom Architecture
    const showroom = buildFuturisticShowroom(stateRef.current.paint.accent, showroomMode, maxAniso);
    showroom.group.position.x = stageShiftX;
    if (!showroomMode) {
      // Compact subtle turntable ring only on dashboard & detail views
      showroom.group.scale.set(0.88, 0.65, 0.88);
    }
    scene.add(showroom.group);
    const carFloorY = showroomMode ? showroom.podiumTopY : showroom.podiumTopY * 0.65;

    // Soft grounded tire Contact AO shadow resting flush on the turntable deck
    const shadowTex = createContactShadowTexture();
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 2.55),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.9, depthWrite: false })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(stageShiftX, carFloorY + 0.006, 0);
    scene.add(contactShadow);

    // Calibrated Studio Lighting Rig
    scene.add(new THREE.HemisphereLight(0xdce8f8, 0x0a1020, 0.72));

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.6);
    keyLight.position.set(stageShiftX + 5, 9, 6);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.78);
    fillLight.position.set(stageShiftX - 6, 5, -5);
    scene.add(fillLight);

    const accentRim = new THREE.DirectionalLight(new THREE.Color(stateRef.current.paint.accent), 0.95);
    accentRim.position.set(stageShiftX - 5, 3, 6);
    scene.add(accentRim);

    // Sleek translucent cyan laser diagnostic scan gate
    const scanGroup = new THREE.Group();
    const scanBarMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.8 });
    const postGeo = new THREE.BoxGeometry(0.016, 1.52, 0.016);
    const lPost = new THREE.Mesh(postGeo, scanBarMat); lPost.position.set(0, 0.78, 1.15);
    const rPost = new THREE.Mesh(postGeo, scanBarMat); rPost.position.set(0, 0.78, -1.15);
    const tBar = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.016, 2.32), scanBarMat); tBar.position.set(0, 1.54, 0);
    const scanVeil = new THREE.Mesh(
      new THREE.PlaneGeometry(2.28, 1.5),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.055, side: THREE.DoubleSide, depthWrite: false })
    );
    scanVeil.rotation.y = Math.PI / 2;
    scanVeil.position.y = 0.78;
    scanGroup.add(lPost, rPost, tBar, scanVeil);
    scanGroup.position.set(stageShiftX, carFloorY, 0);
    scanGroup.visible = defaultScan;
    scene.add(scanGroup);

    // Load Real BMW M4 Competition G82 GLB
    const carPivot = new THREE.Group();
    carPivot.position.set(stageShiftX, carFloorY, 0);
    if (showroomMode) {
      carPivot.rotation.y = -0.62; // Sleek dramatic hero profile facing left-front toward viewer!
    }
    scene.add(carPivot);

    const bodyMaterials: THREE.MeshPhysicalMaterial[] = [];
    const origBody = new Map<THREE.MeshPhysicalMaterial, { color: THREE.Color; map: THREE.Texture | null }>();
    let isDisposed = false;

    const applyPaint = (p: BmwPaint) => {
      const accentCol = new THREE.Color(p.accent);
      sheenUniforms.uAccent.value.copy(accentCol);
      accentRim.color.copy(accentCol);
      showroom.haloMaterial.color.copy(accentCol);
      showroom.podiumRingMaterials.forEach((m) => m.color.copy(accentCol));
      showroom.pillarLightMaterials.forEach((m) => m.color.copy(accentCol));

      for (const mat of bodyMaterials) {
        if (p.hex === null) {
          const orig = origBody.get(mat);
          if (orig) {
            mat.color.copy(orig.color);
            mat.map = orig.map;
            mat.metalness = p.metalness;
            mat.roughness = p.roughness;
            mat.clearcoat = p.clearcoat;
            mat.clearcoatRoughness = 0.06;
            mat.needsUpdate = true;
          }
        } else {
          mat.map = null;
          mat.color.set(p.hex);
          mat.metalness = p.metalness;
          mat.roughness = p.roughness;
          mat.clearcoat = p.clearcoat;
          mat.clearcoatRoughness = p.id === "portimao" ? 0.28 : 0.055;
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
            const name = (m.name || "").toLowerCase();

            if (name.includes("body151") || name.includes("mesheszx1") || name.includes("white41") || name.includes("livery")) {
              const phys = new THREE.MeshPhysicalMaterial({
                color: m.color.clone(),
                map: m.map,
                metalness: 0.78,
                roughness: 0.22,
                clearcoat: 1.0,
                clearcoatRoughness: 0.055,
                reflectivity: 1.0,
                envMapIntensity: 1.15,
              });
              phys.name = m.name;
              origBody.set(phys, { color: m.color.clone(), map: m.map });
              bodyMaterials.push(phys);
              return phys;
            }
            if (name.includes("window")) {
              return new THREE.MeshPhysicalMaterial({
                color: 0x05080f, metalness: 0.12, roughness: 0.04,
                clearcoat: 1.0, clearcoatRoughness: 0.03,
                transparent: true, opacity: 0.88, envMapIntensity: 1.35,
              });
            }
            if (name.includes("m8rim") || name.includes("chrome")) {
              m.metalness = 0.92; m.roughness = 0.22; m.envMapIntensity = 1.15; m.needsUpdate = true; return m;
            }
            if (name.includes("caliper")) {
              m.color.set(0xd9a036); m.metalness = 0.68; m.roughness = 0.24; m.needsUpdate = true; return m;
            }
            if (name.includes("black") || name.includes("pillar") || name.includes("piggrill") || name.includes("raidiator") || name.includes("ff41")) {
              m.metalness = 0.28; m.roughness = 0.52; m.envMapIntensity = 0.55; m.needsUpdate = true; return m;
            }
            if (name.includes("interior") || name.includes("dash") || name.includes("engine")) {
              m.metalness = 0.08; m.roughness = 0.78; m.envMapIntensity = 0.4; m.needsUpdate = true; return m;
            }
            if (name === "meshesled11mtl" || name === "meshesled111mtl") {
              m.emissive = new THREE.Color(0xeef6ff); m.emissiveIntensity = 0.85; m.roughness = 0.14; return m;
            }
            if (name.includes("redlight") || name.includes("tail")) {
              m.emissive = new THREE.Color(0xdc2626); m.emissiveIntensity = 0.95; m.roughness = 0.14; return m;
            }
            m.roughness = Math.max(m.roughness, 0.35);
            m.envMapIntensity = 0.7;
            return m;
          });
          obj.material = Array.isArray(obj.material) ? upgraded : upgraded[0];
        });

        const fittedBox = new THREE.Box3().setFromObject(model);
        model.position.y -= fittedBox.min.y;
        carPivot.add(model);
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
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();
    let surgeSmooth = defaultSurge ? 1 : 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;
      const { surge: isSurge, scanActive: isScan, autoOrbit: isOrbit } = stateRef.current;

      surgeSmooth = THREE.MathUtils.lerp(surgeSmooth, isSurge ? 1.0 : 0.0, 0.045);
      sheenUniforms.uTime.value = elapsed;
      sheenUniforms.uSurge.value = surgeSmooth;

      // Subtle living pulse on turntable cyan neon rings
      const ringPulse = 0.85 + Math.sin(elapsed * (2.2 + surgeSmooth * 2.5)) * 0.15;
      showroom.podiumRingMaterials[0].opacity = Math.min(1, ringPulse);

      if (showroomMode) {
        // Rotate the BMW M4 turntable smoothly while keeping camera rock-steady behind Sign-In card!
        if (isOrbit) {
          carPivot.rotation.y += (isSurge ? 0.36 : 0.14) * dt;
        }
        controls.autoRotate = false;
      } else {
        controls.autoRotate = isOrbit;
        controls.autoRotateSpeed = isSurge ? 1.25 : 0.45;
      }

      scanGroup.visible = isScan;
      if (isScan) {
        scanGroup.position.x = stageShiftX + Math.sin(elapsed * 1.1) * 2.35;
      }

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      isDisposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.dispose();
      showroom.dispose();
      studioEnv.dispose();
      shadowTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, [compact, defaultScan, defaultSurge, showroomMode]);

  return (
    <div
      className={cn(
        "overflow-hidden select-none cursor-grab active:cursor-grabbing bg-[#050914]",
        !className?.includes("absolute") && !className?.includes("fixed") && "relative",
        className
      )}
    >
      <div ref={containerRef} className="absolute inset-0 w-full h-full" />

      {!modelReady && !loadError && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#050914]/90 backdrop-blur-md">
          <p className="font-[var(--font-display)] text-sm font-semibold tracking-wider uppercase text-white">
            Loading BMW M4 Showroom
          </p>
          <div className="mt-3 h-1.5 w-48 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-emerald-400 to-blue-500 transition-all duration-200"
              style={{ width: `${Math.max(8, loadProgress)}%` }}
            />
          </div>
          <p className="mt-2 font-mono text-[11px] text-cyan-300 tabular-nums">{loadProgress}%</p>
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
            <div className="rounded-full border border-white/15 bg-[#06080d]/70 backdrop-blur-xl px-3.5 py-1.5 flex items-center gap-2 shadow-lg">
              <span className="font-[var(--font-display)] text-xs font-bold tracking-wide text-white">BMW M4</span>
              <span className="h-3 w-px bg-white/20" />
              <span className="font-mono text-[10px] uppercase tracking-wider text-cyan-300">Competition · G82</span>
            </div>
            {plateBadge && (
              <span className="rounded-full border border-white/15 bg-[#06080d]/70 backdrop-blur-xl px-3 py-1.5 font-mono text-[10px] font-semibold text-slate-200">
                {plateBadge}
              </span>
            )}
          </div>
          <div className="rounded-full border border-white/15 bg-[#06080d]/70 backdrop-blur-xl px-3 py-1.5 inline-flex items-center gap-1.5 text-[10px] font-medium text-emerald-300">
            <span className="live-dot" /> STUDIO 3D · DRAG &amp; ZOOM
          </div>
        </div>
      )}

      {showControls && (
        <div className="absolute bottom-3.5 left-3.5 right-3.5 z-10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 rounded-full border border-white/15 bg-[#06080d]/72 backdrop-blur-2xl px-2 py-1.5 shadow-xl">
            {BMW_PAINTS.map((p) => (
              <button
                key={p.id}
                type="button"
                title={p.label}
                onClick={(e) => { e.stopPropagation(); setPaint(p); }}
                className={cn(
                  "h-5 w-5 rounded-full border transition-all duration-200 cursor-pointer",
                  paint.id === p.id ? "border-white scale-120 ring-2 ring-cyan-400/50" : "border-white/30 hover:scale-110"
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
                autoOrbit ? "border-white/30 bg-white/15 text-white" : "border-white/15 bg-[#06080d]/65 text-slate-300 hover:border-white/30"
              )}
            >
              <RotateCw className={cn("h-3.5 w-3.5", autoOrbit && "animate-spin")} style={{ animationDuration: "10s" }} />
              Orbit
            </button>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setScanActive((v) => !v); }}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium backdrop-blur-2xl transition-all cursor-pointer",
                scanActive ? "border-sky-400/60 bg-sky-500/25 text-sky-100" : "border-white/15 bg-[#06080d]/65 text-slate-300 hover:border-white/30"
              )}
            >
              <ScanLine className="h-3.5 w-3.5" /> Scan
            </button>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setSurge((v) => !v); }}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold backdrop-blur-2xl transition-all cursor-pointer",
                surge ? "border-cyan-300/70 bg-gradient-to-r from-emerald-500/35 to-cyan-500/35 text-white" : "border-white/15 bg-[#06080d]/65 text-slate-300 hover:border-white/30"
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
