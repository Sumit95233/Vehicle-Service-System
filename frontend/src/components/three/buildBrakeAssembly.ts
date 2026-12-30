import * as THREE from "three";
import {
  createCaliperLogoTexture,
  createCenterCapTexture,
  createRotorFaceTextures,
  createThermalGlowTexture,
} from "./brakeTextures";

export type BrakeSpecId = "cherry_ceramic" | "smoke_track" | "obsidian_spec";

export interface BrakeSpec {
  id: BrakeSpecId;
  label: string;
  rotorHex: string;
  rotorMetalness: number;
  rotorRoughness: number;
  hatHex: string;
  caliperHex: string;
  caliperMetalness: number;
  caliperRoughness: number;
  caliperClearcoat: number;
  accentHex: string;
  bounceStrength: number;
  swatch: string;
}

export const BRAKE_SPECS: BrakeSpec[] = [
  {
    id: "cherry_ceramic",
    label: "Cherry Ceramic",
    rotorHex: "#8c93a0",
    rotorMetalness: 0.86,
    rotorRoughness: 0.92,
    hatHex: "#191b22",
    caliperHex: "#a20f29",
    caliperMetalness: 0.46,
    caliperRoughness: 0.25,
    caliperClearcoat: 0.82,
    accentHex: "#d92646",
    bounceStrength: 0.22,
    swatch: "linear-gradient(135deg,#d92646 0%,#7a0f24 52%,#17181d 100%)",
  },
  {
    id: "smoke_track",
    label: "Smoke Track",
    rotorHex: "#b5bcc8",
    rotorMetalness: 0.90,
    rotorRoughness: 0.82,
    hatHex: "#242730",
    caliperHex: "#434854",
    caliperMetalness: 0.78,
    caliperRoughness: 0.26,
    caliperClearcoat: 0.65,
    accentHex: "#d92646",
    bounceStrength: 0.14,
    swatch: "linear-gradient(135deg,#9ca3af 0%,#3a3e48 56%,#b91c38 100%)",
  },
  {
    id: "obsidian_spec",
    label: "Obsidian Spec",
    rotorHex: "#626874",
    rotorMetalness: 0.82,
    rotorRoughness: 1.0,
    hatHex: "#101116",
    caliperHex: "#7a1024",
    caliperMetalness: 0.42,
    caliperRoughness: 0.30,
    caliperClearcoat: 0.52,
    accentHex: "#e11d48",
    bounceStrength: 0.26,
    swatch: "linear-gradient(135deg,#1f2026 0%,#070709 55%,#9f122a 100%)",
  },
];

export interface BrakeAssemblyRefs {
  root: THREE.Group;
  rotorSpin: THREE.Group;
  thermalMat: THREE.MeshBasicMaterial;
  applySpec: (spec: BrakeSpec) => void;
  dispose: () => void;
}

