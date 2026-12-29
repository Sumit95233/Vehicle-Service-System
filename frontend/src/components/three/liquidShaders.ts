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
    float macro = fbm(vLocalPos * 0.62);
    float micro = fbm(vLocalPos * 2.6);
    float grain = hash(floor(vLocalPos * 30.0)) * 0.01;
    float wetness = smoothstep(0.28, 0.68, macro * 0.72 + micro * 0.28);

    // Soft studio overhead spotlight pool illuminating the damp slate directly around the M4
    float keyPool = exp(-dist * dist * 0.055);
    float seamGlow = exp(-pow(abs(vLocalPos.y - 0.1) * 0.16, 2.0)) * exp(-dist * 0.06);

    // Whisper-subtle animated liquid ripples (prominent only when Fluid mode is toggled ON)
    float wavePhase = dist * 2.8 - uTime * (1.7 + uSurge * 2.3);
    float ring = pow(clamp(sin(wavePhase) * 0.5 + 0.5, 0.0, 1.0), 22.0);
    float ringMask = smoothstep(1.9, 3.0, dist) * exp(-dist * 0.13);

    vec3 concrete = vec3(0.032, 0.039, 0.050) + micro * 0.026 + grain;
    concrete += vec3(0.036, 0.050, 0.066) * keyPool;
    concrete += vec3(0.012, 0.018, 0.026) * seamGlow;
    vec3 col = concrete + uAccent * ring * ringMask * (0.02 + uSurge * 0.48);

    // Smooth fade into outer dark studio horizon
    float vignette = smoothstep(4.8, 14.5, dist);

    // Expose crisp wet-slate reflection in damp patches while preserving tactile concrete texture
    float baseAlpha = mix(0.24, 0.58, 1.0 - wetness);
    float alpha = clamp(mix(baseAlpha, 0.99, vignette) + ring * ringMask * uSurge * 0.18, 0.0, 1.0);

    gl_FragColor = vec4(col, alpha);
  }
`;
