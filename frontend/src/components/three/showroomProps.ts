import * as THREE from "three";

export interface ShowroomEnvironmentRefs {
  group: THREE.Group;
  dispose: () => void;
}

function createCycloramaDomeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  // Smooth 360° dark graphite automotive studio cyclorama — zero blocking walls or ceiling bars!
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, "#04060a");
  grad.addColorStop(0.32, "#080c13");
  grad.addColorStop(0.46, "#141f2d");
  grad.addColorStop(0.51, "#182536");
  grad.addColorStop(0.56, "#090d14");
  grad.addColorStop(1.0, "#04060a");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Unobstructed 360° minimalist automotive photography cyclorama dome.
 * Zero ceiling rectangles, zero wall edges — safe from EVERY orbit camera angle including overhead!
 */
export function buildGalleryStudio(_includeOverheadRig: boolean): ShowroomEnvironmentRefs {
  const group = new THREE.Group();
  const domeTex = createCycloramaDomeTexture();
  const domeGeo = new THREE.SphereGeometry(28, 40, 24);
  const domeMat = new THREE.MeshBasicMaterial({
    map: domeTex,
    side: THREE.BackSide,
    depthWrite: false,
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