/** Creates a smoothly tapered, chamfered monobloc caliper arc segment. */
function createSculptedArc(
  innerR: number,
  outerR: number,
  startA: number,
  endA: number,
  depth: number,
  bulgeAmt = 0.085,
  bevelThickness = 0.036,
  bevelSize = 0.026
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const steps = 32;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = startA + (endA - startA) * t;
    const bulge = Math.sin(t * Math.PI) * bulgeAmt;
    const x = Math.cos(a) * (outerR + bulge);
    const y = Math.sin(a) * (outerR + bulge);
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    const a = startA + (endA - startA) * t;
    const innerPinch = Math.sin(t * Math.PI) * 0.02;
    shape.lineTo(Math.cos(a) * (innerR + innerPinch), Math.sin(a) * (innerR + innerPinch));
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 5,
    curveSegments: 24,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

/** Builds a CAD-detailed two-piece floating carbon-ceramic brake rotor + 6-piston monobloc caliper. */
export function buildBrakeAssembly(initialSpec: BrakeSpec, maxAniso: number): BrakeAssemblyRefs {
  const root = new THREE.Group();
  const rotorSpin = new THREE.Group();
  root.add(rotorSpin);

  const disposables: (THREE.BufferGeometry | THREE.Material)[] = [];
  const textures: THREE.Texture[] = [];

  const rotorMaps = createRotorFaceTextures(maxAniso);
  const thermalTex = createThermalGlowTexture();
  const capTex = createCenterCapTexture(maxAniso);
  const logoTex = createCaliperLogoTexture(maxAniso);
  textures.push(thermalTex, capTex, logoTex);

  // Materials
  const rotorFaceMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialSpec.rotorHex),
    map: rotorMaps.map,
    bumpMap: rotorMaps.bumpMap,
    bumpScale: 0.022,
    roughnessMap: rotorMaps.roughnessMap,
    metalness: initialSpec.rotorMetalness,
    roughness: initialSpec.rotorRoughness,
    clearcoat: 0.25,
    clearcoatRoughness: 0.28,
    envMapIntensity: 1.15,
  });
  const rotorEdgeMat = new THREE.MeshStandardMaterial({
    color: 0x3a3f4a,
    metalness: 0.88,
    roughness: 0.36,
    envMapIntensity: 0.9,
  });
  const innerCoreMat = new THREE.MeshStandardMaterial({
    color: 0x101216,
    metalness: 0.45,
    roughness: 0.85,
  });
  const hatMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialSpec.hatHex),
    metalness: 0.72,
    roughness: 0.44,
    clearcoat: 0.14,
    clearcoatRoughness: 0.36,
    envMapIntensity: 0.72,
  });
  const hatFluteMat = new THREE.MeshStandardMaterial({
    color: 0x0b0c10,
    metalness: 0.55,
    roughness: 0.65,
  });
  const hardwareMat = new THREE.MeshStandardMaterial({
    color: 0xc5cbd6,
    metalness: 0.94,
    roughness: 0.22,
    envMapIntensity: 1.1,
  });
  const chamferMat = new THREE.MeshStandardMaterial({
    color: 0xbfc6d2,
    metalness: 0.9,
    roughness: 0.26,
    envMapIntensity: 1.0,
  });
  const darkHoleMat = new THREE.MeshBasicMaterial({ color: 0x060608 });
  const accentRingMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialSpec.accentHex),
    emissive: new THREE.Color(initialSpec.accentHex),
    emissiveIntensity: 0.38,
    metalness: 0.58,
    roughness: 0.26,
    clearcoat: 0.72,
    clearcoatRoughness: 0.2,
  });
  const caliperMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialSpec.caliperHex),
    metalness: initialSpec.caliperMetalness,
    roughness: initialSpec.caliperRoughness,
    clearcoat: initialSpec.caliperClearcoat,
    clearcoatRoughness: 0.16,
    envMapIntensity: 0.72,
  });
  const caliperTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1a1c22,
    metalness: 0.76,
    roughness: 0.36,
  });
  const padMat = new THREE.MeshStandardMaterial({
    color: 0x1c1e24,
    metalness: 0.28,
    roughness: 0.78,
  });
  const capMat = new THREE.MeshStandardMaterial({
    map: capTex,
    metalness: 0.62,
    roughness: 0.34,
    envMapIntensity: 0.8,
  });
  const logoMat = new THREE.MeshBasicMaterial({
    map: logoTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.94,
  });
  const thermalMat = new THREE.MeshBasicMaterial({
    map: thermalTex,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  disposables.push(
    rotorFaceMat,
    rotorEdgeMat,
    innerCoreMat,
    hatMat,
    hatFluteMat,
    hardwareMat,
    chamferMat,
    darkHoleMat,
    accentRingMat,
    caliperMat,
    caliperTrimMat,
    padMat,
    capMat,
    logoMat,
    thermalMat
  );

  // Dimensions (410mm two-piece floating motorsport disc)
  const outerR = 1.66;
  const innerR = 0.94;
  const faceThick = 0.068;
  const halfGap = 0.066;
  const frontZ = halfGap + faceThick;
  const backZ = -frontZ;

  // 1. Two-piece vented friction discs (explicit Z coords, zero magic indices)
  const frontFaceGeo = new THREE.RingGeometry(innerR, outerR, 128, 1);
  const frontFace = new THREE.Mesh(frontFaceGeo, rotorFaceMat);
  frontFace.position.z = frontZ;

  const backFaceGeo = new THREE.RingGeometry(innerR, outerR, 128, 1);
  backFaceGeo.rotateY(Math.PI);
  const backFace = new THREE.Mesh(backFaceGeo, rotorFaceMat);
  backFace.position.z = backZ;

  const frontInnerWallGeo = new THREE.RingGeometry(innerR, outerR, 128, 1);
  frontInnerWallGeo.rotateY(Math.PI);
  const frontInnerWall = new THREE.Mesh(frontInnerWallGeo, innerCoreMat);
  frontInnerWall.position.z = halfGap;

  const backInnerWallGeo = new THREE.RingGeometry(innerR, outerR, 128, 1);
  const backInnerWall = new THREE.Mesh(backInnerWallGeo, innerCoreMat);
  backInnerWall.position.z = -halfGap;

  const edgeOutGeo = new THREE.CylinderGeometry(outerR, outerR, faceThick, 128, 1, true);
  edgeOutGeo.rotateX(Math.PI / 2);
  const edgeOutFront = new THREE.Mesh(edgeOutGeo, rotorEdgeMat);
  edgeOutFront.position.z = halfGap + faceThick / 2;
  const edgeOutBack = new THREE.Mesh(edgeOutGeo, rotorEdgeMat);
  edgeOutBack.position.z = -(halfGap + faceThick / 2);

  const edgeInGeo = new THREE.CylinderGeometry(innerR, innerR, faceThick, 96, 1, true);
  edgeInGeo.rotateX(Math.PI / 2);
  const edgeInFront = new THREE.Mesh(edgeInGeo, rotorEdgeMat);
  edgeInFront.position.z = halfGap + faceThick / 2;
  const edgeInBack = new THREE.Mesh(edgeInGeo, rotorEdgeMat);
  edgeInBack.position.z = -(halfGap + faceThick / 2);

  const outerLipGeo = new THREE.TorusGeometry(outerR, 0.008, 10, 128);
  const lipFront = new THREE.Mesh(outerLipGeo, hardwareMat);
  lipFront.position.z = frontZ;
  const lipBack = new THREE.Mesh(outerLipGeo, hardwareMat);
  lipBack.position.z = backZ;

  disposables.push(frontFaceGeo, backFaceGeo, frontInnerWallGeo, backInnerWallGeo, edgeOutGeo, edgeInGeo, outerLipGeo);
  rotorSpin.add(
    frontFace,
    backFace,
    frontInnerWall,
    backInnerWall,
    edgeOutFront,
    edgeOutBack,
    edgeInFront,
    edgeInBack,
    lipFront,
    lipBack
  );

  // Additive thermal glow rings
  const thermGeo = new THREE.RingGeometry(innerR + 0.04, outerR - 0.04, 96);
  const thermFront = new THREE.Mesh(thermGeo, thermalMat);
  thermFront.position.z = frontZ + 0.004;
  const thermBack = new THREE.Mesh(thermGeo, thermalMat);
  thermBack.position.z = backZ - 0.004;
  disposables.push(thermGeo);
  rotorSpin.add(thermFront, thermBack);

  // 2. 36 Internal Directional Cooling Vanes spanning [-halfGap, +halfGap]
  const vaneCount = 36;
  const vaneGeo = new THREE.BoxGeometry(0.66, 0.032, halfGap * 2 + 0.004);
  const vanes = new THREE.InstancedMesh(vaneGeo, rotorEdgeMat, vaneCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < vaneCount; i++) {
    const a = (i / vaneCount) * Math.PI * 2;
    const midR = (innerR + outerR) * 0.5;
    dummy.position.set(Math.cos(a) * midR, Math.sin(a) * midR, 0);
    dummy.rotation.set(0, 0, a + 0.42);
    dummy.updateMatrix();
    vanes.setMatrixAt(i, dummy.matrix);
  }
  vanes.instanceMatrix.needsUpdate = true;
  disposables.push(vaneGeo);
  rotorSpin.add(vanes);

  // 3. Cross-Drilled Cooling Bores with 45 deg Machined Chamfer Rings (10 x 3 x 2 = 60 holes)
  const holeGeo = new THREE.CircleGeometry(0.031, 18);
  const chamferGeo = new THREE.RingGeometry(0.030, 0.045, 20);
  const holesPerFace = 30;
  const fHoles = new THREE.InstancedMesh(holeGeo, darkHoleMat, holesPerFace);
  const bHoles = new THREE.InstancedMesh(holeGeo, darkHoleMat, holesPerFace);
  const fChamf = new THREE.InstancedMesh(chamferGeo, chamferMat, holesPerFace);
  const bChamf = new THREE.InstancedMesh(chamferGeo, chamferMat, holesPerFace);
  const drillRadii = [1.08, 1.29, 1.50];
  const sweepOffsets = [0.02, 0.13, 0.22];
  let idx = 0;
  for (let s = 0; s < 10; s++) {
    // 18 deg midway between J-slots; back face mirrors X via rotateY(PI) so angle = PI - a
    const a0 = (s / 10) * Math.PI * 2 + Math.PI / 10;
    for (let k = 0; k < 3; k++) {
      const a = a0 + sweepOffsets[k];
      const r = drillRadii[k];

      const fx = Math.cos(a) * r;
      const fy = Math.sin(a) * r;
      dummy.position.set(fx, fy, frontZ + 0.0022);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      fHoles.setMatrixAt(idx, dummy.matrix);
      dummy.position.z = frontZ + 0.0016;
      dummy.updateMatrix();
      fChamf.setMatrixAt(idx, dummy.matrix);

      const bx = -Math.cos(a) * r;
      const by = Math.sin(a) * r;
      dummy.position.set(bx, by, backZ - 0.0022);
      dummy.rotation.set(0, Math.PI, 0);
      dummy.updateMatrix();
      bHoles.setMatrixAt(idx, dummy.matrix);
      dummy.position.z = backZ - 0.0016;
      dummy.updateMatrix();
      bChamf.setMatrixAt(idx, dummy.matrix);
      idx++;
    }
  }
  [fHoles, bHoles, fChamf, bChamf].forEach((m) => (m.instanceMatrix.needsUpdate = true));
  disposables.push(holeGeo, chamferGeo);
  rotorSpin.add(fChamf, bChamf, fHoles, bHoles);

  // 4. CNC-Milled Forged Aluminum Center Hat + Floating H-Bobbins + Center-Lock Hub
  const hatPts = [
    new THREE.Vector2(0.0, -0.17),
    new THREE.Vector2(0.50, -0.17),
    new THREE.Vector2(0.60, -0.12),
    new THREE.Vector2(0.80, -0.12),
    new THREE.Vector2(0.96, -0.02),
    new THREE.Vector2(0.96, 0.14),
    new THREE.Vector2(0.86, 0.19),
    new THREE.Vector2(0.76, 0.25),
    new THREE.Vector2(0.70, 0.34),
    new THREE.Vector2(0.36, 0.36),
    new THREE.Vector2(0.28, 0.43),
    new THREE.Vector2(0.0, 0.43),
  ];
  const hatGeo = new THREE.LatheGeometry(hatPts, 72);
  hatGeo.rotateX(Math.PI / 2);
  const hatMesh = new THREE.Mesh(hatGeo, hatMat);
  disposables.push(hatGeo);
  rotorSpin.add(hatMesh);

  const hatRimOuterGeo = new THREE.TorusGeometry(0.86, 0.011, 12, 72);
  const hatRimOuter = new THREE.Mesh(hatRimOuterGeo, hardwareMat);
  hatRimOuter.position.z = 0.195;
  const hatRimInnerGeo = new THREE.TorusGeometry(0.70, 0.010, 12, 72);
  const hatRimInner = new THREE.Mesh(hatRimInnerGeo, hardwareMat);
  hatRimInner.position.z = 0.345;
  disposables.push(hatRimOuterGeo, hatRimInnerGeo);
  rotorSpin.add(hatRimOuter, hatRimInner);

  const fluteGeo = new THREE.BoxGeometry(0.11, 0.095, 0.04);
  const flutes = new THREE.InstancedMesh(fluteGeo, hatFluteMat, 10);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 10;
    dummy.position.set(Math.cos(a) * 0.77, Math.sin(a) * 0.77, 0.245);
    dummy.rotation.set(0, 0, a);
    dummy.updateMatrix();
    flutes.setMatrixAt(i, dummy.matrix);
  }
  flutes.instanceMatrix.needsUpdate = true;
  disposables.push(fluteGeo);
  rotorSpin.add(flutes);

  const bobbinGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.08, 18);
  bobbinGeo.rotateX(Math.PI / 2);
  const bobbins = new THREE.InstancedMesh(bobbinGeo, hardwareMat, 10);
  const bobHoleGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.086, 12);
  bobHoleGeo.rotateX(Math.PI / 2);
  const bobHoles = new THREE.InstancedMesh(bobHoleGeo, hatFluteMat, 10);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 0.94, Math.sin(a) * 0.94, 0.132);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    bobbins.setMatrixAt(i, dummy.matrix);
    bobHoles.setMatrixAt(i, dummy.matrix);
  }
  bobbins.instanceMatrix.needsUpdate = true;
  bobHoles.instanceMatrix.needsUpdate = true;
  disposables.push(bobbinGeo, bobHoleGeo);
  rotorSpin.add(bobbins, bobHoles);

  const dowelWellGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.04, 20);
  dowelWellGeo.rotateX(Math.PI / 2);
  const dowelWells = new THREE.InstancedMesh(dowelWellGeo, hatFluteMat, 5);
  const dowelPinGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.065, 16);
  dowelPinGeo.rotateX(Math.PI / 2);
  const dowelPins = new THREE.InstancedMesh(dowelPinGeo, hardwareMat, 5);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 0.51, Math.sin(a) * 0.51, 0.355);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    dowelWells.setMatrixAt(i, dummy.matrix);
    dummy.position.z = 0.365;
    dummy.updateMatrix();
    dowelPins.setMatrixAt(i, dummy.matrix);
  }
  dowelWells.instanceMatrix.needsUpdate = true;
  dowelPins.instanceMatrix.needsUpdate = true;
  disposables.push(dowelWellGeo, dowelPinGeo);
  rotorSpin.add(dowelWells, dowelPins);

  const lockRingGeo = new THREE.TorusGeometry(0.305, 0.022, 16, 64);
  const lockRing = new THREE.Mesh(lockRingGeo, accentRingMat);
  lockRing.position.z = 0.405;

  const nutBodyGeo = new THREE.CylinderGeometry(0.24, 0.275, 0.13, 12);
  nutBodyGeo.rotateX(Math.PI / 2);
  const nutBody = new THREE.Mesh(nutBodyGeo, hardwareMat);
  nutBody.position.z = 0.435;

  const capPlateGeo = new THREE.CircleGeometry(0.20, 48);
  const capPlate = new THREE.Mesh(capPlateGeo, capMat);
  capPlate.position.z = 0.502;

  const capBezelGeo = new THREE.TorusGeometry(0.20, 0.011, 12, 48);
  const capBezel = new THREE.Mesh(capBezelGeo, hardwareMat);
  capBezel.position.z = 0.50;

  // Machined rear wheel-bearing hub flange so the 360 deg back orbit looks engineered
  const rearFlangeGeo = new THREE.CylinderGeometry(0.62, 0.72, 0.09, 48);
  rearFlangeGeo.rotateX(Math.PI / 2);
  const rearFlange = new THREE.Mesh(rearFlangeGeo, rotorEdgeMat);
  rearFlange.position.z = -0.21;

  const rearBoreGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.14, 36);
  rearBoreGeo.rotateX(Math.PI / 2);
  const rearBore = new THREE.Mesh(rearBoreGeo, innerCoreMat);
  rearBore.position.z = -0.22;

  const rearRingGeo = new THREE.TorusGeometry(0.32, 0.018, 12, 48);
  const rearRing = new THREE.Mesh(rearRingGeo, accentRingMat);
  rearRing.position.z = -0.258;

  const rearStudGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.06, 6);
  rearStudGeo.rotateX(Math.PI / 2);
  const rearStuds = new THREE.InstancedMesh(rearStudGeo, hardwareMat, 5);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 0.48, Math.sin(a) * 0.48, -0.255);
    dummy.rotation.set(0, 0, a);
    dummy.updateMatrix();
    rearStuds.setMatrixAt(i, dummy.matrix);
  }
  rearStuds.instanceMatrix.needsUpdate = true;

  disposables.push(lockRingGeo, nutBodyGeo, capPlateGeo, capBezelGeo, rearFlangeGeo, rearBoreGeo, rearRingGeo, rearStudGeo);
  rotorSpin.add(lockRing, nutBody, capPlate, capBezel, rearFlange, rearBore, rearRing, rearStuds);

  // 5. Stationary Sculpted 6-Piston Monobloc Caliper (open bridge windows & pins)
  const caliperGroup = new THREE.Group();
  const cStart = -0.52;
  const cEnd = 1.04;
  const cMid = (cStart + cEnd) * 0.5;
  const halfDepth = 0.20;
  const calOffsetZ = 0.182 + halfDepth / 2 + 0.036;

  const calFrontGeo = createSculptedArc(1.14, 1.75, cStart, cEnd, halfDepth, 0.075, 0.036, 0.026);
  const calFront = new THREE.Mesh(calFrontGeo, caliperMat);
  calFront.position.z = calOffsetZ;

  const calBackGeo = createSculptedArc(1.14, 1.75, cStart, cEnd, halfDepth, 0.075, 0.036, 0.026);
  const calBack = new THREE.Mesh(calBackGeo, caliperMat);
  calBack.position.z = -calOffsetZ;

  const bridgeSpanZ = calOffsetZ * 2 + 0.02;
  const bridgeB1Geo = createSculptedArc(1.70, 1.84, cStart + 0.08, cStart + 0.30, bridgeSpanZ, 0.018, 0.02, 0.016);
  const bridgeB2Geo = createSculptedArc(1.70, 1.85, cMid - 0.13, cMid + 0.13, bridgeSpanZ, 0.018, 0.02, 0.016);
  const bridgeB3Geo = createSculptedArc(1.70, 1.84, cEnd - 0.30, cEnd - 0.08, bridgeSpanZ, 0.018, 0.02, 0.016);
  const bridge1 = new THREE.Mesh(bridgeB1Geo, caliperMat);
  const bridge2 = new THREE.Mesh(bridgeB2Geo, caliperMat);
  const bridge3 = new THREE.Mesh(bridgeB3Geo, caliperMat);

  const padGeo = createSculptedArc(1.06, 1.65, cStart + 0.12, cEnd - 0.12, 0.042, 0.02, 0.008, 0.008);
  const padFront = new THREE.Mesh(padGeo, padMat);
  padFront.position.z = frontZ + 0.024;
  const padBack = new THREE.Mesh(padGeo, padMat);
  padBack.position.z = backZ - 0.024;

  const pinGeo = new THREE.CylinderGeometry(0.018, 0.018, bridgeSpanZ + 0.08, 12);
  pinGeo.rotateX(Math.PI / 2);
  const pin1Angle = cStart + 0.50;
  const pin2Angle = cEnd - 0.50;
  const pin1 = new THREE.Mesh(pinGeo, hardwareMat);
  pin1.position.set(Math.cos(pin1Angle) * 1.72, Math.sin(pin1Angle) * 1.72, 0);
  const pin2 = new THREE.Mesh(pinGeo, hardwareMat);
  pin2.position.set(Math.cos(pin2Angle) * 1.72, Math.sin(pin2Angle) * 1.72, 0);

  const boltGeo = new THREE.CylinderGeometry(0.040, 0.040, 0.06, 6);
  boltGeo.rotateX(Math.PI / 2);
  const boltAngles = [cStart + 0.17, cMid - 0.07, cMid + 0.07, cEnd - 0.17];
  const bolts = new THREE.InstancedMesh(boltGeo, hardwareMat, boltAngles.length * 2);
  boltAngles.forEach((a, i) => {
    dummy.position.set(Math.cos(a) * 1.78, Math.sin(a) * 1.78, calOffsetZ + halfDepth / 2 + 0.048);
    dummy.rotation.set(0, 0, a);
    dummy.updateMatrix();
    bolts.setMatrixAt(i * 2, dummy.matrix);

    dummy.position.z = -(calOffsetZ + halfDepth / 2 + 0.048);
    dummy.updateMatrix();
    bolts.setMatrixAt(i * 2 + 1, dummy.matrix);
  });
  bolts.instanceMatrix.needsUpdate = true;

  const logoGeo = new THREE.PlaneGeometry(1.06, 0.26);
  const logoMesh = new THREE.Mesh(logoGeo, logoMat);
  logoMesh.position.set(Math.cos(cMid) * 1.54, Math.sin(cMid) * 1.54, calOffsetZ + halfDepth / 2 + 0.042);
  logoMesh.rotation.z = cMid - Math.PI / 2;

  const pistonCapGeo = new THREE.CylinderGeometry(0.064, 0.070, 0.026, 24);
  pistonCapGeo.rotateX(Math.PI / 2);
  const pistonCaps = new THREE.InstancedMesh(pistonCapGeo, caliperMat, 3);
  const pistonRingGeo = new THREE.TorusGeometry(0.068, 0.0065, 10, 28);
  const pistonRings = new THREE.InstancedMesh(pistonRingGeo, caliperTrimMat, 3);
  for (let i = 0; i < 3; i++) {
    const a = cStart + 0.28 + i * 0.50;
    dummy.position.set(Math.cos(a) * 1.26, Math.sin(a) * 1.26, calOffsetZ + halfDepth / 2 + 0.040);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    pistonCaps.setMatrixAt(i, dummy.matrix);
    dummy.position.z = calOffsetZ + halfDepth / 2 + 0.037;
    dummy.updateMatrix();
    pistonRings.setMatrixAt(i, dummy.matrix);
  }
  pistonCaps.instanceMatrix.needsUpdate = true;
  pistonRings.instanceMatrix.needsUpdate = true;

  const bracketGeo = createSculptedArc(0.98, 1.26, cStart + 0.10, cEnd - 0.10, 0.16, 0.0, 0.016, 0.014);
  const bracket = new THREE.Mesh(bracketGeo, caliperTrimMat);
  bracket.position.z = -calOffsetZ - 0.09;

  const bleedGeo = new THREE.CylinderGeometry(0.022, 0.028, 0.11, 10);
  const bleedFront = new THREE.Mesh(bleedGeo, hardwareMat);
  bleedFront.position.set(Math.cos(cEnd - 0.05) * 1.90, Math.sin(cEnd - 0.05) * 1.90, calOffsetZ * 0.72);
  bleedFront.rotation.z = cEnd - Math.PI / 2;
  const bleedCapGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.06, 12);
  const bleedCap = new THREE.Mesh(bleedCapGeo, hatFluteMat);
  bleedCap.position
    .copy(bleedFront.position)
    .add(new THREE.Vector3(Math.cos(cEnd - 0.05) * 0.05, Math.sin(cEnd - 0.05) * 0.05, 0));
  bleedCap.rotation.copy(bleedFront.rotation);

  const banjoGeo = new THREE.CylinderGeometry(0.062, 0.062, 0.08, 16);
  banjoGeo.rotateX(Math.PI / 2);
  const banjo = new THREE.Mesh(banjoGeo, accentRingMat);
  banjo.position.set(Math.cos(cEnd - 0.22) * 1.88, Math.sin(cEnd - 0.22) * 1.88, -0.22);

  const lineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(Math.cos(cEnd - 0.22) * 1.88, Math.sin(cEnd - 0.22) * 1.88, -0.24),
    new THREE.Vector3(0.62, 1.96, -0.44),
    new THREE.Vector3(0.28, 1.48, -0.52),
    new THREE.Vector3(0.12, 0.62, -0.34),
  ]);
  const lineGeo = new THREE.TubeGeometry(lineCurve, 32, 0.024, 12, false);
  const lineMesh = new THREE.Mesh(lineGeo, hardwareMat);
  const junctionGeo = new THREE.BoxGeometry(0.16, 0.14, 0.12);
  const junction = new THREE.Mesh(junctionGeo, caliperTrimMat);
  junction.position.set(0.12, 0.62, -0.34);
  caliperGroup.add(junction);
  disposables.push(junctionGeo);

  disposables.push(
    calFrontGeo,
    calBackGeo,
    bridgeB1Geo,
    bridgeB2Geo,
    bridgeB3Geo,
    padGeo,
    pinGeo,
    boltGeo,
    logoGeo,
    pistonCapGeo,
    pistonRingGeo,
    bracketGeo,
    bleedGeo,
    bleedCapGeo,
    banjoGeo,
    lineGeo
  );
  caliperGroup.add(
    calFront,
    calBack,
    bridge1,
    bridge2,
    bridge3,
    padFront,
    padBack,
    pin1,
    pin2,
    bolts,
    logoMesh,
    pistonCaps,
    pistonRings,
    bracket,
    bleedFront,
    bleedCap,
    banjo,
    lineMesh
  );
  root.add(caliperGroup);

  const applySpec = (spec: BrakeSpec) => {
    rotorFaceMat.color.set(spec.rotorHex);
    rotorFaceMat.metalness = spec.rotorMetalness;
    rotorFaceMat.roughness = spec.rotorRoughness;
    hatMat.color.set(spec.hatHex);
    caliperMat.color.set(spec.caliperHex);
    caliperMat.metalness = spec.caliperMetalness;
    caliperMat.roughness = spec.caliperRoughness;
    caliperMat.clearcoat = spec.caliperClearcoat;
    accentRingMat.color.set(spec.accentHex);
    accentRingMat.emissive.set(spec.accentHex);
  };

  return {
    root,
    rotorSpin,
    thermalMat,
    applySpec,
    dispose: () => {
      rotorMaps.dispose();
      textures.forEach((t) => t.dispose());
      disposables.forEach((d) => d.dispose());
    },
  };
}