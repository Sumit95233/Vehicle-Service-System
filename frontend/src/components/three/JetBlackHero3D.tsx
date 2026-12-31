import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { createStudioEnvironment } from "./createStudioEnvironment";
import {
  SPARK_PARTICLE_FRAGMENT,
  SPARK_PARTICLE_VERTEX,
  STUDIO_FLOOR_FRAGMENT,
  STUDIO_FLOOR_VERTEX,
} from "./jetBlackShaders";
import {
  BRAKE_SPECS,
  buildBrakeAssembly,
  type BrakeSpec,
  type BrakeSpecId,
} from "./buildBrakeAssembly";
import { cn } from "../../lib/format";

export type SculptureFinishId = BrakeSpecId;
export const SCULPTURE_FINISHES = BRAKE_SPECS;

export type BrakeCameraPresetId = "overview" | "caliper" | "hub" | "vanes";

export const BRAKE_CAMERA_PRESETS: { id: BrakeCameraPresetId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "caliper", label: "Caliper" },
  { id: "hub", label: "Hub" },
  { id: "vanes", label: "Vanes" },
];

export interface BrakeTelemetry {
  rpm: number;
  tempC: number;
  torqueNm: number;
}

export interface JetBlackHeroHandle {
  resetView: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  toggleOrbit: () => boolean;
  toggleSurge: () => boolean;
  setFinishById: (id: SculptureFinishId) => void;
  setCameraPreset: (id: BrakeCameraPresetId) => void;
}

interface JetBlackHero3DProps {
  className?: string;
  compact?: boolean;
  heroLayout?: boolean;
  defaultFinishId?: SculptureFinishId | "obsidian" | "titanium" | "velvet";
  onTelemetry?: (t: BrakeTelemetry) => void;
}

function mapLegacyFinish(id?: string): BrakeSpecId {
  if (id === "smoke_track" || id === "titanium") return "smoke_track";
  if (id === "obsidian_spec" || id === "velvet") return "obsidian_spec";
  return "cherry_ceramic";
}

