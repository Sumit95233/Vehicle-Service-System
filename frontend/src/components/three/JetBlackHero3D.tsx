import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { createStudioEnvironment } from "./createStudioEnvironment";
import { STUDIO_FLOOR_FRAGMENT, STUDIO_FLOOR_VERTEX } from "./jetBlackShaders";
import {
  BRAKE_SPECS,
  buildBrakeAssembly,
  type BrakeSpec,
  type BrakeSpecId,
} from "./buildBrakeAssembly";
import { cn } from "../../lib/format";

export type SculptureFinishId = BrakeSpecId;
export const SCULPTURE_FINISHES = BRAKE_SPECS;

export interface JetBlackHeroHandle {
  resetView: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  toggleOrbit: () => boolean;
  toggleSurge: () => boolean;
  setFinishById: (id: SculptureFinishId) => void;
}

interface JetBlackHero3DProps {
  className?: string;
  compact?: boolean;
  heroLayout?: boolean;
  defaultFinishId?: SculptureFinishId | "obsidian" | "titanium" | "velvet";
}

function mapLegacyFinish(id?: string): BrakeSpecId {
  if (id === "smoke_track" || id === "titanium") return "smoke_track";
  if (id === "obsidian_spec" || id === "velvet") return "obsidian_spec";
  return "cherry_ceramic";
}

