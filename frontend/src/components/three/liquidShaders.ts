export const LIQUID_FLOOR_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uSurge;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vWave;

  void main() {
    vUv = uv;
    vec3 pos = position;
    vec4 wp = modelMatrix * vec4(pos, 1.0);
    float dist = length(wp.xz);

    // Keep the contact patch under the BMW M4 perfectly flat & grounded,
    // ripple outward into smooth liquid mercury waves!
    float mask = smoothstep(1.9, 4.6, dist);
    float flow = uTime * (1.25 + uSpeed * 0.65);

    float w1 = sin(wp.x * 0.65 + flow) * cos(wp.z * 0.52 - flow * 0.6);
    float w2 = sin(dist * 1.15 - flow * 1.45) * 0.55;
    float w3 = cos(wp.x * 1.25 - wp.z * 0.9 + flow * 0.8) * 0.25;
    float wave = (w1 + w2 + w3) * (0.045 + uSurge * 0.085) * mask;

    pos.y += wave;
    vWave = wave;
    vec4 finalWorld = modelMatrix * vec4(pos, 1.0);
    vWorldPos = finalWorld.xyz;
    gl_Position = projectionMatrix * viewMatrix * finalWorld;
  }
`;

export const LIQUID_FLOOR_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uSurge;
  uniform vec3 uAccentA;
  uniform vec3 uAccentB;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vWave;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.03 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    float dist = length(vWorldPos.xz);
    vec2 flowUv = vWorldPos.xz * 0.28 + vec2(-uTime * (0.18 + uSurge * 0.35), 0.0);

    float n1 = fbm(flowUv);
    float n2 = fbm(flowUv * 1.4 - vec2(uTime * 0.12, n1 * 1.6));
    float caustic = pow(clamp(n2 * 1.35, 0.0, 1.0), 3.2);

    // Liquid concentric shockwave rings radiating from beneath the car
    float ring = sin(dist * 2.35 - uTime * (2.0 + uSurge * 2.5)) * 0.5 + 0.5;
    ring = pow(ring, 14.0) * smoothstep(2.0, 3.2, dist) * exp(-dist * 0.13);

    // Deep obsidian liquid-glass base
    vec3 base = vec3(0.024, 0.032, 0.052);
    vec3 fluidTint = mix(uAccentA, uAccentB, smoothstep(0.25, 0.78, n1));

    // Specular sheen on wave crests
    float crest = smoothstep(0.015, 0.09, abs(vWave));
    vec3 col = base;
    col += fluidTint * caustic * (0.28 + uSurge * 0.34);
    col += fluidTint * crest * 0.45;
    col += mix(uAccentA, vec3(1.0), 0.35) * ring * (0.35 + uSurge * 0.35);

    // Contact shadow right under the BMW chassis so it sits heavy & grounded
    float contactShadow = smoothstep(1.35, 2.75, length(vWorldPos.xz * vec2(0.55, 1.15)));
    col *= mix(0.28, 1.0, contactShadow);

    // Soft studio radial vignette fading smoothly into the aurora horizon
    float alpha = 1.0 - smoothstep(11.0, 26.0, dist);
    gl_FragColor = vec4(col, alpha);
  }
`;

export const AURORA_BACKDROP_VERTEX = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const AURORA_BACKDROP_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uSurge;
  uniform vec3 uAccentA;
  uniform vec3 uAccentB;
  varying vec3 vDir;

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
    float val = 0.0;
    float amp = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 5; i++) {
      val += amp * noise(p);
      p = rot * p * 2.02;
      amp *= 0.5;
    }
    return val;
  }

  void main() {
    vec3 d = normalize(vDir);
    vec2 p = vec2(sin(atan(d.z, d.x)) * 1.4, cos(atan(d.z, d.x)) * 1.4) + vec2(d.y * 1.8, -d.y * 1.2);
    float t = uTime * (0.14 + uSurge * 0.16);

    // Seamless 360-degree domain-warped liquid silk aurora flow
    vec2 q = vec2(fbm(p * 1.3 + vec2(t, 0.0)), fbm(p * 1.3 + vec2(5.2, 1.3 - t * 0.8)));
    vec2 r = vec2(fbm(p * 1.7 + 2.2 * q + vec2(1.7, 9.2 + t * 0.4)), fbm(p * 1.7 + 2.2 * q + vec2(8.3, 2.8 - t * 0.3)));
    float f = fbm(p * 1.4 + 1.9 * r);

    vec3 darkVoid = vec3(0.02, 0.026, 0.045);
    vec3 silkA = uAccentA * 0.46;
    vec3 silkB = uAccentB * 0.40;

    float horizon = exp(-pow((d.y + 0.08) * 3.6, 2.0));
    float ribbon = smoothstep(0.32, 0.82, f) * horizon;

    vec3 col = darkVoid;
    col = mix(col, silkB, clamp(r.x * 0.7, 0.0, 1.0) * horizon * 0.65);
    col = mix(col, silkA, ribbon * (0.62 + uSurge * 0.25));
    col += vec3(0.95, 0.98, 1.0) * pow(clamp(f * horizon, 0.0, 1.0), 5.0) * 0.12;

    gl_FragColor = vec4(col, 1.0);
  }
`;
