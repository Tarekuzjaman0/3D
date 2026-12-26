import * as THREE from 'three';

/**
 * Shared lighting & atmosphere uniforms updated dynamically across
 * Studio / Bamboo Forest / Sunset environments and animation frames.
 */
export function createSharedFurUniforms(furPatternTex) {
  return {
    uFurTex: { value: furPatternTex },
    uTime: { value: 0 },
    uLightDir: { value: new THREE.Vector3(0.45, 0.78, 0.52).normalize() },
    uLightColor: { value: new THREE.Color('#fff5e6') },
    uSkyColor: { value: new THREE.Color('#eef2fa') },
    uGroundColor: { value: new THREE.Color('#cbb6a1') },
    uRimColor: { value: new THREE.Color('#fff3e0') },
    uRimStrength: { value: 0.48 },
    uExposure: { value: 1.0 },
    uSway: { value: new THREE.Vector3(0, 0, 0) },
    uBreezeAmp: { value: 0.0032 },
  };
}

const FUR_VERTEX_SHADER = /* glsl */ `
  uniform float uShellHeight;
  uniform float uFurLength;
  uniform float uTime;
  uniform vec3 uCombDir;
  uniform vec3 uSway;
  uniform float uBreezeAmp;
  uniform float uGravity;

  varying vec3 vLocalPos;
  varying vec3 vLocalNormal;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying float vHeight;

  void main() {
    vHeight = uShellHeight;
    vLocalPos = position;
    vLocalNormal = normalize(normal);

    float h2 = uShellHeight * uShellHeight;
    vec3 localOffset = vLocalNormal * (uShellHeight * uFurLength);

    // Soft combed flow + subtle gravity droop so hair drapes naturally
    vec3 comb = uCombDir - vLocalNormal * dot(uCombDir, vLocalNormal);
    localOffset += comb * (h2 * uFurLength * 0.36);
    localOffset += vec3(0.0, -uGravity * h2 * uFurLength, 0.0);

    // Organic gentle breeze/motion ripple
    float phase = position.x * 3.4 + position.y * 2.7 + position.z * 3.1 + uTime * 2.0;
    vec3 wave = vec3(
      sin(phase) * 0.55 + uSway.x,
      cos(phase * 0.8) * 0.2 + uSway.y,
      sin(phase * 1.15 + 1.4) * 0.45 + uSway.z
    ) * (h2 * uBreezeAmp);

    vec3 displaced = position + localOffset + wave;
    vec4 worldPosition = modelMatrix * vec4(displaced, 1.0);
    vWorldPos = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);

    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const FUR_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uFurTex;
  uniform float uTexScale;
  uniform float uShellHeight;
  uniform int uMarkMode;
  uniform vec3 uLightDir;
  uniform vec3 uLightColor;
  uniform vec3 uSkyColor;
  uniform vec3 uGroundColor;
  uniform vec3 uRimColor;
  uniform float uRimStrength;
  uniform float uExposure;

  uniform vec3 uWhiteFur;
  uniform vec3 uWhiteShade;
  uniform vec3 uDarkFur;
  uniform vec3 uDarkTip;

  varying vec3 vLocalPos;
  varying vec3 vLocalNormal;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying float vHeight;

  float ellipseDist(vec2 p, vec2 c, vec2 r) {
    vec2 q = (p - c) / r;
    return length(q);
  }

  vec3 sampleFurTriplanar(vec3 p, vec3 n, float scale) {
    vec3 an = pow(abs(n), vec3(4.0));
    an /= max(an.x + an.y + an.z, 0.0001);
    vec3 sx = texture2D(uFurTex, p.zy * scale).rgb;
    vec3 sy = texture2D(uFurTex, p.xz * scale).rgb;
    vec3 sz = texture2D(uFurTex, p.xy * scale).rgb;
    return sx * an.x + sy * an.y + sz * an.z;
  }

  // Smooth, seamless object-space panda fur markings matched faithfully to the photo!
  // Returns x = white mask (0 dark .. 1 white), y = cheek blush, z = subtle arm spot
  vec3 computePandaMark(vec3 lp) {
    if (uMarkMode == 0) {
      return vec3(0.0, 0.0, 0.0);
    }

    if (uMarkMode == 1) {
      // HEAD: soft creamy white face + clean feathered dark teardrop eye patches hugging recessed eyes!
      float whiteMask = 1.0;
      float blush = 0.0;

      if (lp.z > 0.08) {
        vec2 sym = vec2(abs(lp.x), lp.y);

        // Centered cleanly around eye socket at (0.205, 0.052), angled slightly outward!
        vec2 pc = sym - vec2(0.215, 0.048);
        float a = 0.22;
        float ca = cos(a), sa = sin(a);
        vec2 pr = vec2(pc.x * ca - pc.y * sa, pc.x * sa + pc.y * ca);
        // Teardrop wider at bottom-outer cheek, snug around top-inner brow so zero white sliver peeks!
        float widen = 1.0 - clamp((pr.y + 0.06) * 0.95, -0.18, 0.22);
        float dPatch = length(vec2(pr.x / (0.155 * widen), pr.y / 0.172));
        float patchMask = 1.0 - smoothstep(0.86, 1.02, dPatch);
        whiteMask *= (1.0 - patchMask);

        // Soft warm rosy blush under outer cheeks
        float dBlush = ellipseDist(sym, vec2(0.32, -0.125), vec2(0.12, 0.075));
        blush = (1.0 - smoothstep(0.2, 1.0, dBlush)) * smoothstep(0.12, 0.34, lp.z);
      }

      // Soft dark jaw shadow beneath back of head
      float neckDark = smoothstep(-0.36, -0.47, lp.y) * smoothstep(0.08, -0.18, lp.z);
      whiteMask *= (1.0 - neckDark * 0.55);

      return vec3(whiteMask, blush, 0.0);
    }

    if (uMarkMode == 2) {
      // TORSO: clean photo panda coat — plump white front belly + smooth arched back saddle!
      float whiteMask = 0.0;

      // 1. Plump front oval belly patch (clean fade-out BEFORE side flanks so zero stray white tab!)
      float dBelly = length(vec2(lp.x / 0.38, (lp.y + 0.09) / 0.45));
      float bellyFront = smoothstep(0.02, 0.22, lp.z);
      float mBelly = (1.0 - smoothstep(0.88, 1.02, dBelly)) * bellyFront;
      whiteMask = max(whiteMask, mBelly);

      // 2. Smooth softly arched white lower-back saddle band (never hard-cut horizontally!)
      float arch = -0.18 - 0.12 * (lp.x * lp.x) + 0.06 * lp.z;
      float bandHalf = 0.185;
      float dBand = abs(lp.y - arch) / bandHalf;
      float backSideWrap = 1.0 - smoothstep(-0.08, 0.16, lp.z);
      // Taper cleanly above hip bottom and gently below shoulder blades
      float mBand = (1.0 - smoothstep(0.76, 1.04, dBand)) * backSideWrap;
      whiteMask = max(whiteMask, mBand);

      return vec3(whiteMask, 0.0, 0.0);
    }

    if (uMarkMode == 3) {
      // LEFT ARM: dark velvety fur with 3 subtle darker oval spots on outer upper arm!
      float spot = 0.0;
      if (lp.x > 0.03) {
        float s1 = 1.0 - smoothstep(0.72, 1.04, ellipseDist(lp.yz, vec2(-0.14, 0.02), vec2(0.082, 0.064)));
        float s2 = 1.0 - smoothstep(0.72, 1.04, ellipseDist(lp.yz, vec2(-0.05, -0.09), vec2(0.04, 0.036)));
        float s3 = 1.0 - smoothstep(0.72, 1.04, ellipseDist(lp.yz, vec2(-0.24, -0.07), vec2(0.032, 0.03)));
        spot = clamp(s1 + s2 + s3, 0.0, 1.0);
      }
      return vec3(0.0, 0.0, spot);
    }

    return vec3(0.0, 0.0, 0.0);
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uLightDir);

    vec3 furSample = sampleFurTriplanar(vLocalPos, vLocalNormal, uTexScale);
    float strandHeight = furSample.r;
    float clump = furSample.g;
    float strandTint = furSample.b;

    vec3 markRaw = computePandaMark(vLocalPos);
    // Gentle feathered hair edge (clean & natural, NOT jagged speckles!)
    float edgeJitter = (clump - 0.5) * 0.055 + (strandHeight - 0.5) * 0.035;
    float whiteMask = (uMarkMode == 1 || uMarkMode == 2)
      ? smoothstep(0.42, 0.58, markRaw.x + edgeJitter * (0.35 + 0.65 * vHeight))
      : 0.0;

    // Outer shell plush strand alpha cutoff (retains visible soft fuzzy tips at silhouette!)
    if (vHeight > 0.005) {
      float taperThreshold = pow(vHeight, 1.15) * 0.82;
      float density = strandHeight * 0.82 + clump * 0.22;
      if (density < taperThreshold) {
        discard;
      }
    }

    // Velvety matte plush fur palette (no vinyl shine!)
    vec3 whiteCol = mix(uWhiteShade, uWhiteFur, 0.42 + 0.58 * vHeight);
    whiteCol = mix(whiteCol, vec3(0.95, 0.72, 0.76), markRaw.y * 0.28);

    vec3 darkCol = mix(uDarkFur * 0.82, uDarkTip, pow(vHeight, 0.85) * 0.72);
    darkCol *= (1.0 - markRaw.z * 0.36);

    vec3 albedo = mix(darkCol, whiteCol, whiteMask);
    albedo *= mix(0.88, 1.09, strandTint);

    // Soft root-to-tip self-shadowing (makes fur look deep & plush instead of flat!)
    float rootAO = mix(0.46, 1.04, pow(vHeight, 0.68));
    float localDownAO = smoothstep(-0.78, 0.4, N.y);
    float groundAO = smoothstep(-0.02, 0.45, vWorldPos.y);
    float ao = rootAO * mix(0.74, 1.0, localDownAO) * mix(0.78, 1.0, groundAO);

    // Very soft wrapped mammalian diffuse (matte plush wool, zero plastic hotspot!)
    float ndl = dot(N, L);
    float wrapDiff = pow(clamp((ndl + 0.58) / 1.58, 0.0, 1.0), 1.18);

    float hemiMix = N.y * 0.5 + 0.5;
    vec3 hemi = mix(uGroundColor, uSkyColor, hemiMix) * 0.68;

    // Soft backlit velvet rim halo (delicate cotton/plush glow, NOT glossy specular!)
    float ndv = max(dot(N, V), 0.0);
    float fresnel = pow(1.0 - ndv, 2.9);
    float rimMask = fresnel * (0.25 + 0.75 * vHeight);
    vec3 rimCol = mix(uRimColor, albedo * 1.35 + vec3(0.06), whiteMask * 0.5);

    // Extremely soft subtle subsurface scatter on backlit white fur tips
    float sss = pow(clamp(dot(V, -L), 0.0, 1.0), 3.0) * vHeight * (0.22 * whiteMask + 0.04);
    vec3 sssCol = vec3(1.0, 0.89, 0.79) * sss * uLightColor;

    // Matte velvet sheen ONLY (eliminated plastic specBand!)
    vec3 color =
      albedo * ao * (hemi + uLightColor * wrapDiff * 0.78) +
      rimCol * rimMask * uRimStrength * 0.68 +
      sssCol;

    color *= uExposure;

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createFurObject({
  geometry,
  sharedUniforms,
  shells = 12,
  furLength = 0.064,
  texScale = 4.2,
  markMode = 0,
  combDir = new THREE.Vector3(0, -1, 0),
  gravity = 0.24,
  whiteFur = '#f5eff6',
  whiteShade = '#cbc2d3',
  darkFur = '#1f2838',
  darkTip = '#303e56',
  castShadow = true,
  receiveShadow = true,
  renderOrderBase = 0,
}) {
  const group = new THREE.Group();
  const baseMats = [];

  for (let i = 0; i <= shells; i++) {
    const h = i / shells;
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uFurTex: sharedUniforms.uFurTex,
        uTime: sharedUniforms.uTime,
        uLightDir: sharedUniforms.uLightDir,
        uLightColor: sharedUniforms.uLightColor,
        uSkyColor: sharedUniforms.uSkyColor,
        uGroundColor: sharedUniforms.uGroundColor,
        uRimColor: sharedUniforms.uRimColor,
        uRimStrength: sharedUniforms.uRimStrength,
        uExposure: sharedUniforms.uExposure,
        uSway: sharedUniforms.uSway,
        uBreezeAmp: sharedUniforms.uBreezeAmp,
        uShellHeight: { value: h },
        uFurLength: { value: furLength },
        uTexScale: { value: texScale },
        uMarkMode: { value: markMode },
        uCombDir: { value: combDir.clone().normalize() },
        uGravity: { value: gravity },
        uWhiteFur: { value: new THREE.Color(whiteFur) },
        uWhiteShade: { value: new THREE.Color(whiteShade) },
        uDarkFur: { value: new THREE.Color(darkFur) },
        uDarkTip: { value: new THREE.Color(darkTip) },
      },
      vertexShader: FUR_VERTEX_SHADER,
      fragmentShader: FUR_FRAGMENT_SHADER,
      side: THREE.FrontSide,
      depthWrite: true,
      depthTest: true,
    });

    const mesh = new THREE.Mesh(geometry, mat);
    mesh.renderOrder = renderOrderBase + i;
    if (i === 0) {
      mesh.castShadow = castShadow;
      mesh.receiveShadow = receiveShadow;
      mesh.userData.isPandaCore = true;
    } else {
      mesh.userData.isFurShell = true;
    }
    group.add(mesh);
    baseMats.push(mat);
  }

  group.userData.furMaterials = baseMats;
  return group;
}
