import * as THREE from "three";

export interface CarPalette {
  id: string;
  label: string;
  hex: string;
  accentHex: string;
  swatch: string;
}

export const CAR_PALETTES: CarPalette[] = [
  { id: "copper", label: "Copper GT", hex: "#d95a26", accentHex: "#ff8c42", swatch: "linear-gradient(135deg,#ff8c42,#a83c14)" },
  { id: "obsidian", label: "Obsidian Stealth", hex: "#1b2230", accentHex: "#ec7d47", swatch: "linear-gradient(135deg,#334155,#0b0f17)" },
  { id: "sapphire", label: "Sapphire EV", hex: "#0e4d92", accentHex: "#38bdf8", swatch: "linear-gradient(135deg,#38bdf8,#0b2e5e)" },
  { id: "titanium", label: "Titanium Silver", hex: "#9aa5b5", accentHex: "#f08a56", swatch: "linear-gradient(135deg,#e2e8f0,#64748b)" },
];

export interface BuiltSportsCar {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Group[];
  bodyMaterials: THREE.MeshPhysicalMaterial[];
  accentMaterials: THREE.MeshStandardMaterial[];
  tailMaterials: THREE.MeshStandardMaterial[];
  underglowMaterial: THREE.MeshBasicMaterial;
  headlightBeamMaterials: THREE.MeshBasicMaterial[];
  applyPalette: (palette: CarPalette) => void;
}

function createWheel(
  tireMat: THREE.MeshStandardMaterial,
  rimMat: THREE.MeshStandardMaterial,
  discMat: THREE.MeshStandardMaterial,
  caliperMat: THREE.MeshStandardMaterial,
  isLeft: boolean
): { assembly: THREE.Group; spinner: THREE.Group } {
  const assembly = new THREE.Group();
  const spinner = new THREE.Group();
  const radius = 0.39;
  const width = 0.28;

  // Sculpted tire tread cylinder + rounded sidewalls
  const tread = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 36), tireMat);
  tread.rotation.x = Math.PI / 2;
  tread.castShadow = true;
  spinner.add(tread);

  const sidewallGeo = new THREE.TorusGeometry(radius - 0.055, 0.055, 14, 36);
  for (const zSide of [-width / 2 + 0.025, width / 2 - 0.025]) {
    const sw = new THREE.Mesh(sidewallGeo, tireMat);
    sw.position.z = zSide;
    spinner.add(sw);
  }

  // Deep-dish machined rim barrel
  const rimBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.275, width + 0.015, 32, 1, true), rimMat);
  rimBarrel.rotation.x = Math.PI / 2;
  spinner.add(rimBarrel);

  const outerFaceZ = isLeft ? width / 2 + 0.022 : -width / 2 - 0.022;
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.272, 0.022, 12, 36), rimMat);
  lip.position.z = outerFaceZ;
  spinner.add(lip);

  // 5 twin-spoke alloy star
  for (let i = 0; i < 5; i++) {
    const baseAngle = (i / 5) * Math.PI * 2;
    for (const offset of [-0.14, 0.14]) {
      const a = baseAngle + offset;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.25, 0.028), rimMat);
      spoke.position.set(Math.cos(a) * 0.145, Math.sin(a) * 0.145, outerFaceZ);
      spoke.rotation.z = a - Math.PI / 2;
      spinner.add(spoke);
    }
  }

  // Center lock hub cap with copper accent ring
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.05, 20), rimMat);
  hub.rotation.x = Math.PI / 2;
  hub.position.z = outerFaceZ + (isLeft ? 0.008 : -0.008);
  spinner.add(hub);

  const capRing = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 8, 20), caliperMat);
  capRing.position.z = outerFaceZ + (isLeft ? 0.032 : -0.032);
  spinner.add(capRing);

  // Inner brake disc
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.035, 28), discMat);
  disc.rotation.x = Math.PI / 2;
  disc.position.z = isLeft ? width / 2 - 0.03 : -width / 2 + 0.03;
  spinner.add(disc);

  // Stationary glowing brake caliper
  const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.18, 0.095), caliperMat);
  caliper.position.set(-0.13, 0.05, isLeft ? width / 2 - 0.015 : -width / 2 + 0.015);
  assembly.add(caliper);

  assembly.add(spinner);
  return { assembly, spinner };
}

