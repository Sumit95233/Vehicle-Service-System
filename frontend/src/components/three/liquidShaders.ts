export const SOFT_FLOOR_REFLECTOR_SHADER = {
  name: "SoftFloorReflectorShader",
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uBlurStrength: { value: 0.0032 },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec2 vLocalPos;
    varying vec3 vWorldPos;

    #include <common>
    #include <logdepthbuf_pars_vertex>

    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vLocalPos = position.xy;
      vec4 worldPosition = modelMatrix * vec4(position, 1.0);
      vWorldPos = worldPosition.xyz;
      gl_Position = projectionMatrix * viewMatrix * worldPosition;
      #include <logdepthbuf_vertex>
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform float uBlurStrength;
    varying vec4 vUv;
    varying vec2 vLocalPos;
    varying vec3 vWorldPos;

    #include <logdepthbuf_pars_fragment>

    float ign(vec2 p) {
      return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
    }

    void main() {
      #include <logdepthbuf_fragment>

      vec2 projUv = vUv.xy / max(vUv.w, 0.0001);
      float dist = length(vLocalPos);

      // Smooth progressive roughness with distance from the tire contact footprint
      float distFactor = smoothstep(1.1, 5.2, dist);
      vec2 radius = vec2(uBlurStrength * (0.55 + distFactor * 1.45), uBlurStrength * (0.95 + distFactor * 2.1));

      // Per-pixel rotated 16-tap Vogel disk blur (interleaved gradient noise eliminates dot ghosting!)
      float angle = ign(gl_FragCoord.xy) * 6.2831853;
      vec3 refl = vec3(0.0);
      float totalW = 0.0;
      for (int i = 0; i < 16; i++) {
        float fi = float(i) + 0.5;
        float r = sqrt(fi / 16.0);
        float theta = fi * 2.3999632 + angle;
        vec2 off = vec2(cos(theta), sin(theta)) * r * radius;
        float w = 1.0 - r * 0.52;
        vec3 tapCol = min(texture2D(tDiffuse, clamp(projUv + off, 0.002, 0.998)).rgb, vec3(1.15)); refl += tapCol * w;
        totalW += w;
      }
      refl /= totalW;

      // Subtle grazing-angle attenuation + smooth studio falloff (zero blendOverlay boost)
      vec3 viewDir = normalize(cameraPosition - vWorldPos);
      float fresnel = mix(0.38, 1.0, pow(1.0 - clamp(viewDir.y, 0.0, 1.0), 2.3));
      float falloff = 1.0 - smoothstep(2.0, 8.2, dist);

      vec3 floorBase = vec3(0.0028, 0.0031, 0.0038);
      vec3 outCol = floorBase + refl * color * (0.26 + 0.74 * fresnel) * falloff;

      gl_FragColor = vec4(outCol, 1.0);

      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
};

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

    // Multi-scale satin troweled graphite concrete with ultra-fine mineral grain
    float macro = fbm(vLocalPos * 0.52);
    float micro = fbm(vLocalPos * 2.6);
    float aggregate = hash(floor(vLocalPos * 46.0)) * 0.008;
    float sheenVar = smoothstep(0.25, 0.72, macro * 0.68 + micro * 0.32);

    // Subtle architectural studio expansion seams
    vec2 tile = abs(fract(vLocalPos / 3.6 - 0.5) - 0.5) * 3.6;
    float seam = 1.0 - smoothstep(0.003, 0.018, min(tile.x, tile.y));
    float seamMask = exp(-dist * 0.16) * 0.24;

    // Neutral overhead softbox pool framing the car (zero harsh blue cast!)
    float keyPool = exp(-dist * dist * 0.055);
    float innerPool = exp(-dist * dist * 0.16);

    // Restrained animated ripples only when Ripples toggle is ON
    float wavePhase = dist * 2.8 - uTime * (1.7 + uSurge * 2.3);
    float ring = pow(clamp(sin(wavePhase) * 0.5 + 0.5, 0.0, 1.0), 22.0);
    float ringMask = smoothstep(1.9, 3.0, dist) * exp(-dist * 0.15);

    vec3 concrete = vec3(0.022, 0.025, 0.030) + micro * 0.015 + aggregate;
    concrete += vec3(0.046, 0.048, 0.052) * keyPool;
    concrete += vec3(0.016, 0.017, 0.019) * innerPool;
    concrete *= (1.0 - seam * seamMask);

    vec3 col = concrete + uAccent * ring * ringMask * (uSurge * 0.30);

    // Smooth seamless fade into dark neutral charcoal cyclorama horizon
    float vignette = smoothstep(4.2, 13.5, dist);

    // Satin sealed concrete: lets soft blurred reflection peek through subtly without mirror-clone look
    float baseAlpha = mix(0.54, 0.78, 1.0 - sheenVar);
    float alpha = clamp(mix(baseAlpha, 0.99, vignette) + ring * ringMask * uSurge * 0.14, 0.0, 1.0);

    gl_FragColor = vec4(col, alpha);
  }
`;