export const LIQUID_SHEEN_VERTEX = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const LIQUID_SHEEN_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uSurge;
  uniform vec3 uAccent;
  varying vec3 vWorldPos;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.04 + vec2(3.1, 7.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    float dist = length(vWorldPos.xz);

    // Subtle organic wet-concrete micro-variation for genuine floor realism
    float micro = fbm(vWorldPos.xz * 1.45);
    float puddle = smoothstep(0.32, 0.72, micro);

    // Whisper-subtle animated liquid mercury ripples when Fluid mode is ON
    float wavePhase = dist * 3.1 - uTime * (1.8 + uSurge * 2.4);
    float ring = pow(clamp(sin(wavePhase) * 0.5 + 0.5, 0.0, 1.0), 22.0);
    float ringMask = smoothstep(2.1, 3.3, dist) * exp(-dist * 0.16);

    // Deep dark concrete base tone
    vec3 concrete = vec3(0.022, 0.027, 0.038) + micro * 0.018;
    vec3 col = concrete;
    col += uAccent * ring * ringMask * (0.04 + uSurge * 0.42);

    // Fade outer floor cleanly into dark cyclorama horizon
    float vignette = smoothstep(3.8, 13.5, dist);

    // Low alpha over wet puddles lets the REAL 2048px BMW M4 reflection gleam naturally!
    float baseAlpha = mix(0.26, 0.56, 1.0 - puddle);
    float alpha = clamp(mix(baseAlpha, 0.99, vignette) + ring * ringMask * uSurge * 0.18, 0.0, 1.0);

    gl_FragColor = vec4(col, alpha);
  }
`;
