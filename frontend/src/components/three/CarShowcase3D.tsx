import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ScanLine, Waves, RotateCw } from "lucide-react";
import {
  AURORA_BACKDROP_FRAGMENT,
  AURORA_BACKDROP_VERTEX,
  LIQUID_FLOOR_FRAGMENT,
  LIQUID_FLOOR_VERTEX,
} from "./liquidShaders";
import { cn } from "../../lib/format";

export interface BmwPaint {
  id: string;
  label: string;
  hex: string | null; // null keeps factory GLB paint
  fluidA: string;
  fluidB: string;
  swatch: string;
}

export const BMW_PAINTS: BmwPaint[] = [
  { id: "iom_green", label: "Isle of Man Green", hex: "#0b5e46", fluidA: "#10b981", fluidB: "#06b6d4", swatch: "linear-gradient(135deg,#10b981,#064e3b)" },
  { id: "portimao", label: "Frozen Portimao Blue", hex: "#0d47a1", fluidA: "#38bdf8", fluidB: "#6366f1", swatch: "linear-gradient(135deg,#38bdf8,#1e3a8a)" },
  { id: "toronto", label: "Toronto Red", hex: "#b91c1c", fluidA: "#f97316", fluidB: "#f43f5e", swatch: "linear-gradient(135deg,#fb7185,#7f1d1d)" },
  { id: "sapphire", label: "Black Sapphire", hex: "#11161f", fluidA: "#22d3ee", fluidB: "#a855f7", swatch: "linear-gradient(135deg,#475569,#090d16)" },
  { id: "brooklyn", label: "Brooklyn Grey", hex: "#8e99a8", fluidA: "#ec7d47", fluidB: "#38bdf8", swatch: "linear-gradient(135deg,#e2e8f0,#64748b)" },
  { id: "factory", label: "OEM Factory Spec", hex: null, fluidA: "#10b981", fluidB: "#38bdf8", swatch: "linear-gradient(135deg,#ffffff,#334155)" },
];

interface CarShowcase3DProps {
  className?: string;
  compact?: boolean;
  defaultPaletteId?: string;
  showControls?: boolean;
  defaultSurge?: boolean;
  defaultScan?: boolean;
  plateBadge?: string;
}

