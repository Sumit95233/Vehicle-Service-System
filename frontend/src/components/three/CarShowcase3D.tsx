import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ScanLine, Zap } from "lucide-react";
import { buildSportsCar, CAR_PALETTES, type CarPalette } from "./buildSportsCar";
import { cn } from "../../lib/format";

interface CarShowcase3DProps {
  className?: string;
  compact?: boolean;
  defaultPaletteId?: string;
  showControls?: boolean;
  defaultBoost?: boolean;
  defaultScan?: boolean;
  plateBadge?: string;
}

export function CarShowcase3D({
  className,
  compact = false,
  defaultPaletteId = "copper",
  showControls = true,
  defaultBoost = false,
  defaultScan = false,
  plateBadge,
}: CarShowcase3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [palette, setPalette] = useState<CarPalette>(
    () => CAR_PALETTES.find((p) => p.id === defaultPaletteId) || CAR_PALETTES[0]
  );
  const [boost, setBoost] = useState(defaultBoost);
  const [scanActive, setScanActive] = useState(defaultScan);
  const [speedKmh, setSpeedKmh] = useState(defaultBoost ? 218 : 118);
  const [webglFailed, setWebglFailed] = useState(false);

  const stateRef = useRef({ boost, scanActive, palette });
  stateRef.current = { boost, scanActive, palette };
  const applyPaletteRef = useRef<((p: CarPalette) => void) | null>(null);

  useEffect(() => {
    applyPaletteRef.current?.(palette);
  }, [palette]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const target = stateRef.current.boost ? 226 : 118;
      setSpeedKmh((prev) => Math.round(prev + (target - prev) * 0.25 + (Math.random() - 0.5) * 4));
    }, 180);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 400;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070a11);
    scene.fog = new THREE.FogExp2(0x070a11, 0.036);

    // Studio PMREM reflections so metallic car paint & glass gleam crisply
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.48;

    const camera = new THREE.PerspectiveCamera(compact ? 36 : 34, width / height, 0.1, 100);
    camera.position.set(5.2, 2.0, 4.4);
    camera.lookAt(0, compact ? 0.62 : 0.42, 0);

    // Surgical HDR Bloom (gentle, zero whiteout!)
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.22, 0.32, 0.94);
    composer.addPass(bloomPass);

    // Crisp Automotive Studio Softbox Lighting
    scene.add(new THREE.HemisphereLight(0xc2d8f2, 0x16141a, 0.85));
    const keyLight = new THREE.DirectionalLight(0xfff5ea, 1.85);
    keyLight.position.set(7, 10, 6);
    scene.add(keyLight);

    const topStrip = new THREE.DirectionalLight(0xffffff, 1.3);
    topStrip.position.set(0, 12, 0);
    scene.add(topStrip);

    const rimLightCopper = new THREE.DirectionalLight(0xff8244, 1.05);
    rimLightCopper.position.set(-7, 4, -5);
    scene.add(rimLightCopper);

    const rimLightCyan = new THREE.DirectionalLight(0x38bdf8, 1.35);
    rimLightCyan.position.set(5, 3, -7);
    scene.add(rimLightCyan);

    const headPool = new THREE.PointLight(0xd9f2ff, 0.9, 8);
    headPool.position.set(4.1, 0.75, 0);
    scene.add(headPool);

    const tailPool = new THREE.PointLight(0xff3b1f, 0.9, 6);
    tailPool.position.set(-3.4, 0.75, 0);
    scene.add(tailPool);

    // Glossy Dark Showroom Highway
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 48),
      new THREE.MeshStandardMaterial({ color: 0x080b13, metalness: 0.25, roughness: 0.62 })
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    // Subtle Scrolling Perspective Grid
    const gridHelper = new THREE.GridHelper(60, 40, 0xec7d47, 0x1e293b);
    gridHelper.position.y = 0.008;
    const gridMats = Array.isArray(gridHelper.material) ? gridHelper.material : [gridHelper.material];
    gridMats.forEach((m) => { m.transparent = true; m.opacity = 0.24; });
    scene.add(gridHelper);

    // Moving glowing highway lane stripes
    const laneStripes: THREE.Mesh[] = [];
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xff8c42, transparent: true, opacity: 0.45 });
    const stripeGeo = new THREE.PlaneGeometry(1.75, 0.09);
    for (let i = 0; i < 12; i++) {
      for (const z of [-2.3, 2.3]) {
        const s = new THREE.Mesh(stripeGeo, stripeMat);
        s.rotation.x = -Math.PI / 2;
        s.position.set(-18 + i * 3.4, 0.015, z);
        scene.add(s);
        laneStripes.push(s);
      }
    }

    // Sleek passing side pylons
    const pylons: THREE.Group[] = [];
    const pylonBodyMat = new THREE.MeshStandardMaterial({ color: 0x141b29, metalness: 0.65, roughness: 0.35 });
    const pylonGlowMat = new THREE.MeshBasicMaterial({ color: 0xf08a56 });
    const pylonCyanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    for (let i = 0; i < 8; i++) {
      for (const zSide of [-1, 1]) {
        const pylon = new THREE.Group();
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.75, 0.12), pylonBodyMat);
        post.position.y = 0.875;
        pylon.add(post);
        const strip = new THREE.Mesh(
          new THREE.BoxGeometry(0.04, 1.15, 0.04),
          zSide === 1 ? pylonGlowMat : pylonCyanMat
        );
        strip.position.set(0, 1.0, zSide * -0.065);
        pylon.add(strip);
        pylon.position.set(-20 + i * 6, 0, zSide * 6.2);
        scene.add(pylon);
        pylons.push(pylon);
      }
    }

    // Wind-tunnel speed streaks
    const streakCount = 64;
    const streakPositions = new Float32Array(streakCount * 6);
    for (let i = 0; i < streakCount; i++) {
      const x = (Math.random() - 0.5) * 28;
      const y = 0.25 + Math.random() * 2.6;
      const z = (Math.random() > 0.5 ? 1 : -1) * (1.7 + Math.random() * 4.2);
      const len = 0.9 + Math.random() * 1.8;
      streakPositions[i * 6] = x;
      streakPositions[i * 6 + 1] = y;
      streakPositions[i * 6 + 2] = z;
      streakPositions[i * 6 + 3] = x + len;
      streakPositions[i * 6 + 4] = y;
      streakPositions[i * 6 + 5] = z;
    }
    const streakGeo = new THREE.BufferGeometry();
    streakGeo.setAttribute("position", new THREE.BufferAttribute(streakPositions, 3));
    const streakMat = new THREE.LineBasicMaterial({ color: 0xffb38a, transparent: true, opacity: 0.28 });
    const streaks = new THREE.LineSegments(streakGeo, streakMat);
    scene.add(streaks);

    // Sculpted 3D GT Sports Car
    const car = buildSportsCar(stateRef.current.palette);
    applyPaletteRef.current = car.applyPalette;
    scene.add(car.root);

    // HOLLOW Holographic Laser Diagnostic Scan Frame (4 thin edges — never blocks the car!)
    const scanGroup = new THREE.Group();
    const scanLaserMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
    });
    const postGeo = new THREE.BoxGeometry(0.032, 1.72, 0.032);
    const leftPost = new THREE.Mesh(postGeo, scanLaserMat);
    leftPost.position.set(0, 0.88, 1.24);
    const rightPost = new THREE.Mesh(postGeo, scanLaserMat);
    rightPost.position.set(0, 0.88, -1.24);
    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.032, 2.52), scanLaserMat);
    topBeam.position.set(0, 1.74, 0);
    const floorBeam = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.015, 2.52), scanLaserMat);
    floorBeam.position.set(0, 0.025, 0);
    const scanVeil = new THREE.Mesh(
      new THREE.PlaneGeometry(2.44, 1.68),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.045,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    scanVeil.rotation.y = Math.PI / 2;
    scanVeil.position.y = 0.88;
    scanGroup.add(leftPost, rightPost, topBeam, floorBeam, scanVeil);
    scene.add(scanGroup);

    // Interactive Drag-to-Orbit + Mouse Parallax
    let pointerX = 0;
    let pointerY = 0;
    let dragging = false;
    let lastDragX = 0;
    let orbitYaw = 0.68;
    let targetYaw = 0.68;

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      pointerX = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      pointerY = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1;
      if (dragging) {
        targetYaw -= (e.clientX - lastDragX) * 0.008;
        lastDragX = e.clientX;
      }
    };
    const onPointerDown = (e: PointerEvent) => { dragging = true; lastDragX = e.clientX; };
    const onPointerUp = () => { dragging = false; };

    container.addEventListener("pointermove", onPointerMove);
    container.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointerup", onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 400;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer.setSize(w, h);
      bloomPass.resolution.set(w, h);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();
    let roadOffset = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;
      const { boost: isBoost, scanActive: isScan } = stateRef.current;

      const worldSpeed = isBoost ? 22 : 11;
      roadOffset = (roadOffset + worldSpeed * dt) % 1.5;

      gridHelper.position.x = -roadOffset;
      for (const s of laneStripes) {
        s.position.x -= worldSpeed * dt;
        if (s.position.x < -19) s.position.x += 40.8;
      }
      for (const pylon of pylons) {
        pylon.position.x -= worldSpeed * dt;
        if (pylon.position.x < -22) pylon.position.x += 48;
      }

      const posArr = streakGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < streakCount; i++) {
        const move = worldSpeed * (isBoost ? 1.8 : 1.05) * dt;
        posArr[i * 6] -= move;
        posArr[i * 6 + 3] -= move;
        if (posArr[i * 6 + 3] < -14) {
          posArr[i * 6] += 28;
          posArr[i * 6 + 3] += 28;
        }
      }
      streakGeo.attributes.position.needsUpdate = true;
      streakMat.opacity = isBoost ? 0.5 : 0.22;

      const wheelAngularSpeed = worldSpeed / 0.39;
      for (const w of car.wheels) w.rotation.z -= wheelAngularSpeed * dt;

      car.bodyGroup.position.y = Math.sin(elapsed * (isBoost ? 14 : 8.5)) * (isBoost ? 0.015 : 0.008);
      car.bodyGroup.rotation.z = THREE.MathUtils.lerp(car.bodyGroup.rotation.z, isBoost ? 0.014 : 0.0, 0.08);
      car.bodyGroup.rotation.x = Math.sin(elapsed * 2.2) * 0.006;

      car.underglowMaterial.opacity = (isBoost ? 0.58 : 0.36) + Math.sin(elapsed * 5) * 0.04;
      car.headlightBeamMaterials.forEach((m) => { m.opacity = isBoost ? 0.085 : 0.048; });
      bloomPass.strength = THREE.MathUtils.lerp(bloomPass.strength, isBoost ? 0.34 : 0.2, 0.06);

      scanGroup.visible = isScan;
      if (isScan) {
        scanGroup.position.x = Math.sin(elapsed * 1.35) * 2.35;
      }

      if (!dragging) {
        targetYaw += Math.sin(elapsed * 0.25) * 0.00045;
      }
      orbitYaw = THREE.MathUtils.lerp(orbitYaw, targetYaw + pointerX * 0.16, 0.045);
      const radius = compact ? 6.4 : 8.2;
      const elevation = (compact ? 1.9 : 2.05) + pointerY * -0.32;
      camera.position.set(
        Math.sin(orbitYaw) * radius + 0.25,
        THREE.MathUtils.clamp(elevation, 1.1, 3.4),
        Math.cos(orbitYaw) * radius
      );
      camera.lookAt(0, compact ? 0.62 : 0.42, 0);

      composer.render();
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      container.removeEventListener("pointermove", onPointerMove);
      container.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      envTarget.dispose();
      pmrem.dispose();
      composer.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, [compact]);

  if (webglFailed) {
    return (
      <div className={cn("relative rounded-2xl bg-[#080c14] border border-white/10 flex items-center justify-center text-slate-400 text-xs p-6", className)}>
        3D Preview requires WebGL support in your browser.
      </div>
    );
  }

  return (
    <div className={cn("overflow-hidden select-none cursor-grab active:cursor-grabbing", !className?.includes("absolute") && "relative", className)}>
      <div ref={containerRef} className="absolute inset-0 w-full h-full" />

      <div className="pointer-events-none absolute top-3.5 left-3.5 right-3.5 flex items-start justify-between gap-2 z-10">
        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-xl border border-white/15 bg-[#090d16]/75 backdrop-blur-md px-3 py-1.5 flex items-baseline gap-1.5">
            <span className="font-mono text-lg font-bold tracking-tight text-white tabular-nums">{speedKmh}</span>
            <span className="font-mono text-[10px] uppercase text-orange-400">KM/H</span>
          </div>
          {plateBadge && (
            <span className="rounded-lg border border-white/15 bg-[#090d16]/75 backdrop-blur-md px-2.5 py-1.5 font-mono text-[11px] font-semibold text-slate-200">
              {plateBadge}
            </span>
          )}
        </div>
        <div className="rounded-full border border-emerald-500/30 bg-[#090d16]/75 backdrop-blur-md px-2.5 py-1 inline-flex items-center gap-1.5 text-[10px] font-medium text-emerald-300">
          <span className="live-dot" /> 3D LIVE · DRAG TO ORBIT
        </div>
      </div>

      {showControls && (
        <div className="absolute bottom-3.5 left-3.5 right-3.5 flex flex-wrap items-center justify-between gap-2 z-10">
          <div className="flex items-center gap-1.5 rounded-full border border-white/15 bg-[#090d16]/75 backdrop-blur-md p-1">
            {CAR_PALETTES.map((p) => (
              <button
                key={p.id}
                type="button"
                title={p.label}
                onClick={(e) => { e.stopPropagation(); setPalette(p); }}
                className={cn(
                  "h-5 w-5 rounded-full border transition-transform cursor-pointer",
                  palette.id === p.id ? "border-white scale-115 ring-2 ring-orange-400/50" : "border-white/25 hover:scale-110"
                )}
                style={{ background: p.swatch }}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setScanActive((v) => !v); }}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold backdrop-blur-md transition-all cursor-pointer",
                scanActive
                  ? "border-sky-400/50 bg-sky-500/25 text-sky-200 shadow-[0_0_14px_rgba(56,189,248,0.28)]"
                  : "border-white/15 bg-[#090d16]/75 text-slate-300 hover:border-white/30"
              )}
            >
              <ScanLine className="h-3.5 w-3.5" /> Scan
            </button>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setBoost((v) => !v); }}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold backdrop-blur-md transition-all cursor-pointer",
                boost
                  ? "border-orange-400/60 bg-orange-500/30 text-orange-100 shadow-[0_0_18px_rgba(236,125,71,0.4)]"
                  : "border-white/15 bg-[#090d16]/75 text-slate-300 hover:border-white/30"
              )}
            >
              <Zap className="h-3.5 w-3.5" /> {boost ? "Boost ON" : "Turbo"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
