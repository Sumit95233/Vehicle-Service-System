import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  FLUID_ORB_FRAGMENT,
  FLUID_ORB_VERTEX,
  STUDIO_FLOOR_FRAGMENT,
  STUDIO_FLOOR_VERTEX,
} from "./jetBlackShaders";
import { cn } from "../../lib/format";

export type SculptureFinishId = "obsidian" | "titanium" | "velvet";

export interface SculptureFinish {
  id: SculptureFinishId;
  label: string;
  baseHex: string;
  smokeHex: string;
  cherryHex: string;
  highlightHex: string;
  ringHex: string;
  metalness: number;
  cherryGlow: number;
  bounceStrength: number;
  swatch: string;
}

export const SCULPTURE_FINISHES: SculptureFinish[] = [
  {
    id: "obsidian",
    label: "Liquid Obsidian",
    baseHex: "#08080b",
    smokeHex: "#8d93a1",
    cherryHex: "#cf1d3b",
    highlightHex: "#ff4d6d",
    ringHex: "#626875",
    metalness: 0.78,
    cherryGlow: 0.96,
    bounceStrength: 0.22,
    swatch: "linear-gradient(135deg,#2a2c33 0%,#060608 55%,#c81e3a 100%)",
  },
  {
    id: "titanium",
    label: "Smoke Mercury",
    baseHex: "#2e323a",
    smokeHex: "#c2c7d1",
    cherryHex: "#d92646",
    highlightHex: "#ff6680",
    ringHex: "#3a3e48",
    metalness: 0.94,
    cherryGlow: 0.68,
    bounceStrength: 0.14,
    swatch: "linear-gradient(135deg,#d1d5db 0%,#4b515c 58%,#c81e3a 100%)",
  },
  {
    id: "velvet",
    label: "Cherry Ferrofluid",
    baseHex: "#14090d",
    smokeHex: "#7b7f8a",
    cherryHex: "#e11d48",
    highlightHex: "#ff5c77",
    ringHex: "#554c50",
    metalness: 0.68,
    cherryGlow: 1.38,
    bounceStrength: 0.30,
    swatch: "linear-gradient(135deg,#1d0d12 0%,#a3142c 55%,#ff4d6d 100%)",
  },
];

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
  defaultFinishId?: SculptureFinishId;
}

function createParticleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0.0, "rgba(255,255,255,1)");
  grad.addColorStop(0.32, "rgba(255,255,255,0.48)");
  grad.addColorStop(1.0, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export const JetBlackHero3D = forwardRef<JetBlackHeroHandle, JetBlackHero3DProps>(
  function JetBlackHero3D({ className, compact = false, heroLayout = false, defaultFinishId = "obsidian" }, ref) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [finishId, setFinishId] = useState<SculptureFinishId>(defaultFinishId);
    const [autoOrbit, setAutoOrbit] = useState(true);
    const [surge, setSurge] = useState(false);
    const [webglError, setWebglError] = useState<string | null>(null);

    const stateRef = useRef({ finishId, autoOrbit, surge });
    stateRef.current = { finishId, autoOrbit, surge };
    const targetFinishRef = useRef<SculptureFinish>(
      SCULPTURE_FINISHES.find((f) => f.id === defaultFinishId) || SCULPTURE_FINISHES[0]
    );
    const cameraActionsRef = useRef<{ resetView: () => void; zoomIn: () => void; zoomOut: () => void } | null>(null);

    useEffect(() => {
      targetFinishRef.current =
        SCULPTURE_FINISHES.find((item) => item.id === finishId) || SCULPTURE_FINISHES[0];
    }, [finishId]);

    useImperativeHandle(ref, () => ({
      resetView: () => cameraActionsRef.current?.resetView(),
      zoomIn: () => cameraActionsRef.current?.zoomIn(),
      zoomOut: () => cameraActionsRef.current?.zoomOut(),
      toggleOrbit: () => {
        const next = !stateRef.current.autoOrbit;
        setAutoOrbit(next);
        return next;
      },
      toggleSurge: () => {
        const next = !stateRef.current.surge;
        setSurge(next);
        return next;
      },
      setFinishById: (id: SculptureFinishId) => setFinishId(id),
    }), []);

    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance", alpha: false });
      } catch {
        setWebglError("WebGL unavailable.");
        return;
      }

      const width = container.clientWidth || 640;
      const height = container.clientHeight || 420;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5));
      renderer.setSize(width, height);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x050507);
      scene.fog = new THREE.Fog(0x050507, 10, 26);

      const computeFraming = (w: number, h: number) => {
        const aspect = w / Math.max(h, 1);
        if (heroLayout) {
          if (w < 1024) {
            return { pos: new THREE.Vector3(0, 0.72, aspect < 0.8 ? 8.8 : 7.6), target: new THREE.Vector3(0, 0.05, 0), shift: 0, scale: 0.92 };
          }
          // Golden-ratio center pocket: clear of left headline, bottom dock, and right sign-in card
          return { pos: new THREE.Vector3(0.08, 0.86, aspect < 1.45 ? 7.6 : 7.0), target: new THREE.Vector3(0.24, 0.0, 0), shift: 0.18, scale: 0.95 };
        }
        return { pos: new THREE.Vector3(compact ? 4.3 : 4.5, compact ? 0.98 : 1.08, compact ? 4.3 : 4.5), target: new THREE.Vector3(0, 0.0, 0), shift: 0, scale: 0.94 };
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
      controls.minDistance = compact ? 3.2 : 3.8;
      controls.maxDistance = heroLayout ? 11.2 : 8.5;
      controls.minPolarAngle = 0.25;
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

      const stageGroup = new THREE.Group();
      stageGroup.position.set(initFrame.shift, 0.14, 0);
      stageGroup.scale.setScalar(initFrame.scale);
      scene.add(stageGroup);

      const initFinish = targetFinishRef.current;

      // 1. REAL-TIME VERTEX-DISPLACED LIQUID FERROFLUID / MERCURY SPHERE (60fps, instant frame-1!)
      const orbUniforms = {
        uTime: { value: 0 },
        uEnergy: { value: 0 },
        uPointer: { value: new THREE.Vector2(0, 0) },
        uBaseColor: { value: new THREE.Color(initFinish.baseHex) },
        uSmokeColor: { value: new THREE.Color(initFinish.smokeHex) },
        uCherryColor: { value: new THREE.Color(initFinish.cherryHex) },
        uHighlightColor: { value: new THREE.Color(initFinish.highlightHex) },
        uMetalness: { value: initFinish.metalness },
        uCherryGlow: { value: initFinish.cherryGlow },
      };
      const orbGeo = new THREE.SphereGeometry(compact ? 1.28 : 1.38, 128, 128);
      const orbMat = new THREE.ShaderMaterial({
        vertexShader: FLUID_ORB_VERTEX,
        fragmentShader: FLUID_ORB_FRAGMENT,
        uniforms: orbUniforms,
      });
      const orbMesh = new THREE.Mesh(orbGeo, orbMat);
      stageGroup.add(orbMesh);

      // 2. Two whisper-thin liquid orbital ellipses + 1 razor-thin cherry rim halo
      const ringSmokeGeo = new THREE.TorusGeometry(compact ? 1.98 : 2.18, 0.011, 16, 180);
      const ringSmokeMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(initFinish.ringHex),
        transparent: true,
        opacity: 0.58,
      });
      const ringSmoke = new THREE.Mesh(ringSmokeGeo, ringSmokeMat);
      ringSmoke.rotation.set(Math.PI * 0.44, 0.25, 0.15);
      stageGroup.add(ringSmoke);

      const ringOuterGeo = new THREE.TorusGeometry(compact ? 2.24 : 2.46, 0.008, 12, 180);
      const ringOuterMat = new THREE.MeshBasicMaterial({
        color: 0x454a54,
        transparent: true,
        opacity: 0.34,
      });
      const ringOuter = new THREE.Mesh(ringOuterGeo, ringOuterMat);
      ringOuter.rotation.set(-Math.PI * 0.34, -0.45, 0.1);
      stageGroup.add(ringOuter);

      const ringCherryGeo = new THREE.TorusGeometry(compact ? 1.78 : 1.96, 0.009, 16, 180);
      const ringCherryMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(initFinish.cherryHex),
        transparent: true,
        opacity: 0.72,
      });
      const ringCherry = new THREE.Mesh(ringCherryGeo, ringCherryMat);
      ringCherry.rotation.set(Math.PI * 0.28, -0.35, -0.2);
      stageGroup.add(ringCherry);

      // 3. Synchronized liquid ripple obsidian studio floor
      const floorUniforms = {
        uTime: { value: 0 },
        uEnergy: { value: 0 },
        uBounceColor: { value: new THREE.Color(initFinish.cherryHex) },
        uBounceStrength: { value: initFinish.bounceStrength },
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
      floorMesh.position.set(0, -1.9, 0);
      stageGroup.add(floorMesh);

      // 4. Floating micro smoke-grey & cherry liquid droplets
      const pCount = 140;
      const pPositions = new Float32Array(pCount * 3);
      const pColors = new Float32Array(pCount * 3);
      const cSmoke = new THREE.Color(0x9096a3);
      const cCherry = new THREE.Color(0xd92646);
      for (let i = 0; i < pCount; i++) {
        const radius = 2.0 + Math.random() * 4.4;
        const theta = Math.random() * Math.PI * 2;
        const y = (Math.random() - 0.45) * 4.2;
        pPositions[i * 3] = Math.cos(theta) * radius;
        pPositions[i * 3 + 1] = y;
        pPositions[i * 3 + 2] = Math.sin(theta) * radius;
        const col = Math.random() > 0.72 ? cCherry : cSmoke;
        pColors[i * 3] = col.r;
        pColors[i * 3 + 1] = col.g;
        pColors[i * 3 + 2] = col.b;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute("position", new THREE.BufferAttribute(pPositions, 3));
      pGeo.setAttribute("color", new THREE.BufferAttribute(pColors, 3));
      const pTex = createParticleTexture();
      const pMat = new THREE.PointsMaterial({
        size: 0.06,
        map: pTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const particles = new THREE.Points(pGeo, pMat);
      stageGroup.add(particles);

      // Smooth pointer tracking for magnetic fluid pull
      const pointer = { tx: 0, ty: 0, x: 0, y: 0 };
      const onPointerMove = (e: PointerEvent) => {
        pointer.tx = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2.0;
        pointer.ty = -(e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2.0;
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

      const tmpBase = new THREE.Color();
      const tmpSmoke = new THREE.Color();
      const tmpCherry = new THREE.Color();
      const tmpHigh = new THREE.Color();
      const tmpRing = new THREE.Color();

      let rafId = 0;
      let last = performance.now();
      let elapsed = 0;
      let energySmooth = 0;

      const animate = () => {
        rafId = requestAnimationFrame(animate);
        const now = performance.now();
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;

        const targetEnergy = stateRef.current.surge ? 1.0 : 0.0;
        energySmooth = THREE.MathUtils.lerp(energySmooth, targetEnergy, 0.05);

        if (stateRef.current.autoOrbit) {
          elapsed += dt;
        }

        // Smooth liquid color/material transition between finishes!
        const tf = targetFinishRef.current;
        const lerpRate = Math.min(1, dt * 4.8);
        orbUniforms.uBaseColor.value.lerp(tmpBase.set(tf.baseHex), lerpRate);
        orbUniforms.uSmokeColor.value.lerp(tmpSmoke.set(tf.smokeHex), lerpRate);
        orbUniforms.uCherryColor.value.lerp(tmpCherry.set(tf.cherryHex), lerpRate);
        orbUniforms.uHighlightColor.value.lerp(tmpHigh.set(tf.highlightHex), lerpRate);
        orbUniforms.uMetalness.value = THREE.MathUtils.lerp(orbUniforms.uMetalness.value, tf.metalness, lerpRate);
        orbUniforms.uCherryGlow.value = THREE.MathUtils.lerp(orbUniforms.uCherryGlow.value, tf.cherryGlow, lerpRate);
        ringSmokeMat.color.lerp(tmpRing.set(tf.ringHex), lerpRate);
        ringCherryMat.color.lerp(tmpCherry.set(tf.cherryHex), lerpRate);
        floorUniforms.uBounceColor.value.lerp(tmpCherry.set(tf.cherryHex), lerpRate);
        floorUniforms.uBounceStrength.value = THREE.MathUtils.lerp(floorUniforms.uBounceStrength.value, tf.bounceStrength, lerpRate);

        pointer.x = THREE.MathUtils.lerp(pointer.x, pointer.tx, 0.05);
        pointer.y = THREE.MathUtils.lerp(pointer.y, pointer.ty, 0.05);

        orbUniforms.uTime.value = elapsed;
        orbUniforms.uEnergy.value = energySmooth;
        orbUniforms.uPointer.value.set(pointer.x, pointer.y);
        floorUniforms.uTime.value = elapsed;
        floorUniforms.uEnergy.value = energySmooth;

        if (stateRef.current.autoOrbit && !isDragging) {
          orbMesh.rotation.y += dt * (0.14 + energySmooth * 0.16);
          ringSmoke.rotation.z += dt * (0.12 + energySmooth * 0.16);
          ringSmoke.rotation.y += dt * 0.05;
          ringOuter.rotation.z -= dt * (0.09 + energySmooth * 0.12);
          ringCherry.rotation.z -= dt * (0.20 + energySmooth * 0.24);
          ringCherry.rotation.x = Math.PI * 0.28 + Math.sin(elapsed * 0.5) * 0.14;
          particles.rotation.y += dt * (0.03 + energySmooth * 0.05);
        }
        stageGroup.position.y = 0.14 + Math.sin(elapsed * 0.95) * 0.075;

        controls.update();
        renderer.render(scene, camera);
      };
      animate();

      return () => {
        cancelAnimationFrame(rafId);
        resizeObserver.disconnect();
        window.removeEventListener("pointermove", onPointerMove);
        controls.removeEventListener("start", onStart);
        controls.removeEventListener("end", onEnd);
        controls.dispose();
        pTex.dispose();
        orbGeo.dispose(); orbMat.dispose();
        ringSmokeGeo.dispose(); ringSmokeMat.dispose();
        ringOuterGeo.dispose(); ringOuterMat.dispose();
        ringCherryGeo.dispose(); ringCherryMat.dispose();
        floorGeo.dispose(); floorMat.dispose();
        pGeo.dispose(); pMat.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
      };
    }, [compact, heroLayout]);

    if (webglError) {
      return <div className={cn("bg-[#050507] flex items-center justify-center text-xs text-zinc-500", className)}>{webglError}</div>;
    }

    return (
      <div className={cn("overflow-hidden select-none cursor-grab active:cursor-grabbing bg-[#050507]", !className?.includes("absolute") && !className?.includes("fixed") && "relative", className)}>
        <div ref={containerRef} className="absolute inset-0 w-full h-full" />
      </div>
    );
  }
);