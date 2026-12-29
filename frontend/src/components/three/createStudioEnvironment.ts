import * as THREE from "three";

/**
 * Generates an automotive photography studio PMREM texture with overhead
 * softbox LED strips and side bounce panels so clearcoat car paint reflects
 * razor-sharp curved light ribbons instead of flat uniform wash.
 */
export function createStudioEnvironment(renderer: THREE.WebGLRenderer): {
  texture: THREE.Texture;
  dispose: () => void;
} {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x05070c);

  // Dark matte studio enclosure dome for crisp contrast between highlights and shadows
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(28, 32, 16),
    new THREE.MeshBasicMaterial({ color: 0x070a11, side: THREE.BackSide })
  );
  envScene.add(dome);

  // Primary overhead diffused LED light strips (creates classic Porsche/BMW studio reflections)
  const addPanel = (
    w: number,
    h: number,
    pos: [number, number, number],
    rot: [number, number, number],
    colorHex: number,
    intensity: number
  ) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    envScene.add(mesh);
  };

  // Three crisp lengthwise overhead ceiling softbox strips
  addPanel(16, 1.25, [0, 8.2, 0], [Math.PI / 2, 0, 0], 0xffffff, 4.6);
  addPanel(14, 0.75, [0, 7.6, 3.6], [Math.PI / 2 + 0.25, 0, 0], 0xf0f6ff, 3.4);
  addPanel(14, 0.75, [0, 7.6, -3.6], [Math.PI / 2 - 0.25, 0, 0], 0xeef5ff, 3.2);

  // Long side specular horizon strips (sculpts the door creases & flared rear haunches!)
  addPanel(18, 0.9, [0, 2.1, 11.0], [0, Math.PI, 0], 0xe0f2fe, 2.6);
  addPanel(18, 0.9, [0, 2.1, -11.0], [0, 0, 0], 0xfef3e8, 2.2);

  // Subtle front key bounce + rear rim softbox
  addPanel(7.5, 2.2, [10.5, 2.8, 0], [0, -Math.PI / 2, 0], 0xffffff, 2.1);
  addPanel(6.5, 1.6, [-10.5, 2.6, 0], [0, Math.PI / 2, 0], 0xcbd5e1, 1.7);

  // Dim neutral bounce floor
  addPanel(28, 28, [0, -0.5, 0], [-Math.PI / 2, 0, 0], 0x10151f, 1.0);

  const renderTarget = pmrem.fromScene(envScene, 0.02);
  pmrem.dispose();

  return {
    texture: renderTarget.texture,
    dispose: () => {
      renderTarget.dispose();
    },
  };
}