export function CarShowcase3D({
  className,
  compact = false,
  defaultPaletteId = "iom_green",
  showControls = true,
  defaultSurge = false,
  defaultScan = false,
  plateBadge,
}: CarShowcase3DProps) {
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

  useEffect(() => {
    applyPaintRef.current?.(paint);
  }, [paint]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
    } catch {
      setLoadError("WebGL is unavailable in this browser.");
      return;
    }

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 420;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.88;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x04070d);

    // Real studio softbox reflections for wet metallic clearcoat paint
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.035);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.58;

    const camera = new THREE.PerspectiveCamera(compact ? 33 : 30, width / height, 0.1, 120);
    camera.position.set(compact ? 5.25 : 5.75, compact ? 1.55 : 1.65, compact ? 4.85 : 5.35);

    // Silky damped OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.055;
    controls.enablePan = false;
    controls.minDistance = 3.2;
    controls.maxDistance = 10.5;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.target.set(0, 0.68, 0);
    controls.autoRotate = stateRef.current.autoOrbit;
    controls.autoRotateSpeed = 0.55;
    controls.update();

    // Gentle HDR Bloom (subtle LED headlight & OLED tail sheen only)
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.06, 0.25, 1.08);
    composer.addPass(bloomPass);

    // Domain-Warped Liquid Aurora Sky Sphere
    const auroraUniforms = {
      uTime: { value: 0 },
      uSurge: { value: defaultSurge ? 1 : 0 },
      uAccentA: { value: new THREE.Color(stateRef.current.paint.fluidA) },
      uAccentB: { value: new THREE.Color(stateRef.current.paint.fluidB) },
    };
    const auroraDome = new THREE.Mesh(
      new THREE.SphereGeometry(48, 48, 32),
      new THREE.ShaderMaterial({
        vertexShader: AURORA_BACKDROP_VERTEX,
        fragmentShader: AURORA_BACKDROP_FRAGMENT,
        uniforms: auroraUniforms,
        side: THREE.BackSide,
        depthWrite: false,
      })
    );
    scene.add(auroraDome);

    // GLSL Liquid-Mercury Ripple Floor
    const floorUniforms = {
      uTime: { value: 0 },
      uSpeed: { value: 0.8 },
      uSurge: { value: defaultSurge ? 1 : 0 },
      uAccentA: { value: new THREE.Color(stateRef.current.paint.fluidA) },
      uAccentB: { value: new THREE.Color(stateRef.current.paint.fluidB) },
    };
    const liquidFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(58, 58, 128, 128),
      new THREE.ShaderMaterial({
        vertexShader: LIQUID_FLOOR_VERTEX,
        fragmentShader: LIQUID_FLOOR_FRAGMENT,
        uniforms: floorUniforms,
        transparent: true,
      })
    );
    liquidFloor.rotation.x = -Math.PI / 2;
    liquidFloor.position.y = 0;
    scene.add(liquidFloor);

    // Automotive Studio Softbox Lighting Rig
    scene.add(new THREE.HemisphereLight(0xdbeafe, 0x0b1120, 0.9));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.45);
    keyLight.position.set(6, 10, 7);
    scene.add(keyLight);

    const overheadStrip = new THREE.DirectionalLight(0xe2e8f0, 0.95);
    overheadStrip.position.set(0, 12, -1);
    scene.add(overheadStrip);

    const rimLeft = new THREE.DirectionalLight(new THREE.Color(stateRef.current.paint.fluidA), 1.1);
    rimLeft.position.set(-7, 4, 4);
    scene.add(rimLeft);

    const rimRight = new THREE.DirectionalLight(new THREE.Color(stateRef.current.paint.fluidB), 1.05);
    rimRight.position.set(6, 3.5, -7);
    scene.add(rimRight);

    // Ambient floating liquid light motes
    const moteCount = 120;
    const motePositions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const r = 3.2 + Math.random() * 11;
      const theta = Math.random() * Math.PI * 2;
      motePositions[i * 3] = Math.cos(theta) * r;
      motePositions[i * 3 + 1] = 0.2 + Math.random() * 3.8;
      motePositions[i * 3 + 2] = Math.sin(theta) * r;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute("position", new THREE.BufferAttribute(motePositions, 3));
    const moteMat = new THREE.PointsMaterial({
      color: new THREE.Color(stateRef.current.paint.fluidA),
      size: 0.045,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const motes = new THREE.Points(moteGeo, moteMat);
    scene.add(motes);

    // Ultra-sleek translucent diagnostic laser scan frame
    const scanGroup = new THREE.Group();
    const scanMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
    });
    const scanEdgeGeo = new THREE.BoxGeometry(0.018, 1.55, 0.018);
    const lPost = new THREE.Mesh(scanEdgeGeo, scanMat); lPost.position.set(0, 0.8, 1.18);
    const rPost = new THREE.Mesh(scanEdgeGeo, scanMat); rPost.position.set(0, 0.8, -1.18);
    const tBar = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.018, 2.38), scanMat); tBar.position.set(0, 1.57, 0);
    const bBar = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.01, 2.38), scanMat); bBar.position.set(0, 0.02, 0);
    const scanSheet = new THREE.Mesh(
      new THREE.PlaneGeometry(2.34, 1.52),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.055,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    scanSheet.rotation.y = Math.PI / 2;
    scanSheet.position.y = 0.8;
    scanGroup.add(lPost, rPost, tBar, bBar, scanSheet);
    scanGroup.visible = defaultScan;
    scene.add(scanGroup);

    // Load the REAL BMW M4 Competition M Package 3D GLB Model
    const carPivot = new THREE.Group();
    scene.add(carPivot);

    const bodyMaterials: THREE.MeshStandardMaterial[] = [];
    const originalBodyColors = new Map<THREE.MeshStandardMaterial, { color: THREE.Color; map: THREE.Texture | null }>();
    const wheelNodes: THREE.Object3D[] = [];
    let isDisposed = false;

    const applyPaint = (nextPaint: BmwPaint) => {
      const colA = new THREE.Color(nextPaint.fluidA);
      const colB = new THREE.Color(nextPaint.fluidB);
      auroraUniforms.uAccentA.value.copy(colA);
      auroraUniforms.uAccentB.value.copy(colB);
      floorUniforms.uAccentA.value.copy(colA);
      floorUniforms.uAccentB.value.copy(colB);
      rimLeft.color.copy(colA);
      rimRight.color.copy(colB);
      moteMat.color.copy(colA);

      for (const mat of bodyMaterials) {
        if (nextPaint.hex === null) {
          const orig = originalBodyColors.get(mat);
          if (orig) {
            mat.color.copy(orig.color).multiplyScalar(0.86);
            mat.map = orig.map;
            mat.needsUpdate = true;
          }
        } else {
          mat.map = null;
          mat.color.set(nextPaint.hex);
          mat.metalness = nextPaint.id === "brooklyn" ? 0.52 : nextPaint.id === "sapphire" ? 0.92 : 0.82;
          mat.roughness = nextPaint.id === "portimao" ? 0.34 : 0.16;
          if ("clearcoat" in mat) {
            (mat as THREE.MeshPhysicalMaterial).clearcoat = nextPaint.id === "portimao" ? 0.45 : 1.0;
            (mat as THREE.MeshPhysicalMaterial).clearcoatRoughness = nextPaint.id === "portimao" ? 0.28 : 0.05;
          }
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

        // Normalize real BMW M4 dimensions cleanly: length = 4.78 units, tires grounded at y=0
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.z);
        const scale = 4.78 / Math.max(maxDim, 0.001);
        model.scale.setScalar(scale);

        // Rotate so the nose faces toward +X / front-right hero angle
        model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

        // Enhance real BMW materials & capture body panels for live paint switching
        model.traverse((obj) => {
          if (obj.name.toLowerCase().includes("wheel") || obj.name.toLowerCase().includes("rim")) {
            wheelNodes.push(obj);
          }
          if (!(obj instanceof THREE.Mesh)) return;
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          const upgraded = mats.map((m) => {
            if (!(m instanceof THREE.MeshStandardMaterial)) return m;
            const name = (m.name || "").toLowerCase();

            if (name.includes("body151") || name.includes("livery") || name.includes("mesheszx1") || name.includes("white41")) {
              const phys = new THREE.MeshPhysicalMaterial({
                color: m.color.clone(),
                map: m.map,
                metalness: 0.85,
                roughness: 0.16,
                clearcoat: 1.0,
                clearcoatRoughness: 0.05,
                reflectivity: 1.0,
                envMapIntensity: 0.95,
              });
              phys.name = m.name;
              originalBodyColors.set(phys, { color: m.color.clone(), map: m.map });
              bodyMaterials.push(phys);
              return phys;
            }
            if (name.includes("window")) {
              m.roughness = 0.04;
              m.metalness = 0.25;
              m.envMapIntensity = 1.4;
              m.transparent = true;
              m.opacity = 0.72;
            } else if (name === "meshesled11mtl" || name === "meshesled111mtl") {
              if (!name.includes("headlight51")) {
                m.emissive = new THREE.Color(0xe0f2fe);
                m.emissiveIntensity = 0.85;
              }
            } else if (name.includes("redlight") || name.includes("tail")) {
              m.emissive = new THREE.Color(0xff2510);
              m.emissiveIntensity = 1.1;
            } else if (name.includes("rim") || name.includes("chrome")) {
              m.metalness = 0.94;
              m.roughness = 0.16;
              m.envMapIntensity = 1.3;
            } else if (name.includes("caliper")) {
              m.metalness = 0.72;
              m.roughness = 0.28;
            }
            return m;
          });
          obj.material = Array.isArray(obj.material) ? upgraded : upgraded[0];
        });

        // Re-align exact bottom Y flush on liquid floor
        const fittedBox = new THREE.Box3().setFromObject(model);
        model.position.y -= fittedBox.min.y;

        // Ensure front faces +X smoothly if Z is the longer axis
        const fittedSize = new THREE.Vector3();
        fittedBox.getSize(fittedSize);
        if (fittedSize.z > fittedSize.x) {
          carPivot.rotation.y = Math.PI / 2;
        }

        carPivot.add(model);
        applyPaint(stateRef.current.paint);
        setLoadProgress(100);
        setModelReady(true);
      },
      (evt) => {
        if (evt.total > 0) {
          setLoadProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
        }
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
      composer.setSize(w, h);
      bloomPass.resolution.set(w, h);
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

      surgeSmooth = THREE.MathUtils.lerp(surgeSmooth, isSurge ? 1.0 : 0.0, 0.04);

      auroraUniforms.uTime.value = elapsed;
      auroraUniforms.uSurge.value = surgeSmooth;
      floorUniforms.uTime.value = elapsed;
      floorUniforms.uSurge.value = surgeSmooth;
      floorUniforms.uSpeed.value = 0.8 + surgeSmooth * 1.6;

      // Subtle living suspension float synced with liquid ripples
      carPivot.position.y = Math.sin(elapsed * (1.8 + surgeSmooth * 2.4)) * (0.006 + surgeSmooth * 0.012);

      // Gentle floating light motes orbiting around the car
      motes.rotation.y += (0.08 + surgeSmooth * 0.25) * dt;
      motes.position.y = Math.sin(elapsed * 0.7) * 0.12;

      // Diagnostic laser scan sweep
      scanGroup.visible = isScan;
      if (isScan) {
        scanGroup.position.x = Math.sin(elapsed * 1.15) * 2.45;
      }

      controls.autoRotate = isOrbit;
      controls.autoRotateSpeed = isSurge ? 1.55 : 0.65;
      controls.update();

      composer.render();
    };
    animate();

    return () => {
      isDisposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.dispose();
      envTarget.dispose();
      pmrem.dispose();
      composer.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, [compact, defaultScan, defaultSurge]);

  return (
    <div
      className={cn(
        "overflow-hidden select-none cursor-grab active:cursor-grabbing bg-[#04070d]",
        !className?.includes("absolute") && "relative",
        className
      )}
    >
      <div ref={containerRef} className="absolute inset-0 w-full h-full" />

      {/* Sleek Liquid Loading Overlay */}
      {!modelReady && !loadError && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#04070d]/85 backdrop-blur-md">
          <p className="font-[var(--font-display)] text-sm font-semibold tracking-wider uppercase text-white">
            Loading BMW M4 Competition 3D
          </p>
          <div className="mt-3 h-1.5 w-48 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-cyan-400 to-blue-500 transition-all duration-200"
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

      {/* Minimal Top HUD */}
      <div className="pointer-events-none absolute top-3.5 left-3.5 right-3.5 z-10 flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-full border border-white/15 bg-[#060b14]/65 backdrop-blur-xl px-3.5 py-1.5 flex items-center gap-2 shadow-lg">
            <span className="font-[var(--font-display)] text-xs font-bold tracking-wide text-white">BMW M4</span>
            <span className="h-3 w-px bg-white/20" />
            <span className="font-mono text-[10px] uppercase tracking-wider text-cyan-300">Competition · G82</span>
          </div>
          {plateBadge && (
            <span className="rounded-full border border-white/15 bg-[#060b14]/65 backdrop-blur-xl px-3 py-1.5 font-mono text-[10px] font-semibold text-slate-200">
              {plateBadge}
            </span>
          )}
        </div>
        <div className="rounded-full border border-emerald-400/30 bg-[#060b14]/65 backdrop-blur-xl px-3 py-1.5 inline-flex items-center gap-1.5 text-[10px] font-medium text-emerald-300">
          <span className="live-dot" /> 3D · DRAG &amp; ZOOM
        </div>
      </div>

      {/* Liquid Glass Configurator Dock */}
      {showControls && (
        <div className="absolute bottom-3.5 left-3.5 right-3.5 z-10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 rounded-full border border-white/15 bg-[#060b14]/70 backdrop-blur-2xl px-2 py-1.5 shadow-xl">
            {BMW_PAINTS.map((p) => (
              <button
                key={p.id}
                type="button"
                title={p.label}
                onClick={(e) => { e.stopPropagation(); setPaint(p); }}
                className={cn(
                  "h-5 w-5 rounded-full border transition-all duration-200 cursor-pointer",
                  paint.id === p.id
                    ? "border-white scale-120 ring-2 ring-cyan-400/60"
                    : "border-white/30 hover:scale-110"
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
                autoOrbit
                  ? "border-white/30 bg-white/15 text-white"
                  : "border-white/15 bg-[#060b14]/65 text-slate-300 hover:border-white/30"
              )}
              title="Toggle auto camera orbit"
            >
              <RotateCw className={cn("h-3.5 w-3.5", autoOrbit && "animate-spin")} style={{ animationDuration: "8s" }} />
              Orbit
            </button>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setScanActive((v) => !v); }}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium backdrop-blur-2xl transition-all cursor-pointer",
                scanActive
                  ? "border-sky-400/60 bg-sky-500/25 text-sky-100 shadow-[0_0_18px_rgba(56,189,248,0.35)]"
                  : "border-white/15 bg-[#060b14]/65 text-slate-300 hover:border-white/30"
              )}
            >
              <ScanLine className="h-3.5 w-3.5" /> Scan
            </button>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setSurge((v) => !v); }}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold backdrop-blur-2xl transition-all cursor-pointer",
                surge
                  ? "border-cyan-300/70 bg-gradient-to-r from-emerald-500/40 to-cyan-500/40 text-white shadow-[0_0_24px_rgba(34,211,238,0.45)]"
                  : "border-white/15 bg-[#060b14]/65 text-slate-300 hover:border-white/30"
              )}
            >
              <Waves className="h-3.5 w-3.5" /> {surge ? "Fluid Surge" : "Waves"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
