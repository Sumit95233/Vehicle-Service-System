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
    float angle = atan(vPos.y, vPos.x);

    // Matte obsidian dyno floor slab with dual-zone thermal bloom
    float pool = exp(-dist * dist * 0.075);
    float innerBounce = exp(-dist * dist * 0.22) * (0.90 + 0.10 * sin(uTime * 1.6));
    float heatBloom = exp(-pow(dist - 1.55, 2.0) * 1.35) * uEnergy * 0.48;

    // Fine 72-step dyno calibration degree ticks + bold 12-step cardinal ticks
    float tickFineMask = smoothstep(2.08, 2.12, dist) * (1.0 - smoothstep(2.26, 2.30, dist));
    float tickFine = smoothstep(0.94, 0.99, cos(angle * 36.0)) * tickFineMask * 0.20;
    float tickMajorMask = smoothstep(2.02, 2.06, dist) * (1.0 - smoothstep(2.40, 2.45, dist));
    float tickMajor = smoothstep(0.985, 0.998, cos(angle * 6.0)) * tickMajorMask * 0.42;

    float ringA = (1.0 - smoothstep(0.0, 0.011, abs(dist - 1.84))) * 0.20;
    float ringB = (1.0 - smoothstep(0.0, 0.013, abs(dist - 2.66))) * 0.16;
    float ringC = (1.0 - smoothstep(0.0, 0.010, abs(dist - 3.55))) * 0.09;

    // Rotating dyno radar sweep arc
    float sweepAngle = mod(angle - uTime * (0.45 + uEnergy * 1.8) + 6.2831853, 6.2831853);
    float sweepMask = smoothstep(2.04, 2.12, dist) * (1.0 - smoothstep(2.64, 2.72, dist));
    float sweepGlow = exp(-sweepAngle * 3.8) * sweepMask * (0.14 + uEnergy * 0.34);

    // Expanding high-RPM thermal shock ripple
    float wavePhase = dist * 2.6 - uTime * (1.5 + uEnergy * 2.2);
    float ripple = pow(clamp(sin(wavePhase) * 0.5 + 0.5, 0.0, 1.0), 16.0)
      * smoothstep(1.15, 2.0, dist)
      * exp(-dist * 0.26)
      * uEnergy
      * 0.42;

    // Subtle hairline crosshairs
    float axisX = (1.0 - smoothstep(0.0, 0.008, abs(vPos.y))) * smoothstep(1.6, 2.0, dist) * (1.0 - smoothstep(4.2, 5.8, dist)) * 0.10;
    float axisY = (1.0 - smoothstep(0.0, 0.008, abs(vPos.x))) * smoothstep(1.6, 2.0, dist) * (1.0 - smoothstep(4.2, 5.8, dist)) * 0.10;

    vec3 base = vec3(0.012, 0.013, 0.016);
    vec3 smoke = vec3(0.052, 0.056, 0.066) * pool;
    vec3 lines = vec3(0.36, 0.39, 0.45) * max(max(max(ringA, ringB), max(ringC, max(tickFine, tickMajor))), max(axisX, axisY));
    vec3 cherry = uBounceColor * (innerBounce * uBounceStrength + heatBloom + sweepGlow + ripple);

    vec3 color = base + smoke + lines + cherry;
    float fade = 1.0 - smoothstep(2.8, 10.6, dist);

    gl_FragColor = vec4(color, clamp(fade * 0.98, 0.0, 1.0));
  }
`;

export const SPARK_PARTICLE_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aSeed;
  uniform float uEnergy;
  uniform float uTime;
  varying float vSeed;
  varying float vAlpha;

  void main() {
    vSeed = aSeed;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float dist = max(-mvPos.z, 1.0);
    float twinkle = 0.65 + 0.35 * sin(uTime * (2.5 + aSeed * 4.0) + aSeed * 18.0);
    vAlpha = twinkle * (0.28 + uEnergy * 0.68);
    gl_PointSize = aSize * (1.0 + uEnergy * 1.15) * (180.0 / dist);
    gl_Position = projectionMatrix * mvPos;
  }
`;

export const SPARK_PARTICLE_FRAGMENT = /* glsl */ `
  uniform vec3 uAccent;
  uniform float uEnergy;
  varying float vSeed;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float core = smoothstep(0.5, 0.0, d);
    vec3 coolMote = vec3(0.62, 0.65, 0.72);
    vec3 hotSpark = mix(uAccent, vec3(1.0, 0.72, 0.42), smoothstep(0.4, 0.95, core) * 0.85);
    vec3 col = mix(coolMote, hotSpark, clamp(uEnergy * 0.9 + step(0.72, vSeed) * 0.45, 0.0, 1.0));
    gl_FragColor = vec4(col, core * core * vAlpha);
  }
`;