// 3D Simplex Noise (Ashima Arts, MIT License) — ultra-fast silky organic fluid field
const SIMPLEX_3D = /* glsl */ `
  vec4 permute(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i  = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod(i, 289.0);
    vec4 p = permute(permute(permute(
              i.z + vec4(0.0, i1.z, i2.z, 1.0))
            + i.y + vec4(0.0, i1.y, i2.y, 1.0))
            + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 1.0 / 7.0;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }
`;

export const FLUID_ORB_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uEnergy;
  uniform vec2 uPointer;

  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying float vDisp;
  varying float vCrest;

  ${SIMPLEX_3D}

  float fluidField(vec3 p) {
    float t = uTime * (0.24 + uEnergy * 0.22);
    // Low-frequency domain-warped liquid lobes — pure glossy molten obsidian & mercury silk (zero rocky crinkles!)
    vec3 q = p * 0.74 + vec3(t * 0.58, -t * 0.38, t * 0.28);
    float w1 = snoise(q);
    float w2 = snoise(p * 1.24 - vec3(t * 0.46, t * 0.40, -t * 0.48) + w1 * 0.62);
    float w3 = snoise(p * 1.85 + vec3(-t * 0.52, t * 0.36, t * 0.32) + w2 * 0.28);
    float base = w1 * 0.66 + w2 * 0.28 + w3 * 0.06;

    // Smooth magnetic swell flowing gracefully toward pointer direction
    vec3 attractDir = normalize(vec3(uPointer.x * 1.25, uPointer.y * 1.05, 1.0));
    float align = max(dot(normalize(p), attractDir), 0.0);
    float mag = pow(align, 2.8) * (0.14 + uEnergy * 0.14) * (0.82 + 0.18 * sin(uTime * 2.0 - align * 3.8));

    return (base * (0.20 + uEnergy * 0.16)) + mag;
  }

  vec3 displacePoint(vec3 p) {
    vec3 n = normalize(p);
    float d = fluidField(n);
    return p + n * d;
  }

  void main() {
    vec3 n = normalize(position);
    float d = fluidField(n);
    vec3 displaced = position + n * d;

    // Build orthonormal tangent basis for analytic finite-difference normals (razor-sharp liquid specular!)
    vec3 upRef = abs(n.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 t1 = normalize(cross(upRef, n));
    vec3 t2 = normalize(cross(n, t1));
    float eps = 0.055;
    vec3 p1 = displacePoint(normalize(position + t1 * eps) * length(position));
    vec3 p2 = displacePoint(normalize(position + t2 * eps) * length(position));
    vec3 calcNormal = normalize(cross(p1 - displaced, p2 - displaced));
    if (dot(calcNormal, n) < 0.0) calcNormal = -calcNormal;

    vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * calcNormal);
    vDisp = d;
    vCrest = smoothstep(-0.08, 0.30, d);

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const FLUID_ORB_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec3 uBaseColor;
  uniform vec3 uSmokeColor;
  uniform vec3 uCherryColor;
  uniform vec3 uHighlightColor;
  uniform float uMetalness;
  uniform float uCherryGlow;

  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying float vDisp;
  varying float vCrest;

  // Procedural high-contrast automotive studio softbox dome sampled by reflection vector
  vec3 sampleStudio(vec3 r) {
    vec3 d = normalize(r);
    float h = d.y;

    // Deep jet-black studio shell with restrained smoke horizon band
    vec3 env = mix(vec3(0.015, 0.015, 0.018), vec3(0.075, 0.078, 0.090), smoothstep(-0.45, 0.05, h));
    env = mix(env, vec3(0.025, 0.026, 0.032), smoothstep(0.08, 0.72, h));

    // Curved overhead softbox strips (gives authentic molten-mercury liquid ribbons!)
    float strip1 = smoothstep(0.62, 0.96, sin(d.x * 2.2 + d.y * 1.1 + uTime * 0.16)) * smoothstep(-0.2, 0.55, h);
    float strip2 = smoothstep(0.72, 0.98, cos(d.y * 3.6 - d.x * 1.8 - uTime * 0.12));
    float sideKey = pow(max(dot(d, normalize(vec3(0.78, 0.55, 0.58))), 0.0), 11.0);
    float coolRim = pow(max(dot(d, normalize(vec3(-0.85, 0.28, -0.42))), 0.0), 7.5);
    float topBar = pow(max(dot(d, normalize(vec3(0.05, 0.96, 0.24))), 0.0), 14.0);

    env += uSmokeColor * strip1 * 0.52;
    env += uSmokeColor * strip2 * 0.34;
    env += vec3(0.95, 0.96, 0.98) * sideKey * 1.45;
    env += uSmokeColor * coolRim * 0.92;
    env += vec3(0.92, 0.93, 0.96) * topBar * 1.15;

    // Restrained cherry-red reflected softbox ribbon gliding from below-left
    float cherryKey = pow(max(dot(d, normalize(vec3(-0.62, -0.42, 0.66))), 0.0), 5.5);
    float cherryBack = pow(max(dot(d, normalize(vec3(0.68, -0.18, -0.70))), 0.0), 7.5);
    env += uCherryColor * cherryKey * (0.95 * uCherryGlow);
    env += uCherryColor * cherryBack * (0.65 * uCherryGlow);

    return env;
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 R = reflect(-V, N);

    float ndv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - ndv, 3.2);
    float tightFresnel = pow(1.0 - ndv, 5.2);

    vec3 studioRefl = sampleStudio(R);

    // Rich molten obsidian/mercury base blending deeper in valleys, smoke-tinted on slopes
    vec3 baseCol = mix(uBaseColor * 0.45, uBaseColor + uSmokeColor * 0.08, vCrest);

    // Specular key lights (crisp wet-clearcoat liquid droplets)
    vec3 L1 = normalize(vec3(4.5, 6.2, 5.0));
    vec3 H1 = normalize(L1 + V);
    float spec1 = pow(max(dot(N, H1), 0.0), 92.0);
    float diff1 = max(dot(N, L1), 0.0) * 0.24;

    vec3 L2 = normalize(vec3(-5.0, -2.0, 4.2));
    vec3 H2 = normalize(L2 + V);
    float spec2 = pow(max(dot(N, H2), 0.0), 42.0);

    // Flowing subsurface cherry veins hugging displaced liquid crests + grazing rim
    float flowWave = 0.5 + 0.5 * sin(vDisp * 9.5 - uTime * 1.35 + vWorldPos.y * 1.6);
    float vein = smoothstep(0.56, 0.96, vCrest * 0.72 + flowWave * 0.40);
    vec3 cherrySub = uCherryColor * (tightFresnel * 1.25 + fresnel * vein * 0.72) * uCherryGlow;
    vec3 microGlint = uHighlightColor * spec2 * 0.36 * uCherryGlow;

    vec3 color = baseCol * (0.45 + diff1);
    color += studioRefl * mix(0.28 + 0.72 * fresnel, 0.58 + 0.42 * fresnel, uMetalness);
    color += vec3(0.98, 0.98, 1.0) * spec1 * 0.92;
    color += cherrySub + microGlint;

    // Subtle filmic ACES-style highlight shoulder so cherry & chrome stay rich, never blown out
    color = color / (color + vec3(0.82)) * 1.38;

    gl_FragColor = vec4(color, 1.0);
  }
