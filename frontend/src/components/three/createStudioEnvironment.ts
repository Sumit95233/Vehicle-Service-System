import * as THREE from "three";

/**
 * Generates a realistic dark automotive photography studio HDR environment
 * modeled after BMW Welt / Porsche Studio softbox rigs: wide silky overhead
 * light banks + subtle horizon strips + dark negative-fill walls for deep metallic flake contrast.
 */
export function createStudioEnvironment(renderer: THREE.WebGLRenderer): {
  texture: THREE.Texture;
  dispose: () => void;
} {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x05080d);

  const cyclorama = new THREE.Mesh(
    new THREE.SphereGeometry(32, 32, 20),
    new THREE.MeshBasicMaterial({ color: 0x090e15, side: THREE.BackSide })
  );
  envScene.add(cyclorama);

  const addSoftbox = (
    w: number,
    h: number,
    pos: [number, number, number],
    rot: [number, number, number],
    hex: number,
    intensity: number
  ) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(hex).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    envScene.add(mesh);
  };

  // Broad silky diffused overhead studio canopy (unbroken liquid reflection ribbon across hood & roof)
  addSoftbox(20, 3.8, [0, 8.8, 0], [Math.PI / 2, 0, 0], 0xffffff, 3.3);
  addSoftbox(18, 1.5, [0, 7.2, 5.2], [Math.PI / 2 + 0.35, 0, 0], 0xeef5ff, 2.5);
  addSoftbox(18, 1.5, [0, 7.2, -5.2], [Math.PI / 2 - 0.35, 0, 0], 0xfbf4ec, 2.3);

  // Subtle low horizon light ribbons sculpting the M4 shoulder crease & flared rear arches
  addSoftbox(24, 0.85, [0, 1.75, 11.5], [0, Math.PI, 0], 0xdff0ff, 2.2);
  addSoftbox(24, 0.85, [0, 1.75, -11.5], [0, 0, 0], 0xfdf1e2, 1.85);

  // Warm key softbox illuminating the G82 kidney grille & front fenders
  addSoftbox(9.5, 3.2, [10.5, 2.5, 5.8], [0, -Math.PI * 0.65, 0], 0xfff7ee, 2.2);
  // Subtle cool rear kicker separating the carbon wing & taillights
  addSoftbox(7.5, 2.0, [-11.0, 2.6, -4.2], [0, Math.PI * 0.4, 0], 0xbfe7fb, 1.65);

  // Subtle slate floor bounce so lower sills retain crisp metallic shape
  addSoftbox(34, 34, [0, -0.6, 0], [-Math.PI / 2, 0, 0], 0x101620, 1.0);

  const rt = pmrem.fromScene(envScene, 0.032);
  pmrem.dispose();

  return {
    texture: rt.texture,
    dispose: () => rt.dispose(),
  };
}
