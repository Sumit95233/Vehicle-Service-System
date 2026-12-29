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

    // Multi-scale troweled architectural concrete + fine mineral aggregate sparkle
    float macro = fbm(vLocalPos * 0.58);
    float micro = fbm(vLocalPos * 2.8);
    float aggregate = hash(floor(vLocalPos * 42.0)) * 0.012;
    float wetness = smoothstep(0.28, 0.68, macro * 0.72 + micro * 0.28);

    // Subtle real concrete expansion joint seams (architectural gallery floor detail!)
    vec2 tile = abs(fract(vLocalPos / 3.2 - 0.5) - 0.5) * 3.2;
    float seam = 1.0 - smoothstep(0.004, 0.022, min(tile.x, tile.y));
    float seamMask = exp(-dist * 0.14) * 0.35;

    // Soft overhead studio light pool framing the BMW M4
    float keyPool = exp(-dist * dist * 0.052);

    // Whisper-subtle animated ripples when Ripples mode is toggled ON
    float wavePhase = dist * 2.8 - uTime * (1.7 + uSurge * 2.3);
    float ring = pow(clamp(sin(wavePhase) * 0.5 + 0.5, 0.0, 1.0), 22.0);
    float ringMask = smoothstep(1.9, 3.0, dist) * exp(-dist * 0.13);

    vec3 concrete = vec3(0.030, 0.036, 0.047) + micro * 0.028 + aggregate;
    concrete += vec3(0.034, 0.048, 0.064) * keyPool;
    concrete *= (1.0 - seam * seamMask);

    vec3 col = concrete + uAccent * ring * ringMask * (0.012 + uSurge * 0.45);

    // Smooth seamless fade into dark 360° cyclorama horizon
    float vignette = smoothstep(4.8, 15.0, dist);

    // Damp patches expose crisp 2048px mirror reflections while preserving realistic concrete texture
    float baseAlpha = mix(0.22, 0.56, 1.0 - wetness);
    float alpha = clamp(mix(baseAlpha, 0.99, vignette) + ring * ringMask * uSurge * 0.18, 0.0, 1.0);

    gl_FragColor = vec4(col, alpha);
  }
`;
