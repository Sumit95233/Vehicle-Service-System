import * as THREE from "three";

function createM4BadgeTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 1024, 192);
    const drawStripe = (x: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x + 36, 44);
      ctx.lineTo(x + 84, 44);
      ctx.lineTo(x + 48, 148);
      ctx.lineTo(x, 148);
      ctx.closePath();
      ctx.fill();
    };
    drawStripe(296, "#00a2e8");
    drawStripe(358, "#1d3f8f");
    drawStripe(420, "#e11d48");

    ctx.fillStyle = "#f8fafc";
    ctx.font = "italic 900 108px 'Space Grotesk', Inter, Arial, sans-serif";
    ctx.textBaseline = "alphabetic";
    ctx.fillText("M4", 498, 138);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createFluidBackdropTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    // Smooth deep studio gradient — ZERO blocky pixel buildings!
    const bg = ctx.createLinearGradient(0, 0, 0, 1024);
    bg.addColorStop(0.0, "#02050c");
    bg.addColorStop(0.45, "#061124");
    bg.addColorStop(0.85, "#081c30");
    bg.addColorStop(1.0, "#040812");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 2048, 1024);

    // Sweeping soft fluid aurora glow arcs behind the BMW M4
    const drawOrb = (x: number, y: number, r: number, c0: string, c1: string) => {
      const g = ctx.createRadialGradient(x, y, 10, x, y, r);
      g.addColorStop(0, c0);
      g.addColorStop(0.55, c1);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 2048, 1024);
    };
    drawOrb(680, 620, 680, "rgba(16, 185, 129, 0.22)", "rgba(6, 182, 212, 0.08)");
    drawOrb(1280, 480, 620, "rgba(56, 189, 248, 0.20)", "rgba(37, 99, 235, 0.07)");
    drawOrb(960, 240, 460, "rgba(99, 102, 241, 0.14)", "rgba(0, 0, 0, 0)");

    // Subtle silky studio architectural horizon curves
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.strokeStyle = `rgba(34, 211, 238, ${0.14 - i * 0.025})`;
      ctx.moveTo(0, 690 + i * 34);
      ctx.bezierCurveTo(620, 560 + i * 28, 1420, 740 + i * 24, 2048, 610 + i * 30);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createBmwRoundelTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512);
    ctx.beginPath();
    ctx.arc(256, 256, 236, 0, Math.PI * 2);
    ctx.fillStyle = "#0a0f1a";
    ctx.fill();
    ctx.lineWidth = 18;
    ctx.strokeStyle = "#cbd5e1";
    ctx.stroke();

    const r = 148;
    const drawQuad = (s: number, e: number, c: string) => {
      ctx.beginPath();
      ctx.moveTo(256, 256);
      ctx.arc(256, 256, r, s, e);
      ctx.closePath();
      ctx.fillStyle = c;
      ctx.fill();
    };
    drawQuad(Math.PI, Math.PI * 1.5, "#0ea5e9");
    drawQuad(Math.PI * 1.5, Math.PI * 2, "#f8fafc");
    drawQuad(0, Math.PI * 0.5, "#0ea5e9");
    drawQuad(Math.PI * 0.5, Math.PI, "#f8fafc");

    ctx.beginPath();
    ctx.arc(256, 256, r, 0, Math.PI * 2);
    ctx.lineWidth = 9;
    ctx.strokeStyle = "#e2e8f0";
    ctx.stroke();

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "700 62px 'Space Grotesk', Inter, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("M", 256, 82);
    ctx.fillText("4", 428, 276);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export interface ShowroomEnvironmentRefs {
  group: THREE.Group;
  podiumRingMaterials: THREE.MeshBasicMaterial[];
  pillarLightMaterials: THREE.MeshBasicMaterial[];
  haloMaterial: THREE.MeshBasicMaterial;
  podiumTopY: number;
  dispose: () => void;
}

