import * as THREE from "three";

function createM4BadgeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 512, 96);
    // BMW M Motorsport diagonal tri-color bars
    const drawStripe = (x: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x + 18, 22);
      ctx.lineTo(x + 42, 22);
      ctx.lineTo(x + 24, 74);
      ctx.lineTo(x, 74);
      ctx.closePath();
      ctx.fill();
    };
    drawStripe(150, "#00a2e8");
    drawStripe(180, "#1d3f8f");
    drawStripe(210, "#e11d48");

    ctx.fillStyle = "#ffffff";
    ctx.font = "italic 900 54px 'Space Grotesk', Inter, Arial, sans-serif";
    ctx.fillText("M4", 248, 68);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSkylineTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, 512);
    sky.addColorStop(0, "#050b18");
    sky.addColorStop(0.55, "#0c1e3a");
    sky.addColorStop(1, "#0b2a44");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1024, 512);

    // Subtle glowing horizon mist
    const glow = ctx.createRadialGradient(512, 420, 40, 512, 420, 460);
    glow.addColorStop(0, "rgba(34,211,238,0.28)");
    glow.addColorStop(0.6, "rgba(59,130,246,0.12)");
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 1024, 512);

    // Silhouette city towers with soft lit windows
    let x = 20;
    const seed = [140, 210, 120, 260, 180, 310, 150, 220, 280, 170, 240, 130, 290, 195, 215, 160];
    for (let i = 0; i < seed.length; i++) {
      const w = 44 + (i % 3) * 14;
      const h = seed[i];
      const y = 512 - h;
      ctx.fillStyle = "rgba(8, 16, 30, 0.9)";
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "rgba(125, 211, 252, 0.25)";
      for (let wy = y + 14; wy < 490; wy += 16) {
        for (let wx = x + 7; wx < x + w - 9; wx += 11) {
          if ((wx * 7 + wy * 13 + i * 31) % 5 === 0) {
            ctx.fillRect(wx, wy, 5, 6);
          }
        }
      }
      x += w + 8;
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createBmwRoundelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    // Outer metallic ring
    ctx.beginPath();
    ctx.arc(128, 128, 118, 0, Math.PI * 2);
    ctx.fillStyle = "#11161f";
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = "#cbd5e1";
    ctx.stroke();

    // Inner BMW blue & white quadrants
    const r = 74;
    const drawQuad = (start: number, end: number, color: string) => {
      ctx.beginPath();
      ctx.moveTo(128, 128);
      ctx.arc(128, 128, r, start, end);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };
    drawQuad(Math.PI, Math.PI * 1.5, "#0ea5e9");
    drawQuad(Math.PI * 1.5, Math.PI * 2, "#f8fafc");
    drawQuad(0, Math.PI * 0.5, "#0ea5e9");
    drawQuad(Math.PI * 0.5, Math.PI, "#f8fafc");

    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#cbd5e1";
    ctx.stroke();

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "700 32px Inter, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("M", 128, 42);
    ctx.fillText("4", 214, 138);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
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

export function buildFuturisticShowroom(accentHex: string, includeArchitecture: boolean): ShowroomEnvironmentRefs {
  const group = new THREE.Group();
  const textures: THREE.Texture[] = [];
  const podiumRingMaterials: THREE.MeshBasicMaterial[] = [];
  const pillarLightMaterials: THREE.MeshBasicMaterial[] = [];

  const accentColor = new THREE.Color(accentHex);

  // --- 1. Stepped Circular Glowing BMW M4 Turntable Podium ---
  const podiumBaseMat = new THREE.MeshStandardMaterial({
    color: 0x0b1019,
    metalness: 0.85,
    roughness: 0.28,
  });
  const podiumDeckMat = new THREE.MeshStandardMaterial({
    color: 0x0b111c,
    metalness: 0.65,
    roughness: 0.34,
  });

  // Lower stepped lip
  const baseStep = new THREE.Mesh(new THREE.CylinderGeometry(3.15, 3.38, 0.14, 72), podiumBaseMat);
  baseStep.position.y = 0.07;
  group.add(baseStep);

  // Main upper deck
  const upperDeck = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.96, 0.1, 72), podiumDeckMat);
  upperDeck.position.y = 0.19;
  group.add(upperDeck);

  // Concentric neon cyan LED rings around the podium
  const ringConfigs: [number, number, number][] = [
    [3.24, 0.026, 0.125],
    [2.9, 0.022, 0.245],
    [2.62, 0.014, 0.244],
  ];
  for (const [radius, tube, y] of ringConfigs) {
    const rMat = new THREE.MeshBasicMaterial({
      color: accentColor.clone(),
      transparent: true,
      opacity: radius > 3.0 ? 0.92 : 0.48,
    });
    podiumRingMaterials.push(rMat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 14, 96), rMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    group.add(ring);
  }

  // Glowing ///M4 curved badge on the front edge of the podium
  const badgeTex = createM4BadgeTexture();
  textures.push(badgeTex);
  const badgeMat = new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true });
  const badgePlane = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.22), badgeMat);
  badgePlane.position.set(0.65, 0.115, 3.25);
  badgePlane.rotation.y = 0.22;
  badgePlane.rotation.x = -0.18;
  group.add(badgePlane);

  // Overhead Glowing Circular Cyan Halo Ring
  const haloMaterial = new THREE.MeshBasicMaterial({
    color: accentColor.clone(),
    transparent: true,
    opacity: 0.78,
  });
  const ceilingHalo = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.045, 16, 96), haloMaterial);
  ceilingHalo.rotation.x = Math.PI / 2;
  ceilingHalo.position.y = 4.15;
  group.add(ceilingHalo);

  const outerHalo = new THREE.Mesh(
    new THREE.TorusGeometry(5.2, 0.06, 12, 96),
    new THREE.MeshBasicMaterial({ color: 0x1e293b })
  );
  outerHalo.rotation.x = Math.PI / 2;
  outerHalo.position.y = 4.25;
  group.add(outerHalo);

  // --- 2. Full Dealership Architecture (skyline window, curved steel ribs, cyan light strips, emblem wall) ---
  if (includeArchitecture) {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x0d1320, metalness: 0.72, roughness: 0.38 });
    const skylineTex = createSkylineTexture();
    textures.push(skylineTex);

    // Panoramic moody night city skyline backdrop wall
    const windowWall = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 6.2),
      new THREE.MeshBasicMaterial({ map: skylineTex, transparent: true, opacity: 0.85 })
    );
    windowWall.position.set(-2.5, 2.75, -8.4);
    group.add(windowWall);

    // Sleek window mullions
    for (const xm of [-7.2, -4.0, -0.8, 2.4, 5.6]) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.18, 6.4, 0.25), steelMat);
      mullion.position.set(xm, 2.8, -8.25);
      group.add(mullion);
    }

    // Curved structural side columns with glowing cyan vertical light strips
    for (const [x, z, rotY] of [
      [-6.8, -4.2, 0.45],
      [6.4, -4.4, -0.5],
      [-8.5, 0.5, 1.2],
      [8.2, 0.2, -1.2],
    ] as [number, number, number][]) {
      const col = new THREE.Group();
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.75, 5.6, 0.55), steelMat);
      pillar.position.y = 2.8;
      col.add(pillar);

      const ledMat = new THREE.MeshBasicMaterial({ color: accentColor.clone(), transparent: true, opacity: 0.82 });
      pillarLightMaterials.push(ledMat);
      const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 4.6, 0.05), ledMat);
      ledStrip.position.set(0.32, 2.6, 0.28);
      col.add(ledStrip);

      col.position.set(x, 0, z);
      col.rotation.y = rotY;
      group.add(col);
    }

    // Glowing wall roundel emblem panel right behind the podium
    const wallPanel = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.12, 48), steelMat);
    wallPanel.rotation.x = Math.PI / 2;
    wallPanel.position.set(1.4, 2.55, -7.85);
    group.add(wallPanel);

    const roundelTex = createBmwRoundelTexture();
    textures.push(roundelTex);
    const roundel = new THREE.Mesh(
      new THREE.CircleGeometry(0.65, 48),
      new THREE.MeshBasicMaterial({ map: roundelTex, transparent: true })
    );
    roundel.position.set(1.4, 2.55, -7.77);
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