export function buildSportsCar(initialPalette: CarPalette = CAR_PALETTES[0]): BuiltSportsCar {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialPalette.hex),
    metalness: 0.82,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    reflectivity: 1.0,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x0f141c,
    metalness: 0.45,
    roughness: 0.35,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x08101c,
    metalness: 0.25,
    roughness: 0.06,
    transmission: 0.15,
    transparent: true,
    opacity: 0.92,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialPalette.accentHex),
    emissive: new THREE.Color(initialPalette.accentHex),
    emissiveIntensity: 1.15,
    metalness: 0.5,
    roughness: 0.16,
    toneMapped: false,
  });

  const headLedMat = new THREE.MeshStandardMaterial({
    color: 0xe6f4ff,
    emissive: 0xd9f2ff,
    emissiveIntensity: 1.65,
    toneMapped: false,
  });

  const tailLedMat = new THREE.MeshStandardMaterial({
    color: 0xff3b1f,
    emissive: 0xff2b10,
    emissiveIntensity: 1.85,
  });

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x101318, metalness: 0.08, roughness: 0.82 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd1d8e3, metalness: 0.92, roughness: 0.18 });
  const discMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, metalness: 0.85, roughness: 0.32 });

  // Lower sculpted chassis profile (extruded along Z width)
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-2.18, 0.36);
  hullShape.lineTo(2.15, 0.34);
  hullShape.quadraticCurveTo(2.38, 0.42, 2.34, 0.62);
  hullShape.quadraticCurveTo(2.24, 0.78, 1.85, 0.84);
  hullShape.quadraticCurveTo(1.28, 0.9, 0.88, 0.93);
  hullShape.lineTo(-1.02, 0.97);
  hullShape.quadraticCurveTo(-1.72, 1.0, -2.14, 0.9);
  hullShape.quadraticCurveTo(-2.32, 0.8, -2.28, 0.54);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 1.56,
    curveSegments: 32,
    bevelEnabled: true,
    bevelSegments: 8,
    steps: 1,
    bevelSize: 0.14,
    bevelThickness: 0.14,
  });
  hullGeo.center();
  const hull = new THREE.Mesh(hullGeo, bodyMat);
  hull.position.set(0.02, 0.65, 0);
  hull.castShadow = true;
  hull.receiveShadow = true;
  bodyGroup.add(hull);

  // Sculpted fastback glass greenhouse
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-1.72, 0.92);
  cabinShape.lineTo(1.0, 0.91);
  cabinShape.quadraticCurveTo(0.45, 1.32, 0.02, 1.39);
  cabinShape.lineTo(-0.78, 1.37);
  cabinShape.quadraticCurveTo(-1.38, 1.24, -1.78, 0.96);
  cabinShape.closePath();

  const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, {
    depth: 1.24,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.09,
    bevelThickness: 0.09,
  });
  cabinGeo.center();
  const cabin = new THREE.Mesh(cabinGeo, glassMat);
  cabin.position.set(-0.34, 1.15, 0);
  bodyGroup.add(cabin);

  // Metallic roof canopy cap
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.075, 1.22), bodyMat);
  roofCap.position.set(-0.38, 1.4, 0);
  bodyGroup.add(roofCap);

  // Shark-fin antenna
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 4), carbonMat);
  fin.position.set(-0.88, 1.48, 0);
  fin.rotation.y = Math.PI / 4;
  fin.scale.set(1.8, 1, 0.45);
  bodyGroup.add(fin);

  // Muscular flared wheel arch eyebrows
  const archGeo = new THREE.TorusGeometry(0.46, 0.075, 10, 24, Math.PI);
  for (const xPos of [-1.42, 1.42]) {
    for (const zPos of [-0.94, 0.94]) {
      const arch = new THREE.Mesh(archGeo, carbonMat);
      arch.position.set(xPos, 0.4, zPos);
      bodyGroup.add(arch);
    }
  }

  // Front aero splitter & intake grille
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 1.88), carbonMat);
  splitter.position.set(2.26, 0.28, 0);
  bodyGroup.add(splitter);

  const splitterEdge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.025, 1.84), accentMat);
  splitterEdge.position.set(2.46, 0.28, 0);
  bodyGroup.add(splitterEdge);

  const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 1.38), carbonMat);
  frontGrille.position.set(2.33, 0.48, 0);
  bodyGroup.add(frontGrille);

  // Side skirts + glowing accent strips
  for (const side of [-1, 1]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.09, 0.14), carbonMat);
    skirt.position.set(0, 0.3, side * 0.95);
    bodyGroup.add(skirt);

    const sideStrip = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.022, 0.025), accentMat);
    sideStrip.position.set(0, 0.3, side * 1.025);
    bodyGroup.add(sideStrip);

    // Sculpted side mirror
    const mirrorStem = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.16), carbonMat);
    mirrorStem.position.set(0.55, 1.0, side * 0.84);
    bodyGroup.add(mirrorStem);
    const mirrorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.085, 0.15), bodyMat);
    mirrorHousing.position.set(0.53, 1.02, side * 0.94);
    bodyGroup.add(mirrorHousing);
  }

  // Rear diffuser + vertical fins + twin titanium exhaust tips
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 1.72), carbonMat);
  diffuser.position.set(-2.22, 0.38, 0);
  bodyGroup.add(diffuser);
  for (const zFin of [-0.5, -0.18, 0.18, 0.5]) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.03), carbonMat);
    f.position.set(-2.34, 0.36, zFin);
    bodyGroup.add(f);
  }
  for (const zEx of [-0.66, 0.66]) {
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.2, 18), rimMat);
    exhaust.rotation.z = Math.PI / 2;
    exhaust.position.set(-2.35, 0.37, zEx);
    bodyGroup.add(exhaust);
    const exhaustGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.06, 16), accentMat);
    exhaustGlow.rotation.z = Math.PI / 2;
    exhaustGlow.position.set(-2.42, 0.37, zEx);
    bodyGroup.add(exhaustGlow);
  }

  // Rear GT Aero Wing Spoiler
  const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.045, 1.72), carbonMat);
  wingBlade.position.set(-2.14, 1.24, 0);
  wingBlade.rotation.z = 0.09;
  bodyGroup.add(wingBlade);
  const wingEdge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, 1.74), accentMat);
  wingEdge.position.set(-2.31, 1.26, 0);
  bodyGroup.add(wingEdge);
  for (const zStrut of [-0.46, 0.46]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.3, 0.045), carbonMat);
    strut.position.set(-2.05, 1.09, zStrut);
    strut.rotation.z = 0.2;
    bodyGroup.add(strut);
    const endPlate = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.03), accentMat);
    endPlate.position.set(-2.14, 1.24, zStrut > 0 ? 0.86 : -0.86);
    bodyGroup.add(endPlate);
  }

  // Hood sculpted crease vents
  for (const zV of [-0.36, 0.36]) {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.025, 0.14), carbonMat);
    vent.position.set(1.42, 0.915, zV);
    vent.rotation.z = -0.14;
    bodyGroup.add(vent);
  }

  // Matrix LED Headlight Blades + Volumetric Light Beams
  const beamMaterials: THREE.MeshBasicMaterial[] = [];
  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.055, 0.48), headLedMat);
    hl.position.set(2.36, 0.68, side * 0.62);
    hl.rotation.y = side * -0.18;
    bodyGroup.add(hl);

    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xbde6ff,
      transparent: true,
      opacity: 0.055,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    beamMaterials.push(beamMat);
    const beam = new THREE.Mesh(new THREE.ConeGeometry(0.58, 3.8, 24, 1, true), beamMat);
    beam.rotation.z = Math.PI / 2;
    beam.position.set(4.15, 0.54, side * 0.62);
    bodyGroup.add(beam);
  }

  // Signature full-width rear LED Taillight Bar
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.065, 1.66), tailLedMat);
  tailBar.position.set(-2.31, 0.83, 0);
  bodyGroup.add(tailBar);

  // Subtle underglow pool beneath chassis
  const ugCanvas = document.createElement("canvas");
  ugCanvas.width = 256;
  ugCanvas.height = 128;
  const ugCtx = ugCanvas.getContext("2d");
  if (ugCtx) {
    const grad = ugCtx.createRadialGradient(128, 64, 12, 128, 64, 118);
    grad.addColorStop(0, "rgba(255,255,255,0.9)");
    grad.addColorStop(0.45, "rgba(255,255,255,0.35)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ugCtx.fillStyle = grad;
    ugCtx.fillRect(0, 0, 256, 128);
  }
  const ugTex = new THREE.CanvasTexture(ugCanvas);
  const underglowMaterial = new THREE.MeshBasicMaterial({
    color: new THREE.Color(initialPalette.accentHex),
    map: ugTex,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const underglowPlane = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.8), underglowMaterial);
  underglowPlane.rotation.x = -Math.PI / 2;
  underglowPlane.position.y = 0.02;
  root.add(underglowPlane);

  // 4 Rotating Wheel Assemblies
  const wheelPositions: [number, number, number, boolean][] = [
    [1.42, 0.39, 0.92, true],
    [1.42, 0.39, -0.92, false],
    [-1.42, 0.39, 0.92, true],
    [-1.42, 0.39, -0.92, false],
  ];
  const wheels: THREE.Group[] = [];
  for (const [x, y, z, isLeft] of wheelPositions) {
    const { assembly, spinner } = createWheel(tireMat, rimMat, discMat, accentMat, isLeft);
    assembly.position.set(x, y, z);
    root.add(assembly);
    wheels.push(spinner);
  }

  const applyPalette = (palette: CarPalette) => {
    bodyMat.color.set(palette.hex);
    accentMat.color.set(palette.accentHex);
    accentMat.emissive.set(palette.accentHex);
    underglowMaterial.color.set(palette.accentHex);
  };

  return {
    root,
    bodyGroup,
    wheels,
    bodyMaterials: [bodyMat],
    accentMaterials: [accentMat],
    tailMaterials: [tailLedMat],
    underglowMaterial,
    headlightBeamMaterials: beamMaterials,
    applyPalette,
  };
}