export const JetBlackHero3D = forwardRef<JetBlackHeroHandle, JetBlackHero3DProps>(
  function JetBlackHero3D({ className, compact = false, heroLayout = false, defaultFinishId }, ref) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [specId, setSpecId] = useState<BrakeSpecId>(() => mapLegacyFinish(defaultFinishId));
    const prefersReducedMotion = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const [spinning, setSpinning] = useState(!prefersReducedMotion);
    const [surge, setSurge] = useState(false);
    const [webglError, setWebglError] = useState<string | null>(null);

    const stateRef = useRef({ specId, spinning, surge });
    stateRef.current = { specId, spinning, surge };
    const applySpecRef = useRef<((spec: BrakeSpec) => void) | null>(null);
    const cameraActionsRef = useRef<{ resetView: () => void; zoomIn: () => void; zoomOut: () => void } | null>(null);

    useEffect(() => {
      const spec = BRAKE_SPECS.find((s) => s.id === specId) || BRAKE_SPECS[0];
      applySpecRef.current?.(spec);
    }, [specId]);

    useImperativeHandle(ref, () => ({
      resetView: () => cameraActionsRef.current?.resetView(),
      zoomIn: () => cameraActionsRef.current?.zoomIn(),
      zoomOut: () => cameraActionsRef.current?.zoomOut(),
      toggleOrbit: () => {
        const next = !stateRef.current.spinning;
        setSpinning(next);
        return next;
      },
      toggleSurge: () => {
        const next = !stateRef.current.surge;
        setSurge(next);
        return next;
      },
      setFinishById: (id: SculptureFinishId) => setSpecId(mapLegacyFinish(id)),
    }), []);

    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;
      const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance", alpha: false });
      } catch {
        setWebglError("WebGL unavailable.");
        return;
      }

      const width = container.clientWidth || 640;
      const height = container.clientHeight || 420;
      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5));
      renderer.setSize(width, height);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      container.appendChild(renderer.domElement);

      const onContextLost = (e: Event) => {
        e.preventDefault();
        setWebglError("3D view paused after graphics context reset.");
      };
      const onContextRestored = () => setWebglError(null);
      renderer.domElement.addEventListener("webglcontextlost", onContextLost, false);
      renderer.domElement.addEventListener("webglcontextrestored", onContextRestored, false);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x050507);
      scene.fog = new THREE.Fog(0x050507, 11, 28);

      const studioEnv = createStudioEnvironment(renderer, (hdrTex) => {
        scene.environment = hdrTex;
      });
      scene.environment = studioEnv.texture;
      scene.environmentIntensity = 0.72;

      const computeFraming = (w: number, h: number) => {
        const aspect = w / Math.max(h, 1);
        if (heroLayout) {
          if (w < 1024) {
            return { pos: new THREE.Vector3(1.4, 0.85, aspect < 0.8 ? 9.0 : 7.8), target: new THREE.Vector3(0, 0.0, 0), shift: 0, scale: 0.78 };
          }
          // Hero pocket cleanly centered between left headline & right Sign In card
          return { pos: new THREE.Vector3(2.35, 0.68, aspect < 1.45 ? 8.0 : 7.4), target: new THREE.Vector3(0.18, -0.06, 0), shift: -0.08, scale: 0.80 };
        }
        return { pos: new THREE.Vector3(2.25, compact ? 0.68 : 0.80, compact ? 5.35 : 5.65), target: new THREE.Vector3(0.05, -0.04, 0), shift: 0, scale: compact ? 0.86 : 0.90 };
      };
      const initFrame = computeFraming(width, height);
      const defaultPos = initFrame.pos.clone();
      const defaultTarget = initFrame.target.clone();

      const camera = new THREE.PerspectiveCamera(heroLayout ? 35 : 34, width / height, 0.1, 60);
      camera.position.copy(defaultPos);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.055;
      controls.enablePan = false;
      controls.minDistance = compact ? 3.1 : 3.6;
      controls.maxDistance = heroLayout ? 10.6 : 8.5;
      controls.minPolarAngle = 0.22;
      controls.maxPolarAngle = Math.PI / 2 + 0.18;
      controls.target.copy(defaultTarget);
      controls.update();

      let isDragging = false;
      const onStart = () => { isDragging = true; };
      const onEnd = () => { isDragging = false; };
      controls.addEventListener("start", onStart);
      controls.addEventListener("end", onEnd);

      cameraActionsRef.current = {
        resetView: () => { camera.position.copy(defaultPos); controls.target.copy(defaultTarget); controls.update(); },
        zoomIn: () => {
          const d = camera.position.clone().sub(controls.target);
          camera.position.copy(controls.target).add(d.normalize().multiplyScalar(Math.max(controls.minDistance, d.length() * 0.82)));
        },
        zoomOut: () => {
          const d = camera.position.clone().sub(controls.target);
          camera.position.copy(controls.target).add(d.normalize().multiplyScalar(Math.min(controls.maxDistance, d.length() * 1.2)));
        },
      };

      // Studio light rig: sweeping cool-smoke face fill + neutral key + clean rear rim + low cherry bounce
      scene.add(new THREE.HemisphereLight(0xdbe0ea, 0x09090d, 0.42));
      const keyLight = new THREE.DirectionalLight(0xfcfaf7, 2.15);
      keyLight.position.set(4.6, 5.8, 6.2);
      scene.add(keyLight);

      const frontFill = new THREE.DirectionalLight(0xcfd6e3, 1.55);
      frontFill.position.set(-4.2, 2.2, 6.5);
      scene.add(frontFill);

      const smokeRim = new THREE.DirectionalLight(0xb8c0ce, 1.45);
      smokeRim.position.set(-5.4, 3.2, -4.2);
      scene.add(smokeRim);

      const backLight = new THREE.DirectionalLight(0xe5e7eb, 1.25);
      backLight.position.set(2.4, 3.8, -6.4);
      scene.add(backLight);

      // Positioned low beneath rotor so it casts studio bounce without a hotspot dot on the hub
      const cherryKick = new THREE.PointLight(0xd92646, 6.2, 14, 1.9);
      cherryKick.position.set(-0.3, -2.35, 1.4);
      scene.add(cherryKick);

      const stageGroup = new THREE.Group();
      stageGroup.position.set(initFrame.shift, 0.08, 0);
      stageGroup.scale.setScalar(initFrame.scale);
      scene.add(stageGroup);

      const initSpec = BRAKE_SPECS.find((s) => s.id === stateRef.current.specId) || BRAKE_SPECS[0];
      const brake = buildBrakeAssembly(initSpec, maxAniso);
      brake.root.rotation.set(-0.06, -0.26, 0.0);
      stageGroup.add(brake.root);

      // Matte Jet-Black precision workshop bay floor with radial torque rings & cherry bounce
      const floorUniforms = {
        uTime: { value: 0 },
        uEnergy: { value: 0 },
        uBounceColor: { value: new THREE.Color(initSpec.accentHex) },
        uBounceStrength: { value: initSpec.bounceStrength },
      };
      const floorGeo = new THREE.PlaneGeometry(24, 24);
      const floorMat = new THREE.ShaderMaterial({
        vertexShader: STUDIO_FLOOR_VERTEX,
        fragmentShader: STUDIO_FLOOR_FRAGMENT,
        uniforms: floorUniforms,
        transparent: true,
        depthWrite: false,
      });
      const floorMesh = new THREE.Mesh(floorGeo, floorMat);
      floorMesh.rotation.x = -Math.PI / 2;
      floorMesh.position.set(0, -1.98, 0);
      stageGroup.add(floorMesh);

      applySpecRef.current = (spec: BrakeSpec) => {
        brake.applySpec(spec);
        floorUniforms.uBounceColor.value.set(spec.accentHex);
        floorUniforms.uBounceStrength.value = spec.bounceStrength;
        cherryKick.color.set(spec.accentHex);
      };

      // Subtle pointer-follow tilt inertia
      const pointer = { tx: 0, ty: 0, x: 0, y: 0 };
      const onPointerMove = (e: PointerEvent) => {
        if (reducedMotion) return;
        pointer.tx = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 0.28;
        pointer.ty = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 0.16;
      };
      window.addEventListener("pointermove", onPointerMove, { passive: true });

      const resizeObserver = new ResizeObserver(() => {
        const w = container.clientWidth || 640;
        const h = container.clientHeight || 420;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        const f = computeFraming(w, h);
        stageGroup.position.x = f.shift;
        stageGroup.scale.setScalar(f.scale);
        if (!isDragging) {
          defaultPos.copy(f.pos);
          defaultTarget.copy(f.target);
        }
      });
      resizeObserver.observe(container);

      let rafId = 0;
      let last = performance.now();
      let elapsed = 0;
      let energySmooth = 0;
      let isVisible = true;
      let isTabActive = !document.hidden;
      let disposed = false;

      const stopLoop = () => {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      };

      const startLoop = () => {
        if (!rafId && !disposed && isVisible && isTabActive) {
          last = performance.now();
          rafId = requestAnimationFrame(animate);
        }
      };

      const onVisibilityChange = () => {
        isTabActive = !document.hidden;
        if (isTabActive) startLoop();
        else stopLoop();
      };
      document.addEventListener("visibilitychange", onVisibilityChange);

      const intersectionObserver = typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(([entry]) => {
            isVisible = entry?.isIntersecting ?? true;
            if (isVisible) startLoop();
            else stopLoop();
          }, { threshold: 0.02 })
        : null;
      intersectionObserver?.observe(container);

      const animate = () => {
        if (disposed || !isVisible || !isTabActive) {
          rafId = 0;
          return;
        }
        rafId = requestAnimationFrame(animate);
        const now = performance.now();
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        elapsed += dt;

        const targetEnergy = stateRef.current.surge ? 1.0 : 0.0;
        energySmooth = THREE.MathUtils.lerp(energySmooth, targetEnergy, 0.045);

        if (stateRef.current.spinning) {
          const speed = 0.58 + energySmooth * 4.2;
          brake.rotorSpin.rotation.z -= dt * speed;
        }

        // Smooth thermal cherry glow across drilled friction track during high-RPM heat test
        brake.thermalMat.opacity = energySmooth * (0.62 + 0.10 * Math.sin(elapsed * 5.0));
        cherryKick.intensity = 6.2 + energySmooth * 12.0;

        pointer.x = THREE.MathUtils.lerp(pointer.x, pointer.tx, 0.05);
        pointer.y = THREE.MathUtils.lerp(pointer.y, pointer.ty, 0.05);
        if (!isDragging) {
          brake.root.rotation.y = -0.26 + pointer.x;
          brake.root.rotation.x = -0.06 + pointer.y;
        }
        stageGroup.position.y = reducedMotion ? 0.08 : 0.08 + Math.sin(elapsed * 0.9) * 0.045;

        floorUniforms.uTime.value = elapsed;
        floorUniforms.uEnergy.value = energySmooth;

        controls.update();
        renderer.render(scene, camera);
      };
      animate();

      return () => {
        disposed = true;
        stopLoop();
        document.removeEventListener("visibilitychange", onVisibilityChange);
        intersectionObserver?.disconnect();
        resizeObserver.disconnect();
        window.removeEventListener("pointermove", onPointerMove);
        renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
        renderer.domElement.removeEventListener("webglcontextrestored", onContextRestored);
        controls.removeEventListener("start", onStart);
        controls.removeEventListener("end", onEnd);
        controls.dispose();
        studioEnv.dispose();
        brake.dispose();
        floorGeo.dispose(); floorMat.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
      };
    }, [compact, heroLayout]);

    if (webglError) {
      return (
        <div className={cn("bg-[radial-gradient(circle_at_50%_48%,#220c12_0%,#0c0c10_42%,#050507_80%)] flex flex-col items-center justify-center gap-3 px-6 text-center", className)}>
          <div className="h-24 w-24 rounded-full border-4 border-white/10 ring-2 ring-[#d92646]/35 bg-[radial-gradient(circle,#1e1f26_0%,#0a0a0d_68%)] flex items-center justify-center shadow-[0_0_50px_rgba(217,38,70,0.2)]">
            <div className="h-9 w-9 rounded-full border border-[#d92646]/50 bg-[#050507]" />
          </div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#a3a8b3]">AutoPulse Carbon-Ceramic Stage</p>
          <p className="text-xs text-[#727884]">{webglError}</p>
        </div>
      );
    }

    return (
      <div className={cn("overflow-hidden select-none cursor-grab active:cursor-grabbing bg-[#050507]", !className?.includes("absolute") && !className?.includes("fixed") && "relative", className)}>
        <div ref={containerRef} className="absolute inset-0 w-full h-full" />
      </div>
    );
  }
);