import * as THREE from "three";

/**
 * Generates a realistic dark automotive photography studio HDR environment
 * modeled after BMW Welt / Porsche Studio softbox rigs: broad diffused overhead
 * light banks + low horizon rim strips + dark negative-fill walls for deep metallic contrast.
 */
export function createStudioEnvironment(renderer: THREE.WebGLRenderer): {
  texture: THREE.Texture;
  dispose: () => void;
} {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x04060a);

  const cyclorama = new THREE.Mesh(
    new THREE.SphereGeometry(32, 32, 20),
    new THREE.MeshBasicMaterial({ color: 0x060910, side: THREE.BackSide })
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

  // Main giant diffused overhead studio canopy bank (smooth unbroken specular ribbon on hood/roof!)
  addSoftbox(18, 2.6, [0, 8.8, 0], [Math.PI / 2, 0, 0], 0xffffff, 4.2);
  addSoftbox(16, 1.1, [0, 7.2, 4.8], [Math.PI / 2 + 0.35, 0, 0], 0xf1f6ff, 3.0);
  addSoftbox(16, 1.1, [0, 7.2, -4.8], [Math.PI / 2 - 0.35, 0, 0], 0xfaf5ef, 2.8);

  // Low horizon strip reflections tracing the M4 side shoulder line & flared rear haunches
  addSoftbox(22, 0.72, [0, 1.65, 11.5], [0, Math.PI, 0], 0xe2f2ff, 2.6);
  addSoftbox(22, 0.72, [0, 1.65, -11.5], [0, 0, 0], 0xfef3e6, 2.1);

  // Warm key softbox facing the aggressive G82 kidney grille & headlamps
  addSoftbox(8.5, 2.8, [10.5, 2.4, 5.5], [0, -Math.PI * 0.65, 0], 0xfff8f0, 2.4);
  // Subtle cool rear kicker outlining the carbon spoiler & tail lights
  addSoftbox(7.0, 1.8, [-11.0, 2.6, -4.0], [0, Math.PI * 0.4, 0], 0xbae6fd, 1.8);

  // Dark neutral floor bounce so lower sills retain sculpted shadow depth
  addSoftbox(32, 32, [0, -0.6, 0], [-Math.PI / 2, 0, 0], 0x0b0f17, 1.0);

  const rt = pmrem.fromScene(envScene, 0.025);
  pmrem.dispose();

  return {
    texture: rt.texture,
    dispose: () => rt.dispose(),
  };
}
