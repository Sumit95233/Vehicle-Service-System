export const LIQUID_SHEEN_VERTEX = /* glsl */ `
  varying vec2 vLocalPos;
  void main() {
    vLocalPos = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const LIQUID_SHEEN_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uSurge;
  uniform vec3 uAccent;
  varying vec2 vLocalPos;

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
      p = p * 2.05 + vec2(3.1, 7.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    float dist = length(vLocalPos);

    // Organic brushed wet-concrete variation with realistic damp sheen puddles
    float macro = fbm(vLocalPos * 0.55);
    float micro = fbm(vLocalPos * 2.4);
    float grain = hash(floor(vLocalPos * 26.0)) * 0.008;
    float wetness = smoothstep(0.30, 0.68, macro * 0.72 + micro * 0.28);

    // Soft studio key spotlight pool directly under the vehicle
    float keyPool = exp(-dist * dist * 0.065);

    // Whisper-subtle animated liquid ripples (visible mainly when Fluid mode is toggled ON)
    float wavePhase = dist * 2.8 - uTime * (1.7 + uSurge * 2.3);
    float ring = pow(clamp(sin(wavePhase) * 0.5 + 0.5, 0.0, 1.0), 24.0);
    float ringMask = smoothstep(1.9, 3.0, dist) * exp(-dist * 0.14);

    vec3 concrete = vec3(0.022, 0.026, 0.034) + micro * 0.016 + grain;
    concrete += vec3(0.020, 0.028, 0.038) * keyPool;
    vec3 col = concrete + uAccent * ring * ringMask * (0.015 + uSurge * 0.42);

    // Fade outer edges seamlessly into the dark cyclorama studio horizon
    float vignette = smoothstep(4.6, 13.8, dist);

    // Lower alpha over damp patches lets the crisp 2048px BMW M4 reflection show through!
    float baseAlpha = mix(0.24, 0.54, 1.0 - wetness);
    float alpha = clamp(mix(baseAlpha, 0.99, vignette) + ring * ringMask * uSurge * 0.16, 0.0, 1.0);

    gl_FragColor = vec4(col, alpha);
  }
`;
