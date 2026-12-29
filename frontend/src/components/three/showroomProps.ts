import * as THREE from "three";

export interface ShowroomEnvironmentRefs {
  group: THREE.Group;
  dispose: () => void;
}

function createCycloramaTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    // Seamless dark graphite automotive studio sweep (brighter slate directly behind car for silhouette separation)
    const base = ctx.createLinearGradient(0, 0, 0, 512);
    base.addColorStop(0.0, "#05070c");
    base.addColorStop(0.42, "#0c121b");
    base.addColorStop(0.66, "#16212e");
    base.addColorStop(1.0, "#070a10");
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);

    const glow = ctx.createRadialGradient(256, 300, 18, 256, 300, 220);
    glow.addColorStop(0.0, "rgba(105, 138, 168, 0.24)");
    glow.addColorStop(0.45, "rgba(42, 66, 92, 0.14)");
    glow.addColorStop(1.0, "rgba(6, 10, 16, 0.0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 512, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Minimalist dark architectural automotive gallery (BMW Welt / Porsche Studio style).
 * Zero toy pedestals, zero fake wall logos — pure cyclorama sweep & photographic softboxes.
 */
export function buildGalleryStudio(includeOverheadRig: boolean): ShowroomEnvironmentRefs {
  const group = new THREE.Group();
  const disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[] = [];

  if (includeOverheadRig) {
    // Subtle curved seamless studio backdrop behind the BMW M4 for crisp dark-tire & roof separation
    const cycTex = createCycloramaTexture();
    const cycGeo = new THREE.PlaneGeometry(36, 14);
    const cycMat = new THREE.MeshBasicMaterial({
      map: cycTex,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    });
    const backdrop = new THREE.Mesh(cycGeo, cycMat);
    backdrop.position.set(0, 4.4, -10.5);
    group.add(backdrop);
    disposables.push(cycTex, cycGeo, cycMat);

    // Subtle recessed architectural overhead softbox panels (primarily seen reflected in the hood & wet concrete!)
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x0a0d12, metalness: 0.72, roughness: 0.42 });
    const diffuserMat = new THREE.MeshBasicMaterial({ color: 0xedf4ff });
    disposables.push(frameMat, diffuserMat);

    for (const [z, w, d] of [
      [0.0, 5.8, 0.62],
      [2.5, 4.8, 0.16],
      [-2.5, 4.8, 0.16],
    ] as [number, number, number][]) {
      const boxGeo = new THREE.BoxGeometry(w + 0.12, 0.06, d + 0.12);
      const frame = new THREE.Mesh(boxGeo, frameMat);
      frame.position.set(0, 5.15, z);
      group.add(frame);
      disposables.push(boxGeo);

      const lightGeo = new THREE.PlaneGeometry(w, d);
      const diffuser = new THREE.Mesh(lightGeo, diffuserMat);
      diffuser.rotation.x = Math.PI / 2;
      diffuser.position.set(0, 5.115, z);
      group.add(diffuser);
      disposables.push(lightGeo);
    }
  }

  return {
    group,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
