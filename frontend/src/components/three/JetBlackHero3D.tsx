import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { createStudioEnvironment } from "./createStudioEnvironment";
import { createMetallicFlakeMaps } from "./proceduralTextures";
import {
  CHERRY_CORE_FRAGMENT,
  CHERRY_CORE_VERTEX,
  STUDIO_FLOOR_FRAGMENT,
  STUDIO_FLOOR_VERTEX,
} from "./jetBlackShaders";
import { cn } from "../../lib/format";

export type SculptureFinishId = "obsidian" | "titanium" | "velvet";

export interface SculptureFinish {
  id: SculptureFinishId;
  label: string;
  bodyHex: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  ringHex: string;
  cherryHex: string;
  coreIntensity: number;
  bounceStrength: number;
  swatch: string;
}

export const SCULPTURE_FINISHES: SculptureFinish[] = [
  {
    id: "obsidian",
    label: "Jet Obsidian",
    bodyHex: "#0f1014",
    metalness: 0.86,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    ringHex: "#555a66",
    cherryHex: "#c81e3a",
    coreIntensity: 0.92,
    bounceStrength: 0.22,
    swatch: "linear-gradient(135deg,#2a2c33 0%,#08080a 55%,#b91c38 100%)",
  },
  {
    id: "titanium",
    label: "Smoke Titanium",
    bodyHex: "#4d525c",
    metalness: 0.92,
    roughness: 0.24,
    clearcoat: 0.72,
    clearcoatRoughness: 0.11,
    ringHex: "#202228",
    cherryHex: "#d92646",
    coreIntensity: 0.82,
    bounceStrength: 0.16,
    swatch: "linear-gradient(135deg,#9ca3af 0%,#3f444d 58%,#b91c38 100%)",
  },
  {
    id: "velvet",
    label: "Cherry Velvet",
    bodyHex: "#151215",
    metalness: 0.62,
    roughness: 0.34,
    clearcoat: 0.45,
    clearcoatRoughness: 0.22,
    ringHex: "#3a3d46",
    cherryHex: "#e11d48",
    coreIntensity: 1.18,
    bounceStrength: 0.30,
    swatch: "linear-gradient(135deg,#231d21 0%,#9f122a 60%,#ff4d6d 100%)",
  },
];

export interface JetBlackHeroHandle {
  resetView: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  toggleOrbit: () => boolean;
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
  grad.addColorStop(0.35, "rgba(255,255,255,0.45)");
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
    const [webglError, setWebglError] = useState<string | null>(null);

    const stateRef = useRef({ finishId, autoOrbit });
    stateRef.current = { finishId, autoOrbit };
    const applyFinishRef = useRef<((f: SculptureFinish) => void) | null>(null);
    const cameraActionsRef = useRef<{ resetView: () => void; zoomIn: () => void; zoomOut: () => void } | null>(null);

