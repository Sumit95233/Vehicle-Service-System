import * as THREE from "three";

export interface ShowroomEnvironmentRefs {
  group: THREE.Group;
  dispose: () => void;
}

/**
 * Minimalist dark architectural automotive gallery (BMW Welt / Porsche Studio style).
 * Zero toy pedestals, zero fake wall logos — lets the real BMW M4 Competition shine.
 */
export function buildGalleryStudio(includeOverheadRig: boolean): ShowroomEnvironmentRefs {
  const group = new THREE.Group();
  const disposables: (THREE.BufferGeometry | THREE.Material)[] = [];

  if (includeOverheadRig) {
    // Sleek recessed photographic overhead softbox ceiling light panels (subtle & architectural)
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x0b0f17, metalness: 0.7, roughness: 0.4 });
    const diffuserMat = new THREE.MeshBasicMaterial({ color: 0xebf3ff });
    disposables.push(frameMat, diffuserMat);

    for (const [z, w, d] of [
      [0.0, 5.2, 0.55],
      [2.2, 4.4, 0.16],
      [-2.2, 4.4, 0.16],
    ] as [number, number, number][]) {
      const boxGeo = new THREE.BoxGeometry(w + 0.12, 0.06, d + 0.12);
      const frame = new THREE.Mesh(boxGeo, frameMat);
      frame.position.set(0, 4.45, z);
      group.add(frame);
      disposables.push(boxGeo);

      const lightGeo = new THREE.PlaneGeometry(w, d);
      const diffuser = new THREE.Mesh(lightGeo, diffuserMat);
      diffuser.rotation.x = Math.PI / 2;
      diffuser.position.set(0, 4.415, z);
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
