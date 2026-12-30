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

    // Subtle matte jet-black service bay slab with soft radial torque-ring markings
    float pool = exp(-dist * dist * 0.085);
    float innerBounce = exp(-dist * dist * 0.25) * (0.88 + 0.12 * sin(uTime * 1.4));

    // Precision radial degree/torque tick ring (feels like an automotive dyno / calibration bay!)
    float tickRingMask = smoothstep(2.15, 2.22, dist) * (1.0 - smoothstep(2.38, 2.44, dist));
    float tickStripes = smoothstep(0.92, 0.985, cos(angle * 36.0)) * tickRingMask * 0.22;

    float innerRing = (1.0 - smoothstep(0.0, 0.012, abs(dist - 1.85))) * 0.16;
    float outerRing = (1.0 - smoothstep(0.0, 0.014, abs(dist - 2.65))) * 0.12;
    float wavePhase = dist * 2.4 - uTime * (1.3 + uEnergy * 1.1);
    float ripple = pow(clamp(sin(wavePhase) * 0.5 + 0.5, 0.0, 1.0), 18.0) * smoothstep(1.2, 2.1, dist) * exp(-dist * 0.28) * uEnergy * 0.35;

    vec3 base = vec3(0.014, 0.015, 0.018);
    vec3 smoke = vec3(0.048, 0.052, 0.060) * pool;
    vec3 lines = vec3(0.32, 0.34, 0.39) * max(max(innerRing, outerRing), tickStripes);
    vec3 cherryBounce = uBounceColor * (innerBounce * uBounceStrength + ripple);

    vec3 color = base + smoke + lines + cherryBounce;
    float fade = 1.0 - smoothstep(2.6, 10.6, dist);

    gl_FragColor = vec4(color, clamp(fade * 0.96, 0.0, 1.0));
  }
`;