    useEffect(() => {
      const f = SCULPTURE_FINISHES.find((item) => item.id === finishId) || SCULPTURE_FINISHES[0];
      applyFinishRef.current?.(f);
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
      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5));
      renderer.setSize(width, height);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.02;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x050507);
      scene.fog = new THREE.Fog(0x050507, 10, 26);

      const studioEnv = createStudioEnvironment(renderer, (hdrTex) => {
        scene.environment = hdrTex;
      });
      scene.environment = studioEnv.texture;
      scene.environmentIntensity = 0.85;

      // Shift centerpiece left on desktop /login so sign-in card sits in clean negative space
      const stageX = heroLayout && width >= 1024 ? 0.22 : 0;
      const computeFraming = (w: number, h: number) => {
        const aspect = w / Math.max(h, 1);
        if (heroLayout) {
          if (w < 1024) {
            return { pos: new THREE.Vector3(0, 0.85, aspect < 0.8 ? 9.8 : 8.4), target: new THREE.Vector3(0, 0.08, 0), shift: 0 };
          }
          // Golden-ratio center pocket: clear of left headline, bottom dock, and right sign-in card
          return { pos: new THREE.Vector3(0.15, 1.05, aspect < 1.45 ? 8.9 : 8.2), target: new THREE.Vector3(0.32, 0.0, 0), shift: 0.22 };
        }
        return { pos: new THREE.Vector3(compact ? 4.8 : 5.0, compact ? 1.15 : 1.25, compact ? 4.8 : 5.0), target: new THREE.Vector3(0, 0.0, 0), shift: 0 };
      };
      const initFrame = computeFraming(width, height);
      const defaultPos = initFrame.pos.clone();
      const defaultTarget = initFrame.target.clone();

      const camera = new THREE.PerspectiveCamera(heroLayout ? 36 : 34, width / height, 0.1, 60);
      camera.position.copy(defaultPos);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.055;
      controls.enablePan = false;
      controls.minDistance = compact ? 3.6 : 4.2;
      controls.maxDistance = heroLayout ? 12.0 : 9.2;
      controls.minPolarAngle = 0.25;
      controls.maxPolarAngle = Math.PI / 2 + 0.25;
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

      // Architectural studio light rig: cool smoke key + silver rim + restrained cherry back-kick
      scene.add(new THREE.HemisphereLight(0xc2c7d1, 0x070709, 0.34));
      const keyLight = new THREE.DirectionalLight(0xf3f4f6, 2.35);
      keyLight.position.set(stageX + 4.8, 6.5, 5.2);
      scene.add(keyLight);

      const smokeRim = new THREE.DirectionalLight(0xa1a8b5, 1.35);
      smokeRim.position.set(stageX - 5.5, 3.2, -3.5);
      scene.add(smokeRim);

      const cherryKick = new THREE.PointLight(0xd92646, 12.0, 14, 1.8);
      cherryKick.position.set(stageX + 0.2, -0.25, 0.3);
      scene.add(cherryKick);

      const cherryRim = new THREE.DirectionalLight(0xd92646, 1.05);
      cherryRim.position.set(stageX - 3.6, -2.2, 4.4);
      scene.add(cherryRim);

      const stageGroup = new THREE.Group();
      stageGroup.position.set(initFrame.shift, 0.12, 0);
      if (heroLayout && width >= 1024) stageGroup.scale.setScalar(0.84);
      scene.add(stageGroup);

      const flakeMaps = createMetallicFlakeMaps(maxAniso);
      const initFinish = SCULPTURE_FINISHES.find((f) => f.id === stateRef.current.finishId) || SCULPTURE_FINISHES[0];

      // 1. Primary sculptural centerpiece: twisted anodized Jet-Black / Titanium torus knot
      const knotGeo = new THREE.TorusKnotGeometry(compact ? 0.96 : 1.06, compact ? 0.24 : 0.27, 300, 56, 2, 3);
      const knotMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(initFinish.bodyHex),
        normalMap: flakeMaps.normalMap,
        normalScale: new THREE.Vector2(0.025, 0.025),
        roughnessMap: flakeMaps.roughnessMap,
        metalness: initFinish.metalness,
        roughness: initFinish.roughness,
        clearcoat: initFinish.clearcoat,
        clearcoatRoughness: initFinish.clearcoatRoughness,
        reflectivity: 1.0,
        envMapIntensity: 1.25,
      });
      const knotMesh = new THREE.Mesh(knotGeo, knotMat);
      stageGroup.add(knotMesh);

      // 2. Machined orbital tourbillon gyro rings (smoke grey titanium + razor-thin cherry anodized ring)
      const outerRingGeo = new THREE.TorusGeometry(compact ? 1.82 : 1.94, 0.016, 24, 160);
      const outerRingMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(initFinish.ringHex),
        metalness: 0.92,
        roughness: 0.24,
        clearcoat: 0.65,
        envMapIntensity: 1.1,
      });
      const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
      outerRing.rotation.set(Math.PI * 0.42, 0.28, 0);
      stageGroup.add(outerRing);

      const midRingGeo = new THREE.TorusGeometry(compact ? 1.50 : 1.62, 0.014, 20, 144);
      const midRingMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(initFinish.cherryHex),
        emissive: new THREE.Color(initFinish.cherryHex),
        emissiveIntensity: 0.85,
        metalness: 0.72,
        roughness: 0.22,
        clearcoat: 1.0,
      });
      const midRing = new THREE.Mesh(midRingGeo, midRingMat);
      midRing.rotation.set(Math.PI * 0.18, -0.45, 0.22);
      stageGroup.add(midRing);

      const innerRingGeo = new THREE.TorusGeometry(compact ? 0.68 : 0.76, 0.022, 20, 96);
      const innerRingMat = new THREE.MeshStandardMaterial({
        color: 0x2b2f38,
        metalness: 0.9,
        roughness: 0.26,
      });
      const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
      innerRing.rotation.set(-0.55, 0.4, 0.2);
      stageGroup.add(innerRing);

      // 3. Suspended inner Fresnel Cherry Core shader sphere
      const coreUniforms = {
        uTime: { value: 0 },
        uCoreColor: { value: new THREE.Color("#6b0f22") },
        uRimColor: { value: new THREE.Color(initFinish.cherryHex) },
        uIntensity: { value: initFinish.coreIntensity },
      };
      const coreGeo = new THREE.SphereGeometry(compact ? 0.46 : 0.52, 48, 48);
      const coreMat = new THREE.ShaderMaterial({
        vertexShader: CHERRY_CORE_VERTEX,
        fragmentShader: CHERRY_CORE_FRAGMENT,
        uniforms: coreUniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const coreSphere = new THREE.Mesh(coreGeo, coreMat);
      stageGroup.add(coreSphere);

      // Subtle dark solid inner nucleus so cherry fresnel hugs a physical silhouette
      const nucGeo = new THREE.IcosahedronGeometry(compact ? 0.34 : 0.38, 4);
      const nucMat = new THREE.MeshPhysicalMaterial({
        color: 0x09090c,
        metalness: 0.9,
        roughness: 0.16,
        clearcoat: 1.0,
      });
      stageGroup.add(new THREE.Mesh(nucGeo, nucMat));

      // 4. Precision matte obsidian architectural floor with hairline drafting rings + cherry bounce
      const floorUniforms = {
        uTime: { value: 0 },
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
      floorMesh.position.set(0, -1.78, 0);
      stageGroup.add(floorMesh);

      // 5. Ultra-subtle floating smoke grey & rare cherry dust motes
      const pCount = 130;
      const pPositions = new Float32Array(pCount * 3);
      const pColors = new Float32Array(pCount * 3);
      const cSmoke = new THREE.Color(0x8a919e);
      const cCherry = new THREE.Color(0xd92646);
      for (let i = 0; i < pCount; i++) {
        const radius = 2.2 + Math.random() * 4.8;
        const theta = Math.random() * Math.PI * 2;
        const y = (Math.random() - 0.45) * 4.4;
        pPositions[i * 3] = Math.cos(theta) * radius;
        pPositions[i * 3 + 1] = y;
        pPositions[i * 3 + 2] = Math.sin(theta) * radius;
        const col = Math.random() > 0.78 ? cCherry : cSmoke;
        pColors[i * 3] = col.r;
        pColors[i * 3 + 1] = col.g;
        pColors[i * 3 + 2] = col.b;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute("position", new THREE.BufferAttribute(pPositions, 3));
      pGeo.setAttribute("color", new THREE.BufferAttribute(pColors, 3));
      const pTex = createParticleTexture();
      const pMat = new THREE.PointsMaterial({
        size: 0.055,
        map: pTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const particles = new THREE.Points(pGeo, pMat);
      stageGroup.add(particles);

      const applyFinish = (f: SculptureFinish) => {
        knotMat.color.set(f.bodyHex);
        knotMat.metalness = f.metalness;
        knotMat.roughness = f.roughness;
        knotMat.clearcoat = f.clearcoat;
        knotMat.clearcoatRoughness = f.clearcoatRoughness;
        knotMat.needsUpdate = true;

        outerRingMat.color.set(f.ringHex);
        midRingMat.color.set(f.cherryHex);
        midRingMat.emissive.set(f.cherryHex);
        coreUniforms.uRimColor.value.set(f.cherryHex);
        coreUniforms.uIntensity.value = f.coreIntensity;
        floorUniforms.uBounceColor.value.set(f.cherryHex);
        floorUniforms.uBounceStrength.value = f.bounceStrength;
        cherryKick.color.set(f.cherryHex);
        cherryRim.color.set(f.cherryHex);
      };
      applyFinishRef.current = applyFinish;

      // Gentle pointer tilt tracking
      const pointer = { tx: 0, ty: 0, x: 0, y: 0 };
      const onPointerMove = (e: PointerEvent) => {
        pointer.tx = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 0.24;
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
        stageGroup.scale.setScalar(heroLayout && w >= 1024 ? 0.84 : 1.0);
        if (!isDragging) {
          defaultPos.copy(f.pos);
          defaultTarget.copy(f.target);
        }
      });
      resizeObserver.observe(container);

      let rafId = 0;
      let last = performance.now();
      let elapsed = 0;
      const animate = () => {
        rafId = requestAnimationFrame(animate);
        const now = performance.now();
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        elapsed += dt;

        pointer.x = THREE.MathUtils.lerp(pointer.x, pointer.tx, 0.045);
        pointer.y = THREE.MathUtils.lerp(pointer.y, pointer.ty, 0.045);

        coreUniforms.uTime.value = elapsed;
        floorUniforms.uTime.value = elapsed;

        if (stateRef.current.autoOrbit && !isDragging) {
          knotMesh.rotation.y += dt * 0.22;
          knotMesh.rotation.x = Math.sin(elapsed * 0.28) * 0.14 + pointer.y;
          knotMesh.rotation.z = pointer.x * -0.45;
          outerRing.rotation.z += dt * 0.11;
          outerRing.rotation.y += dt * 0.06;
          midRing.rotation.z -= dt * 0.24;
          midRing.rotation.x = Math.PI * 0.18 + Math.sin(elapsed * 0.4) * 0.18;
          innerRing.rotation.y -= dt * 0.42;
          innerRing.rotation.x += dt * 0.18;
          particles.rotation.y += dt * 0.032;
        }
        stageGroup.position.y = 0.12 + Math.sin(elapsed * 0.85) * 0.06;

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
        studioEnv.dispose();
        flakeMaps.dispose();
        pTex.dispose();
        knotGeo.dispose(); knotMat.dispose();
        outerRingGeo.dispose(); outerRingMat.dispose();
        midRingGeo.dispose(); midRingMat.dispose();
        innerRingGeo.dispose(); innerRingMat.dispose();
        coreGeo.dispose(); coreMat.dispose();
        nucGeo.dispose(); nucMat.dispose();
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