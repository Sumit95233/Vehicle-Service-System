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

  void main() {
    float dist = length(vWorldPos.xz);

    // Subtle dark wet-asphalt micro variation over the real-time planar mirror
    float grain = noise(vWorldPos.xz * 2.4) * 0.04;

    // Liquid mercury concentric ripples radiating cleanly beneath the BMW M4
    float ripplePhase = dist * 2.6 - uTime * (1.8 + uSurge * 2.8);
    float ring = pow(clamp(sin(ripplePhase) * 0.5 + 0.5, 0.0, 1.0), 18.0);
    float ringMask = smoothstep(2.05, 3.0, dist) * exp(-dist * 0.14);

    // Soft glowing horizon ring framing the turntable
    float studioRing = exp(-pow((dist - 3.35) * 9.0, 2.0)) * (0.28 + uSurge * 0.25);

    // Keep the mirror crisp right near the car, fade smoothly to obsidian studio darkness outside
    float vignette = smoothstep(4.2, 16.5, dist);
    vec3 darkStudio = vec3(0.022, 0.028, 0.042);

    vec3 col = darkStudio + grain;
    col += uAccent * ring * ringMask * (0.42 + uSurge * 0.55);
    col += mix(uAccent, vec3(1.0), 0.35) * studioRing;

    // Low alpha in the center lets the crisp REAL-TIME BMW reflection shine straight through!
    float alpha = clamp(mix(0.32, 0.98, vignette) + ring * ringMask * 0.22 + studioRing * 0.35, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
  }
`;