export const JetBlackHero3D = forwardRef<JetBlackHeroHandle, JetBlackHero3DProps>(
  function JetBlackHero3D({ className, compact = false, heroLayout = false, defaultFinishId, onTelemetry }, ref) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [specId, setSpecId] = useState<BrakeSpecId>(() => mapLegacyFinish(defaultFinishId));
    const prefersReducedMotion = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const [spinning, setSpinning] = useState(!prefersReducedMotion);
    const [surge, setSurge] = useState(false);
    const [sceneReady, setSceneReady] = useState(false);
    const [webglError, setWebglError] = useState<string | null>(null);

    const stateRef = useRef({ specId, spinning, surge });
    stateRef.current = { specId, spinning, surge };
    const telemetryCbRef = useRef(onTelemetry);
    telemetryCbRef.current = onTelemetry;
    const applySpecRef = useRef<((spec: BrakeSpec) => void) | null>(null);
    const cameraActionsRef = useRef<{
      resetView: () => void;
      zoomIn: () => void;
      zoomOut: () => void;
      setCameraPreset: (id: BrakeCameraPresetId) => void;
    } | null>(null);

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
      setCameraPreset: (id: BrakeCameraPresetId) => cameraActionsRef.current?.setCameraPreset(id),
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
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 768 ? 1.5 : 2.0));
      renderer.setSize(width, height);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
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
      scene.environmentIntensity = 0.78;

      const computeFraming = (w: number, h: number) => {
        const aspect = w / Math.max(h, 1);
        if (heroLayout) {
          if (w < 1024) {
            return { pos: new THREE.Vector3(1.4, 0.85, aspect < 0.8 ? 9.0 : 7.8), target: new THREE.Vector3(0, 0.0, 0), shift: 0, scale: 0.76 };
          }
          return { pos: new THREE.Vector3(2.35, 0.68, w < 1480 ? 8.2 : 7.5), target: new THREE.Vector3(w < 1480 ? 0.55 : 0.22, -0.06, 0), shift: w < 1480 ? -0.72 : -0.12, scale: w < 1480 ? 0.76 : 0.80 };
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
      controls.minDistance = compact ? 2.5 : 3.0;
      controls.maxDistance = heroLayout ? 10.6 : 8.5;
      controls.minPolarAngle = 0.22;
      controls.maxPolarAngle = Math.PI / 2 + 0.18;
      controls.target.copy(defaultTarget);
      controls.update();

      let transitionGoal: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;
      const flyTo = (pos: THREE.Vector3, target: THREE.Vector3) => {
        if (reducedMotion) {
          camera.position.copy(pos);
          controls.target.copy(target);
          controls.update();
          transitionGoal = null;
          return;
        }
        transitionGoal = { pos: pos.clone(), target: target.clone() };
      };

      const presetVectors = (preset: BrakeCameraPresetId) => {
        const s = initFrame.scale;
        const distScale = heroLayout ? 1.15 : 0.96;
        switch (preset) {
          case "caliper":
            return {
              pos: new THREE.Vector3(2.4 * distScale, 0.85, 3.6 * distScale),
              target: new THREE.Vector3(0.85 * s + initFrame.shift, 0.28 * s, 0.08),
            };
          case "hub":
            return {
              pos: new THREE.Vector3(-0.35 + initFrame.shift * 0.5, 0.35, 3.45 * distScale),
              target: new THREE.Vector3(initFrame.shift, 0.04, 0.0),
            };
          case "vanes":
            return {
              pos: new THREE.Vector3(-3.3 * distScale, 0.65, -3.5 * distScale),
              target: new THREE.Vector3(initFrame.shift, 0.0, -0.05),
            };
          case "overview":
          default:
            return { pos: defaultPos.clone(), target: defaultTarget.clone() };
        }
      };

      let isDragging = false;
      const onStart = () => {
        isDragging = true;
        transitionGoal = null;
      };
      const onEnd = () => { isDragging = false; };
      controls.addEventListener("start", onStart);
      controls.addEventListener("end", onEnd);

      cameraActionsRef.current = {
        resetView: () => flyTo(defaultPos, defaultTarget),
        zoomIn: () => {
          transitionGoal = null;
          const d = camera.position.clone().sub(controls.target);
          camera.position.copy(controls.target).add(d.normalize().multiplyScalar(Math.max(controls.minDistance, d.length() * 0.82)));
        },
        zoomOut: () => {
          transitionGoal = null;
          const d = camera.position.clone().sub(controls.target);
          camera.position.copy(controls.target).add(d.normalize().multiplyScalar(Math.min(controls.maxDistance, d.length() * 1.2)));
        },
        setCameraPreset: (id: BrakeCameraPresetId) => {
          const { pos, target } = presetVectors(id);
          flyTo(pos, target);
        },
      };

      // Studio light rig with animated breathing rim
      scene.add(new THREE.HemisphereLight(0xdbe0ea, 0x09090d, 0.44));
      const keyLight = new THREE.DirectionalLight(0xfcfaf7, 2.25);
      keyLight.position.set(4.6, 5.8, 6.2);
      scene.add(keyLight);

      const frontFill = new THREE.DirectionalLight(0xcfd6e3, 1.58);
      frontFill.position.set(-4.2, 2.2, 6.5);
      scene.add(frontFill);

      const smokeRim = new THREE.DirectionalLight(0xb8c0ce, 1.5);
      smokeRim.position.set(-5.4, 3.2, -4.2);
      scene.add(smokeRim);

      const backLight = new THREE.DirectionalLight(0xe5e7eb, 1.3);
      backLight.position.set(2.4, 3.8, -6.4);
      scene.add(backLight);

      const cherryKick = new THREE.PointLight(0xd92646, 6.8, 15, 1.85);
      cherryKick.position.set(-0.3, -2.3, 1.45);
      scene.add(cherryKick);

      const stageGroup = new THREE.Group();
      stageGroup.position.set(initFrame.shift, 0.08, 0);
      stageGroup.scale.setScalar(initFrame.scale);
      scene.add(stageGroup);

      const initSpec = BRAKE_SPECS.find((s) => s.id === stateRef.current.specId) || BRAKE_SPECS[0];
      const brake = buildBrakeAssembly(initSpec, maxAniso);
      brake.root.rotation.set(-0.06, -0.26, 0.0);
      stageGroup.add(brake.root);

      // Orbiting CNC Dyno Gyroscope Ring + Cherry Active Sector Arc
      const gyroGroup = new THREE.Group();
      const outerHairlineGeo = new THREE.TorusGeometry(2.14, 0.006, 8, 128);
      const outerHairlineMat = new THREE.MeshBasicMaterial({ color: 0x6b7280, transparent: true, opacity: 0.38 });
      const outerHairline = new THREE.Mesh(outerHairlineGeo, outerHairlineMat);

      const arcGeo = new THREE.TorusGeometry(2.14, 0.015, 10, 64, Math.PI * 0.42);
      const arcMat = new THREE.MeshBasicMaterial({ color: initSpec.accentHex, transparent: true, opacity: 0.85 });
      const arcA = new THREE.Mesh(arcGeo, arcMat);
      const arcB = new THREE.Mesh(arcGeo, arcMat);
      arcB.rotation.z = Math.PI;

      const tickGeo = new THREE.BoxGeometry(0.08, 0.012, 0.012);
      const tickMat = new THREE.MeshBasicMaterial({ color: 0x9ca3af, transparent: true, opacity: 0.5 });
      const tickCount = 24;
      const ticks = new THREE.InstancedMesh(tickGeo, tickMat, tickCount);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < tickCount; i++) {
        const a = (i / tickCount) * Math.PI * 2;
        dummy.position.set(Math.cos(a) * 2.04, Math.sin(a) * 2.04, 0);
        dummy.rotation.set(0, 0, a);
        dummy.scale.set(i % 6 === 0 ? 1.55 : 0.75, 1, 1);
        dummy.updateMatrix();
        ticks.setMatrixAt(i, dummy.matrix);
      }
      ticks.instanceMatrix.needsUpdate = true;

      gyroGroup.add(outerHairline, arcA, arcB, ticks);
      brake.root.add(gyroGroup);

      // Volumetric Brake Sparks / Studio Atmospheric Motes
      const particleCount = compact ? 70 : 120;
      const positions = new Float32Array(particleCount * 3);
      const velocities = new Float32Array(particleCount * 3);
      const sizes = new Float32Array(particleCount);
      const seeds = new Float32Array(particleCount);

      const resetParticle = (i: number, sparkMode: boolean) => {
        if (sparkMode) {
          // Tangential exit right off the 6-piston caliper / rotor edge
          const angle = -0.5 + (Math.random() - 0.5) * 1.1;
          const r = 1.48 + Math.random() * 0.28;
          positions[i * 3] = Math.cos(angle) * r;
          positions[i * 3 + 1] = Math.sin(angle) * r;
          positions[i * 3 + 2] = (Math.random() - 0.5) * 0.28;
          const spd = 1.4 + Math.random() * 2.8;
          velocities[i * 3] = Math.sin(angle) * spd * (0.7 + Math.random() * 0.5);
          velocities[i * 3 + 1] = -Math.cos(angle) * spd - Math.random() * 0.7;
          velocities[i * 3 + 2] = (Math.random() - 0.5) * 1.1;
        } else {
          const theta = Math.random() * Math.PI * 2;
          const radius = 1.8 + Math.random() * 3.1;
          positions[i * 3] = Math.cos(theta) * radius;
          positions[i * 3 + 1] = (Math.random() - 0.45) * 3.4;
          positions[i * 3 + 2] = (Math.random() - 0.5) * 2.6;
          velocities[i * 3] = (Math.random() - 0.5) * 0.14;
          velocities[i * 3 + 1] = 0.08 + Math.random() * 0.16;
          velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.10;
        }
        sizes[i] = 0.16 + Math.random() * 0.34;
        seeds[i] = Math.random();
      };
      for (let i = 0; i < particleCount; i++) resetParticle(i, false);

      const sparkGeo = new THREE.BufferGeometry();
      sparkGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      sparkGeo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
      sparkGeo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
      const sparkUniforms = {
        uTime: { value: 0 },
        uEnergy: { value: 0 },
        uAccent: { value: new THREE.Color(initSpec.accentHex) },
      };
      const sparkMat = new THREE.ShaderMaterial({
        vertexShader: SPARK_PARTICLE_VERTEX,
        fragmentShader: SPARK_PARTICLE_FRAGMENT,
        uniforms: sparkUniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const sparks = new THREE.Points(sparkGeo, sparkMat);
      brake.root.add(sparks);

      // Matte Jet-Black dyno floor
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
        arcMat.color.set(spec.accentHex);
        sparkUniforms.uAccent.value.set(spec.accentHex);
      };

      const pointer = { tx: 0, ty: 0, x: 0, y: 0 };
      const onPointerMove = (e: PointerEvent) => {
        if (reducedMotion) return;
        pointer.tx = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 0.24;
        pointer.ty = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 0.14;
      };
      window.addEventListener("pointermove", onPointerMove, { passive: true });

      const resizeObserver = new ResizeObserver(() => {
        const w = container.clientWidth || 640;
        const h = container.clientHeight || 420;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 768 ? 1.5 : 2.0));
        renderer.setSize(w, h);
        const f = computeFraming(w, h);
        stageGroup.position.x = f.shift;
        stageGroup.scale.setScalar(f.scale);
        if (!isDragging && !transitionGoal) {
          defaultPos.copy(f.pos);
          defaultTarget.copy(f.target);
        }
      });
      resizeObserver.observe(container);

      let rafId = 0;
      let last = performance.now();
      let elapsed = 0;
      let energySmooth = 0;
      let speedSmooth = stateRef.current.spinning ? 0.58 : 0;
      let lastTelemetryAt = 0;
      let isVisible = true;
      let isTabActive = !document.hidden;
      let disposed = false;
      let firstFramePainted = false;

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
        energySmooth = THREE.MathUtils.lerp(energySmooth, targetEnergy, 0.055);

        const targetSpeed = stateRef.current.spinning ? 0.58 + energySmooth * 4.5 : 0.0;
        speedSmooth = THREE.MathUtils.lerp(speedSmooth, targetSpeed, 0.08);
        brake.rotorSpin.rotation.z -= dt * speedSmooth;

        // Gyro ring counter-rotation & energy highlight
        gyroGroup.rotation.z += dt * (0.09 + energySmooth * 0.55);
        arcMat.opacity = 0.45 + energySmooth * 0.52;
        outerHairlineMat.opacity = 0.25 + energySmooth * 0.28;

        // Update particles
        if (!reducedMotion) {
          const posAttr = sparkGeo.attributes.position as THREE.BufferAttribute;
          const arr = posAttr.array as Float32Array;
          const sparkMode = energySmooth > 0.35;
          for (let i = 0; i < particleCount; i++) {
            const k = i * 3;
            arr[k] += velocities[k] * dt * (sparkMode ? 1.6 : 1.0);
            arr[k + 1] += velocities[k + 1] * dt * (sparkMode ? 1.6 : 1.0);
            arr[k + 2] += velocities[k + 2] * dt;
            if (sparkMode) velocities[k + 1] -= 2.4 * dt;

            const out = Math.hypot(arr[k], arr[k + 1]) > 5.0 || arr[k + 1] < -2.6 || arr[k + 1] > 2.8;
            if (out) resetParticle(i, sparkMode);
          }
          posAttr.needsUpdate = true;
        }

        // Dynamic breathing key rim light
        smokeRim.intensity = 1.45 + Math.sin(elapsed * 0.9) * 0.22 + energySmooth * 0.8;

        if (transitionGoal && !isDragging) {
          const alpha = 1 - Math.exp(-5.4 * dt);
          camera.position.lerp(transitionGoal.pos, alpha);
          controls.target.lerp(transitionGoal.target, alpha);
          if (
            camera.position.distanceTo(transitionGoal.pos) < 0.015 &&
            controls.target.distanceTo(transitionGoal.target) < 0.015
          ) {
            camera.position.copy(transitionGoal.pos);
            controls.target.copy(transitionGoal.target);
            transitionGoal = null;
          }
        }

        brake.thermalMat.opacity = energySmooth * (0.68 + 0.12 * Math.sin(elapsed * 6.0));
        cherryKick.intensity = 6.8 + energySmooth * 14.5;

        pointer.x = THREE.MathUtils.lerp(pointer.x, pointer.tx, 0.05);
        pointer.y = THREE.MathUtils.lerp(pointer.y, pointer.ty, 0.05);
        if (!isDragging && !transitionGoal) {
          brake.root.rotation.y = -0.26 + pointer.x;
          brake.root.rotation.x = -0.06 + pointer.y;
        }
        stageGroup.position.y = reducedMotion ? 0.08 : 0.08 + Math.sin(elapsed * 0.9) * 0.04;

        floorUniforms.uTime.value = elapsed;
        floorUniforms.uEnergy.value = energySmooth;
        sparkUniforms.uTime.value = elapsed;
        sparkUniforms.uEnergy.value = energySmooth;

        // Throttled live telemetry callback (10Hz max — zero React re-render spam!)
        if (telemetryCbRef.current && now - lastTelemetryAt > 110) {
          lastTelemetryAt = now;
          const rpm = Math.round(speedSmooth * 365);
          const tempC = Math.round(52 + energySmooth * 688 + (speedSmooth > 0.1 ? 14 : 0) + Math.sin(elapsed * 2.1) * (energySmooth > 0.2 ? 9 : 1));
          const torqueNm = Math.round(energySmooth * 1420 + speedSmooth * 38);
          telemetryCbRef.current({ rpm, tempC, torqueNm });
        }

        controls.update();
        renderer.render(scene, camera);

        if (!firstFramePainted) {
          firstFramePainted = true;
          setSceneReady(true);
        }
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
        outerHairlineGeo.dispose(); outerHairlineMat.dispose();
        arcGeo.dispose(); arcMat.dispose();
        tickGeo.dispose(); tickMat.dispose();
        sparkGeo.dispose(); sparkMat.dispose();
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
        <div
          aria-hidden={sceneReady}
          className={cn(
            "pointer-events-none absolute inset-0 flex items-center justify-center bg-[#050507] transition-opacity duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]",
            sceneReady ? "opacity-0" : "opacity-100"
          )}
        >
          <div className="h-20 w-20 rounded-full border border-white/10 border-t-[#d92646] animate-spin" />
        </div>
      </div>
    );
  }
);