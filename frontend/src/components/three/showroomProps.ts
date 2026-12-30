import * as THREE from "three";

export interface ShowroomEnvironmentRefs {
  group: THREE.Group;
  dispose: () => void;
}

function createCycloramaDomeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  // Photographic neutral charcoal automotive cyclorama with gentle horizon lift
  // so dark tires, rear wing, and shadowline trim separate cleanly from every 360° angle.
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, "#07080b");
  grad.addColorStop(0.32, "#0c0f14");
  grad.addColorStop(0.45, "#1b2029");
  grad.addColorStop(0.51, "#161b23");
  grad.addColorStop(0.56, "#0b0d12");
  grad.addColorStop(0.64, "#080a0e");
  grad.addColorStop(1.0, "#07080b");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle horizontal studio soft-bounce glow behind the horizon line (very restrained, neutral)
  const rad = ctx.createRadialGradient(512, 248, 24, 512, 248, 420);
  rad.addColorStop(0.0, "rgba(218, 224, 234, 0.055)");
  rad.addColorStop(0.5, "rgba(180, 190, 206, 0.025)");
  rad.addColorStop(1.0, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 1024, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Unobstructed 360° minimalist automotive photography cyclorama dome.
 * Neutral studio graphite gradient — zero blue tint, zero blocking wall edges.
 */
export function buildGalleryStudio(_includeOverheadRig: boolean): ShowroomEnvironmentRefs {
  const group = new THREE.Group();
  const domeTex = createCycloramaDomeTexture();
  const domeGeo = new THREE.SphereGeometry(28, 48, 28);
  const domeMat = new THREE.MeshBasicMaterial({
    map: domeTex,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const dome = new THREE.Mesh(domeGeo, domeMat);
  group.add(dome);

  return {
    group,
    dispose: () => {
      domeTex.dispose();
      domeGeo.dispose();
      domeMat.dispose();
    },
  };
}