export function buildFuturisticShowroom(
  accentHex: string,
  includeArchitecture: boolean,
  anisotropy = 8
): ShowroomEnvironmentRefs {
  const group = new THREE.Group();
  const textures: THREE.Texture[] = [];
  const podiumRingMaterials: THREE.MeshBasicMaterial[] = [];
  const pillarLightMaterials: THREE.MeshBasicMaterial[] = [];
  const accentColor = new THREE.Color(accentHex);

  // Dark Obsidian Brushed-Metal Stepped Turntable Podium (high contrast behind green/blue/red paint!)
  const podiumBaseMat = new THREE.MeshStandardMaterial({
    color: 0x060a12,
    metalness: 0.78,
    roughness: 0.32,
  });
  const podiumDeckMat = new THREE.MeshStandardMaterial({
    color: 0x090f19,
    metalness: 0.55,
    roughness: 0.42,
  });

  const baseStep = new THREE.Mesh(new THREE.CylinderGeometry(3.25, 3.48, 0.14, 96), podiumBaseMat);
  baseStep.position.y = 0.07;
  group.add(baseStep);

  const upperDeck = new THREE.Mesh(new THREE.CylinderGeometry(2.88, 3.04, 0.1, 96), podiumDeckMat);
  upperDeck.position.y = 0.19;
  group.add(upperDeck);

  // Razor-sharp high-segment neon cyan LED rings
  for (const [radius, tube, y, op] of [
    [3.34, 0.022, 0.125, 0.95],
    [2.98, 0.018, 0.244, 0.85],
    [2.68, 0.01, 0.243, 0.4],
  ] as [number, number, number, number][]) {
    const rMat = new THREE.MeshBasicMaterial({
      color: accentColor.clone(),
      transparent: true,
      opacity: op,
    });
    podiumRingMaterials.push(rMat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 20, 128), rMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    group.add(ring);
  }

  // Ultra-sharp 1024px ///M4 front curved badge
  const badgeTex = createM4BadgeTexture(anisotropy);
  textures.push(badgeTex);
  const badgePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 0.22),
    new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true })
  );
  badgePlane.position.set(0.32, 0.115, 3.38);
  badgePlane.rotation.set(-0.18, 0.1, 0);
  group.add(badgePlane);

  // Overhead Glowing Circular Cyan Halo Ring
  const haloMaterial = new THREE.MeshBasicMaterial({
    color: accentColor.clone(),
    transparent: true,
    opacity: 0.72,
  });
  const ceilingHalo = new THREE.Mesh(new THREE.TorusGeometry(3.85, 0.036, 20, 128), haloMaterial);
  ceilingHalo.rotation.x = Math.PI / 2;
  ceilingHalo.position.y = 4.1;
  group.add(ceilingHalo);

  if (includeArchitecture) {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x080e1a, metalness: 0.65, roughness: 0.4 });
    const backdropTex = createFluidBackdropTexture(anisotropy);
    textures.push(backdropTex);

    // Seamless ultra-high-res fluid aurora studio backdrop wall
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 9.5),
      new THREE.MeshBasicMaterial({ map: backdropTex, transparent: true, opacity: 0.92 })
    );
    wall.position.set(0.2, 3.6, -8.8);
    group.add(wall);

    // Two sleek angled rear structural showroom columns (zero front obstruction!)
    for (const [x, z, rotY] of [
      [-6.5, -5.6, 0.35],
      [6.1, -5.6, -0.35],
    ] as [number, number, number][]) {
      const col = new THREE.Group();
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 5.8, 0.48), steelMat);
      pillar.position.y = 2.9;
      col.add(pillar);

      const ledMat = new THREE.MeshBasicMaterial({ color: accentColor.clone(), transparent: true, opacity: 0.75 });
      pillarLightMaterials.push(ledMat);
      const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 4.8, 0.045), ledMat);
      ledStrip.position.set(0.28, 2.6, 0.25);
      col.add(ledStrip);

      col.position.set(x, 0, z);
      col.rotation.y = rotY;
      group.add(col);
    }

    // Crisp 512px wall M4 roundel emblem
    const wallPanel = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.1, 64), steelMat);
    wallPanel.rotation.x = Math.PI / 2;
    wallPanel.position.set(1.65, 2.6, -8.25);
    group.add(wallPanel);

    const roundelTex = createBmwRoundelTexture(anisotropy);
    textures.push(roundelTex);
    const roundel = new THREE.Mesh(
      new THREE.CircleGeometry(0.66, 64),
      new THREE.MeshBasicMaterial({ map: roundelTex, transparent: true })
    );
    roundel.position.set(1.65, 2.6, -8.18);
    group.add(roundel);
  }

  return {
    group,
    podiumRingMaterials,
    pillarLightMaterials,
    haloMaterial,
    podiumTopY: 0.24,
    dispose: () => {
      textures.forEach((t) => t.dispose());
    },
  };
}
