import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { RotateCw, ScanLine, Waves } from "lucide-react";
import { createStudioEnvironment } from "./createStudioEnvironment";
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
  { id: "iom_green", label: "Isle of Man Green", hex: "#0b4f3a", metalness: 0.78, roughness: 0.22, clearcoat: 1.0, accent: "#10b981", swatch: "linear-gradient(135deg,#10b981,#063b2b)" },
  { id: "sapphire", label: "Black Sapphire", hex: "#0e131b", metalness: 0.88, roughness: 0.16, clearcoat: 1.0, accent: "#38bdf8", swatch: "linear-gradient(135deg,#334155,#05070c)" },
  { id: "portimao", label: "Frozen Portimao Blue", hex: "#0f3c85", metalness: 0.72, roughness: 0.34, clearcoat: 0.45, accent: "#38bdf8", swatch: "linear-gradient(135deg,#38bdf8,#172554)" },
  { id: "toronto", label: "Toronto Red", hex: "#9b1717", metalness: 0.78, roughness: 0.22, clearcoat: 1.0, accent: "#f97316", swatch: "linear-gradient(135deg,#ef4444,#5c0b0b)" },
  { id: "brooklyn", label: "Brooklyn Grey", hex: "#858f9c", metalness: 0.45, roughness: 0.24, clearcoat: 1.0, accent: "#e2e8f0", swatch: "linear-gradient(135deg,#e2e8f0,#475569)" },
  { id: "factory", label: "M Motorsport White", hex: null, metalness: 0.35, roughness: 0.24, clearcoat: 1.0, accent: "#38bdf8", swatch: "linear-gradient(135deg,#ffffff 35%,#1d4ed8 65%,#dc2626 100%)" },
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
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      setLoadError("WebGL is unavailable in this browser.");
      return;
    }

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 420;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x06080d);
    scene.fog = new THREE.Fog(0x06080d, 10, 26);

    // Real procedural automotive photography studio softbox HDR environment
    const studioEnv = createStudioEnvironment(renderer);
    scene.environment = studioEnv.texture;
    scene.environmentIntensity = 1.0;

    // Low aggressive front-3/4 automotive hero angle
    const camera = new THREE.PerspectiveCamera(compact ? 31 : 28, width / height, 0.1, 100);
    camera.position.set(compact ? 4.8 : 5.15, compact ? 1.28 : 1.35, compact ? 4.6 : 4.95);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.055;
    controls.enablePan = false;
    controls.minDistance = 3.0;
    controls.maxDistance = 10.0;
    controls.minPolarAngle = 0.22;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.target.set(0, 0.52, 0);
    controls.autoRotate = stateRef.current.autoOrbit;
    controls.autoRotateSpeed = 0.45;
    controls.update();

    // Real-Time Planar Floor Mirror reflecting the BMW M4 (like UE5 raytracing!)
    const mirror = new Reflector(new THREE.CircleGeometry(18, 64), {
      clipBias: 0.004,
      textureWidth: Math.min(1024, Math.max(512, width)),
      textureHeight: Math.min(1024, Math.max(512, height)),
      color: 0x555d6e,
    });
    mirror.rotation.x = -Math.PI / 2;
    mirror.position.y = -0.002;
    scene.add(mirror);

    // Translucent liquid-mercury ripple overlay sitting just above the mirror
    const sheenUniforms = {
      uTime: { value: 0 },
      uSurge: { value: defaultSurge ? 1 : 0 },
      uAccent: { value: new THREE.Color(stateRef.current.paint.accent) },
    };
    const liquidSheen = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 36),
      new THREE.ShaderMaterial({
        vertexShader: LIQUID_SHEEN_VERTEX,
        fragmentShader: LIQUID_SHEEN_FRAGMENT,
        uniforms: sheenUniforms,
        transparent: true,
        depthWrite: false,
      })
    );
    liquidSheen.rotation.x = -Math.PI / 2;
    liquidSheen.position.y = 0.003;
    scene.add(liquidSheen);

    // Soft grounded tire & chassis Contact AO shadow
    const shadowTex = createContactShadowTexture();
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(5.85, 2.75),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.88, depthWrite: false })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.006;
    scene.add(contactShadow);

    // Visible sleek overhead photography studio LED softbox ceiling bars
    const ceilingMat = new THREE.MeshBasicMaterial({ color: 0xeef4ff });
    for (const zBar of [-2.4, 0, 2.4]) {
      const tube = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.04, 0.16), ceilingMat);
      tube.position.set(0, 4.35, zBar);
      scene.add(tube);
    }

    // Calibrated Studio Lighting Rig (zero glare / zero hotspot blowout!)
    scene.add(new THREE.HemisphereLight(0xdce8f8, 0x0a0d14, 0.65));

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.55);
    keyLight.position.set(5, 9, 6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.radius = 4;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.72);
    fillLight.position.set(-6, 5, -5);
    scene.add(fillLight);

    const accentRim = new THREE.DirectionalLight(new THREE.Color(stateRef.current.paint.accent), 0.75);
    accentRim.position.set(-5, 3, 6);
    scene.add(accentRim);

    // Sleek translucent cyan laser diagnostic scan gate
    const scanGroup = new THREE.Group();
    const scanBarMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.78 });
    const postGeo = new THREE.BoxGeometry(0.015, 1.52, 0.015);
    const lPost = new THREE.Mesh(postGeo, scanBarMat); lPost.position.set(0, 0.78, 1.15);
    const rPost = new THREE.Mesh(postGeo, scanBarMat); rPost.position.set(0, 0.78, -1.15);
    const tBar = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.015, 2.32), scanBarMat); tBar.position.set(0, 1.54, 0);
    const scanVeil = new THREE.Mesh(
      new THREE.PlaneGeometry(2.28, 1.5),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.05, side: THREE.DoubleSide, depthWrite: false })
    );
    scanVeil.rotation.y = Math.PI / 2;
    scanVeil.position.y = 0.78;
    scanGroup.add(lPost, rPost, tBar, scanVeil);
    scanGroup.visible = defaultScan;
    scene.add(scanGroup);

    // Load Real BMW M4 Competition M Package 3D Model
    const carPivot = new THREE.Group();
    scene.add(carPivot);

    const bodyMaterials: THREE.MeshPhysicalMaterial[] = [];
    const origBody = new Map<THREE.MeshPhysicalMaterial, { color: THREE.Color; map: THREE.Texture | null }>();
    let isDisposed = false;

    const applyPaint = (p: BmwPaint) => {
      sheenUniforms.uAccent.value.set(p.accent);
      accentRim.color.set(p.accent);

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

        // Normalize real BMW M4 dimensions cleanly (length = 4.78m, tires planted at y = 0)
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.z);
        const scale = 4.78 / Math.max(maxDim, 0.001);
        model.scale.setScalar(scale);
        model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

        // Accurate per-part PBR calibration (fixes raw Sketchfab roughnessFactor=0.0!)
        model.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          obj.castShadow = true;
          obj.receiveShadow = false;

          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          const upgraded = mats.map((m) => {
            if (!(m instanceof THREE.MeshStandardMaterial)) return m;
            const name = (m.name || "").toLowerCase();

            // 1. Exterior Body Panels & Livery -> Wet Clearcoat Metallic Flake Paint
            if (name.includes("body151") || name.includes("mesheszx1") || name.includes("white41") || name.includes("livery")) {
              const phys = new THREE.MeshPhysicalMaterial({
                color: m.color.clone(),
                map: m.map,
                metalness: 0.78,
                roughness: 0.22,
                clearcoat: 1.0,
                clearcoatRoughness: 0.055,
                reflectivity: 1.0,
                envMapIntensity: 1.12,
              });
              phys.name = m.name;
              origBody.set(phys, { color: m.color.clone(), map: m.map });
              bodyMaterials.push(phys);
              return phys;
            }
            // 2. Windows -> Deep Smoked Automotive Glass
            if (name.includes("window")) {
              return new THREE.MeshPhysicalMaterial({
                color: 0x05080f,
                metalness: 0.12,
                roughness: 0.04,
                clearcoat: 1.0,
                clearcoatRoughness: 0.03,
                transparent: true,
                opacity: 0.88,
                envMapIntensity: 1.35,
              });
            }
            // 3. Forged BMW M Alloy Rims -> Machined Brushed Gunmetal Alloy
            if (name.includes("m8rim") || name.includes("chrome")) {
              m.metalness = 0.92;
              m.roughness = 0.22;
              m.envMapIntensity = 1.15;
              m.needsUpdate = true;
              return m;
            }
            // 4. Anodized M Performance Brake Calipers
            if (name.includes("caliper")) {
              m.color.set(0xd9a036);
              m.metalness = 0.68;
              m.roughness = 0.24;
              m.needsUpdate = true;
              return m;
            }
            // 5. Matte Black Trim, Kidney Grille, Radiator, Carbon Pillars & Tires
            if (name.includes("black") || name.includes("pillar") || name.includes("piggrill") || name.includes("raidiator") || name.includes("ff41")) {
              m.metalness = 0.28;
              m.roughness = 0.52;
              m.envMapIntensity = 0.55;
              m.needsUpdate = true;
              return m;
            }
            // 6. Cabin Leather, Alcantara & Dashboard
            if (name.includes("interior") || name.includes("dash") || name.includes("engine")) {
              m.metalness = 0.08;
              m.roughness = 0.78;
              m.envMapIntensity = 0.4;
              m.needsUpdate = true;
              return m;
            }
            // 7. Headlight DRLs & OLED Taillights (subtle realism — NO bloom flare blowout!)
            if (name === "meshesled11mtl" || name === "meshesled111mtl") {
              m.emissive = new THREE.Color(0xeef6ff);
              m.emissiveIntensity = 0.65;
              m.roughness = 0.15;
              return m;
            }
            if (name.includes("redlight") || name.includes("tail")) {
              m.emissive = new THREE.Color(0xc81e1e);
              m.emissiveIntensity = 0.85;
              m.roughness = 0.14;
              return m;
            }
            // Fallback safe roughness so nothing renders as a zero-roughness plastic mirror
            m.roughness = Math.max(m.roughness, 0.35);
            m.envMapIntensity = 0.7;
            return m;
          });
          obj.material = Array.isArray(obj.material) ? upgraded : upgraded[0];
        });

        const fittedBox = new THREE.Box3().setFromObject(model);
        model.position.y -= fittedBox.min.y;

        // Orient front cleanly toward +Z / front-3/4 hero camera
        const fittedSize = new THREE.Vector3();
        fittedBox.getSize(fittedSize);
        if (fittedSize.x > fittedSize.z) {
          carPivot.rotation.y = 0;
        }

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
      const elapsed = clock.elapsedTime;
      const { surge: isSurge, scanActive: isScan, autoOrbit: isOrbit } = stateRef.current;

      surgeSmooth = THREE.MathUtils.lerp(surgeSmooth, isSurge ? 1.0 : 0.0, 0.045);
      sheenUniforms.uTime.value = elapsed;
      sheenUniforms.uSurge.value = surgeSmooth;

      scanGroup.visible = isScan;
      if (isScan) {
        scanGroup.position.x = Math.sin(elapsed * 1.1) * 2.4;
      }

      controls.autoRotate = isOrbit;
      controls.autoRotateSpeed = isSurge ? 1.25 : 0.45;
      controls.update();

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      isDisposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.dispose();
      studioEnv.dispose();
      shadowTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, [compact, defaultScan, defaultSurge]);

  return (
    <div
      className={cn(
        "overflow-hidden select-none cursor-grab active:cursor-grabbing bg-[#06080d]",
        !className?.includes("absolute") && "relative",
        className
      )}
    >
      <div ref={containerRef} className="absolute inset-0 w-full h-full" />

      {!modelReady && !loadError && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#06080d]/90 backdrop-blur-md">
          <p className="font-[var(--font-display)] text-sm font-semibold tracking-wider uppercase text-white">
            Loading BMW M4 Competition Studio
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

      {/* Minimal Luxury Studio Top HUD */}
      <div className="pointer-events-none absolute top-3.5 left-3.5 right-3.5 z-10 flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-full border border-white/15 bg-[#06080d]/70 backdrop-blur-xl px-3.5 py-1.5 flex items-center gap-2 shadow-lg">
            <span className="font-[var(--font-display)] text-xs font-bold tracking-wide text-white">BMW M4</span>
            <span className="h-3 w-px bg-white/20" />
            <span className="font-mono text-[10px] uppercase tracking-wider text-slate-300">Competition · G82</span>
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

      {/* Frosted Liquid-Glass Configurator Dock */}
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
                  paint.id === p.id ? "border-white scale-120 ring-2 ring-white/40" : "border-white/30 hover:scale-110"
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
                scanActive
                  ? "border-sky-400/60 bg-sky-500/25 text-sky-100"
                  : "border-white/15 bg-[#06080d]/65 text-slate-300 hover:border-white/30"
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
                  ? "border-cyan-300/70 bg-gradient-to-r from-emerald-500/35 to-cyan-500/35 text-white"
                  : "border-white/15 bg-[#06080d]/65 text-slate-300 hover:border-white/30"
              )}
            >
              <Waves className="h-3.5 w-3.5" /> {surge ? "Ripples ON" : "Ripples"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
