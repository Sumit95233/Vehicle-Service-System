export const CHERRY_CORE_VERTEX = /* glsl */ `
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const CHERRY_CORE_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec3 uCoreColor;
  uniform vec3 uRimColor;
  uniform float uIntensity;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;

  void main() {
    float ndv = clamp(abs(dot(normalize(vNormalWorld), normalize(vViewDir))), 0.0, 1.0);
    float fresnel = pow(1.0 - ndv, 2.4);
    float pulse = 0.88 + 0.12 * sin(uTime * 1.45);
    vec3 col = mix(uCoreColor * 0.42, uRimColor * 1.15, fresnel) * pulse * uIntensity;
    float alpha = clamp((0.28 + 0.62 * fresnel) * uIntensity, 0.0, 0.92);
    gl_FragColor = vec4(col, alpha);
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
  uniform vec3 uBounceColor;
  uniform float uBounceStrength;
  varying vec2 vPos;

  void main() {
    float dist = length(vPos);

    // Subtle matte jet-black obsidian slab with faint smoke radial vignette
    float pool = exp(-dist * dist * 0.095);
    float innerBounce = exp(-dist * dist * 0.28) * (0.86 + 0.14 * sin(uTime * 1.45));

    // Ultra-fine architectural drafting rings (smoke grey hairline detail)
    float ringFreq = abs(fract(dist * 0.58) - 0.5);
    float rings = (1.0 - smoothstep(0.0, 0.009, ringFreq)) * exp(-dist * 0.24) * 0.22;

    // Crosshair precision datum lines fading outward
    float axisX = (1.0 - smoothstep(0.0, 0.008, abs(vPos.x))) * exp(-dist * 0.22) * 0.14;
    float axisY = (1.0 - smoothstep(0.0, 0.008, abs(vPos.y))) * exp(-dist * 0.22) * 0.14;
    float lines = max(rings, max(axisX, axisY));

    vec3 base = vec3(0.016, 0.017, 0.020);
    vec3 smoke = vec3(0.055, 0.058, 0.066) * pool;
    vec3 lineCol = vec3(0.28, 0.30, 0.34) * lines;
    vec3 cherryBounce = uBounceColor * innerBounce * uBounceStrength;

    vec3 color = base + smoke + lineCol + cherryBounce;
    float fade = 1.0 - smoothstep(2.2, 10.2, dist);

    gl_FragColor = vec4(color, clamp(fade * 0.96, 0.0, 1.0));
  }
`;