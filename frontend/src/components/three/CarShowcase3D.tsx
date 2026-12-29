import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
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
  defaultScan = true,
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
      setSpeedKmh((prev) => {
        const next = prev + (target - prev) * 0.25 + (Math.random() - 0.5) * 4;
        return Math.round(next);
      });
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
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060910);
    scene.fog = new THREE.FogExp2(0x060910, 0.042);

    const camera = new THREE.PerspectiveCamera(compact ? 38 : 36, width / height, 0.1, 100);
    camera.position.set(5.4, 2.25, 4.9);
    camera.lookAt(0, 0.65, 0);

    // HDR Bloom Post-Processing
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.55, 0.45, 0.72);
    composer.addPass(bloomPass);

    // Studio & Rim Lighting
    scene.add(new THREE.HemisphereLight(0x8bb8e8, 0x161215, 1.05));
    const keyLight = new THREE.DirectionalLight(0xfff1e0, 2.8);
    keyLight.position.set(6, 9, 6);
    scene.add(keyLight);

    const rimLightCopper = new THREE.DirectionalLight(0xff7b3a, 2.4);
    rimLightCopper.position.set(-7, 4, -5);
    scene.add(rimLightCopper);

    const rimLightCyan = new THREE.DirectionalLight(0x38bdf8, 1.8);
    rimLightCyan.position.set(4, 3, -7);
    scene.add(rimLightCyan);

    const headPool = new THREE.PointLight(0xd9f2ff, 8, 14);
    headPool.position.set(4.5, 0.9, 0);
    scene.add(headPool);

    const tailPool = new THREE.PointLight(0xff3b1f, 5, 9);
    tailPool.position.set(-3.8, 0.85, 0);
    scene.add(tailPool);

    // Glossy Dark Asphalt Floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 48),
      new THREE.MeshStandardMaterial({ color: 0x070a12, metalness: 0.72, roughness: 0.28 })
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    // Scrolling Perspective Highway Grid
    const gridHelper = new THREE.GridHelper(60, 40, 0xec7d47, 0x1e293b);
    gridHelper.position.y = 0.008;
    const gridMats = Array.isArray(gridHelper.material) ? gridHelper.material : [gridHelper.material];
    gridMats.forEach((m) => { m.transparent = true; m.opacity = 0.34; });
    scene.add(gridHelper);

    // Moving glowing highway lane stripes
    const laneStripes: THREE.Mesh[] = [];
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xff8c42, transparent: true, opacity: 0.65 });
    const stripeGeo = new THREE.PlaneGeometry(1.8, 0.11);
    for (let i = 0; i < 12; i++) {
      for (const z of [-2.35, 2.35]) {
        const s = new THREE.Mesh(stripeGeo, stripeMat);
        s.rotation.x = -Math.PI / 2;
        s.position.set(-18 + i * 3.4, 0.015, z);
        scene.add(s);
        laneStripes.push(s);
      }
    }

    // Passing roadside light pylons (sense of motion!)
    const pylons: THREE.Group[] = [];
    const pylonBodyMat = new THREE.MeshStandardMaterial({ color: 0x121826, metalness: 0.7, roughness: 0.3 });
    const pylonGlowMat = new THREE.MeshBasicMaterial({ color: 0xff7b3a, toneMapped: false });
    const pylonCyanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
    for (let i = 0; i < 8; i++) {
      for (const zSide of [-1, 1]) {
        const pylon = new THREE.Group();
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.9, 0.14), pylonBodyMat);
        post.position.y = 0.95;
        pylon.add(post);
        const strip = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, 1.35, 0.06),
          zSide === 1 ? pylonGlowMat : pylonCyanMat
        );
        strip.position.set(0, 1.1, zSide * -0.07);
        pylon.add(strip);
        pylon.position.set(-20 + i * 6, 0, zSide * 4.4);
        scene.add(pylon);
        pylons.push(pylon);
      }
    }

    // Wind-tunnel speed streaks flying past the car
    const streakCount = 70;
    const streakPositions = new Float32Array(streakCount * 6);
    for (let i = 0; i < streakCount; i++) {
      const x = (Math.random() - 0.5) * 28;
      const y = 0.25 + Math.random() * 2.8;
      const z = (Math.random() > 0.5 ? 1 : -1) * (1.55 + Math.random() * 4.2);
      const len = 0.9 + Math.random() * 1.9;
      streakPositions[i * 6] = x;
      streakPositions[i * 6 + 1] = y;
      streakPositions[i * 6 + 2] = z;
      streakPositions[i * 6 + 3] = x + len;
      streakPositions[i * 6 + 4] = y;
      streakPositions[i * 6 + 5] = z;
    }
    const streakGeo = new THREE.BufferGeometry();
    streakGeo.setAttribute("position", new THREE.BufferAttribute(streakPositions, 3));
    const streakMat = new THREE.LineBasicMaterial({ color: 0xffb38a, transparent: true, opacity: 0.35 });
    const streaks = new THREE.LineSegments(streakGeo, streakMat);
    scene.add(streaks);

    // Build sculpted 3D GT sports car
    const car = buildSportsCar(stateRef.current.palette);
    applyPaletteRef.current = car.applyPalette;
    scene.add(car.root);

    // Holographic Diagnostic Laser Scan Ring
    const scanGroup = new THREE.Group();
    const scanFrameMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const scanRing = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.85, 2.55), scanFrameMat);
    scanRing.position.y = 0.95;
    scanGroup.add(scanRing);
    const scanBarTop = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 2.65), scanFrameMat);
    scanBarTop.position.y = 1.86;
    scanGroup.add(scanBarTop);
    const scanPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.5, 1.8),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.1,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    scanPlane.rotation.y = Math.PI / 2;
    scanPlane.position.y = 0.95;
    scanGroup.add(scanPlane);
    scene.add(scanGroup);

    // Interactive Drag-to-Orbit + Mouse Parallax
    let pointerX = 0;
    let pointerY = 0;
    let dragging = false;
    let lastDragX = 0;
    let orbitYaw = 0.72;
    let targetYaw = 0.72;

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      pointerX = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      pointerY = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1;
      if (dragging) {
        targetYaw -= (e.clientX - lastDragX) * 0.008;
        lastDragX = e.clientX;
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastDragX = e.clientX;
    };
    const onPointerUp = () => { dragging = false; };

    container.addEventListener("pointermove", onPointerMove);
    container.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointerup", onPointerUp);

    // Responsive ResizeObserver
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

    // 60 FPS Animation Loop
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

      // Scroll road grid backward (car drives forward along +X!)
      gridHelper.position.x = -roadOffset;
      for (const s of laneStripes) {
        s.position.x -= worldSpeed * dt;
        if (s.position.x < -19) s.position.x += 40.8;
      }
      for (const pylon of pylons) {
        pylon.position.x -= worldSpeed * dt;
        if (pylon.position.x < -22) pylon.position.x += 48;
      }

      // Wind-tunnel speed streaks
      const posArr = streakGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < streakCount; i++) {
        const move = worldSpeed * (isBoost ? 1.8 : 1.1) * dt;
        posArr[i * 6] -= move;
        posArr[i * 6 + 3] -= move;
        if (posArr[i * 6 + 3] < -14) {
          const shift = 28;
          posArr[i * 6] += shift;
          posArr[i * 6 + 3] += shift;
        }
      }
      streakGeo.attributes.position.needsUpdate = true;
      streakMat.opacity = isBoost ? 0.62 : 0.28;

      // Spin all 4 wheels forward (-Z rotation for +X forward travel)
      const wheelAngularSpeed = worldSpeed / 0.39;
      for (const w of car.wheels) {
        w.rotation.z -= wheelAngularSpeed * dt;
      }

      // Subtle suspension bounce, pitch & boost squat
      const bounce = Math.sin(elapsed * (isBoost ? 14 : 8.5)) * (isBoost ? 0.018 : 0.01);
      car.bodyGroup.position.y = bounce;
      car.bodyGroup.rotation.z = THREE.MathUtils.lerp(car.bodyGroup.rotation.z, isBoost ? 0.016 : 0.0, 0.08);
      car.bodyGroup.rotation.x = Math.sin(elapsed * 2.2) * 0.008;

      // Underglow & bloom pulse in boost mode
      car.underglowMaterial.opacity = (isBoost ? 0.52 : 0.32) + Math.sin(elapsed * 5) * 0.05;
      car.headlightBeamMaterials.forEach((m) => { m.opacity = isBoost ? 0.21 : 0.13; });
      bloomPass.strength = THREE.MathUtils.lerp(bloomPass.strength, isBoost ? 0.78 : 0.52, 0.06);

      // Holographic diagnostic scanner sweep
      scanGroup.visible = isScan;
      if (isScan) {
        scanGroup.position.x = Math.sin(elapsed * 1.4) * 2.45;
      }

      // Smooth cinematic orbit + gentle auto-showcase drift + mouse parallax
      if (!dragging) {
        targetYaw += Math.sin(elapsed * 0.28) * 0.0005;
      }
      orbitYaw = THREE.MathUtils.lerp(orbitYaw, targetYaw + pointerX * 0.18, 0.045);
      const radius = compact ? 6.6 : 7.0;
      const elevation = (compact ? 2.1 : 2.25) + pointerY * -0.35;
      camera.position.set(
        Math.sin(orbitYaw) * radius + 0.35,
        THREE.MathUtils.clamp(elevation, 1.15, 3.6),
        Math.cos(orbitYaw) * radius
      );
      camera.lookAt(0, 0.7, 0);

      composer.render();
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      container.removeEventListener("pointermove", onPointerMove);
      container.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      composer.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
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
    <div className={cn("relative overflow-hidden select-none cursor-grab active:cursor-grabbing", className)}>
      <div ref={containerRef} className="absolute inset-0 w-full h-full" />

      {/* Top HUD Readout */}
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

      {/* Bottom Interactive Controls */}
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
                  ? "border-sky-400/50 bg-sky-500/25 text-sky-200 shadow-[0_0_16px_rgba(56,189,248,0.28)]"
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
                  ? "border-orange-400/60 bg-orange-500/30 text-orange-100 shadow-[0_0_20px_rgba(236,125,71,0.45)]"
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