`;

export const STUDIO_FLOOR_VERTEX = /* glsl */ `
  varying vec2 vPos;
  void main() {
    vPos = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const STUDIO_FLOOR_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uEnergy;
  uniform vec3 uBounceColor;
  uniform float uBounceStrength;
  varying vec2 vPos;

  void main() {
    float dist = length(vPos);

    // Smooth concentric liquid ripple rings emanating beneath the hovering ferrofluid orb
    float wavePhase = dist * (2.5 + uEnergy * 0.6) - uTime * (1.25 + uEnergy * 0.75);
    float ripple = pow(clamp(sin(wavePhase) * 0.5 + 0.5, 0.0, 1.0), 16.0);
    float rippleMask = smoothstep(0.7, 1.9, dist) * exp(-dist * 0.24);

    // Soft smoked-obsidian pool + restrained breathing cherry under-glow
    float pool = exp(-dist * dist * 0.09);
    float innerBounce = exp(-dist * dist * 0.26) * (0.86 + 0.14 * sin(uTime * 1.65));

    // Whisper-fine radial architectural rings
    float ringFreq = abs(fract(dist * 0.52) - 0.5);
    float hairlines = (1.0 - smoothstep(0.0, 0.008, ringFreq)) * exp(-dist * 0.26) * 0.14;

    vec3 base = vec3(0.014, 0.015, 0.018);
    vec3 smoke = vec3(0.052, 0.055, 0.064) * pool;
    vec3 lineCol = vec3(0.28, 0.30, 0.35) * hairlines;
    vec3 cherryBounce = uBounceColor * (innerBounce * uBounceStrength + ripple * rippleMask * (0.14 + uEnergy * 0.16) * uBounceStrength * 2.2);
    vec3 smokeRipple = vec3(0.20, 0.22, 0.26) * ripple * rippleMask * 0.18;

    vec3 color = base + smoke + lineCol + smokeRipple + cherryBounce;
    float fade = 1.0 - smoothstep(2.4, 10.6, dist);

    gl_FragColor = vec4(color, clamp(fade * 0.96, 0.0, 1.0));
  }
`;