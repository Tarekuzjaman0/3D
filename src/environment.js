import * as THREE from 'three';
import { createBambooLeafGeometry } from './bamboo.js';
import { createStudioEnvTexture } from './textures.js';

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Sky dome shader for rich studio cyclorama, forest mist, or golden-hour sunset.
 */
function createSkyDome() {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTopColor: { value: new THREE.Color('#f7eee2') },
      uMidColor: { value: new THREE.Color('#efe4d6') },
      uBottomColor: { value: new THREE.Color('#e1d2bf') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uBottomColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col = h > 0.0
          ? mix(uMidColor, uTopColor, smoothstep(0.0, 0.72, h))
          : mix(uMidColor, uBottomColor, smoothstep(0.0, -0.5, h));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(28, 32, 24), mat);
}

/**
 * Manages the three curated environments:
 * - studio  (warm cream photo backdrop — default!)
 * - forest  (misty sunlit bamboo sanctuary)
 * - sunset  (golden hour rim-lit twilight grove)
 */
export function createEnvironmentManager({ scene, renderer, sharedFurUniforms, textures }) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envMaps = {
    studio: createStudioEnvTexture(pmrem, 'studio'),
    forest: createStudioEnvTexture(pmrem, 'forest'),
    sunset: createStudioEnvTexture(pmrem, 'sunset'),
  };

  // Sky dome
  const skyDome = createSkyDome();
  scene.add(skyDome);

  // Lights
  const hemiLight = new THREE.HemisphereLight('#fff8f0', '#cbb8a3', 0.85);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#fff5e6', 1.85);
  keyLight.position.set(3.6, 5.8, 4.4);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 18;
  keyLight.shadow.camera.left = -3.4;
  keyLight.shadow.camera.right = 3.4;
  keyLight.shadow.camera.top = 3.8;
  keyLight.shadow.camera.bottom = -1.6;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.025;
  keyLight.shadow.radius = 3.8;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight('#dbe8fb', 0.65);
  fillLight.position.set(-4.2, 2.8, 2.6);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight('#fff3e0', 0.95);
  rimLight.position.set(-1.8, 3.6, -4.5);
  scene.add(rimLight);

  // --- Studio ground + soft oval shadow matching the photo ---
  const studioGroup = new THREE.Group();
  const studioFloorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#efe4d6'),
    roughness: 0.96,
    metalness: 0.0,
  });
  const studioFloor = new THREE.Mesh(new THREE.CircleGeometry(18, 64), studioFloorMat);
  studioFloor.rotation.x = -Math.PI / 2;
  studioFloor.receiveShadow = true;
  studioGroup.add(studioFloor);

  // Dedicated soft contact shadow oval directly beneath panda
  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 1.85), contactShadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.004, 0.04);
  studioGroup.add(contactShadow);
  scene.add(studioGroup);

  // --- Bamboo forest clearing (used in both forest & sunset moods!) ---
  const forestGroup = new THREE.Group();
  forestGroup.visible = false;

  const mossyFloorMat = new THREE.MeshStandardMaterial({
    map: textures.forestFloor,
    roughness: 0.94,
    metalness: 0.0,
  });
  const forestFloor = new THREE.Mesh(new THREE.CircleGeometry(20, 64), mossyFloorMat);
  forestFloor.rotation.x = -Math.PI / 2;
  forestFloor.receiveShadow = true;
  forestGroup.add(forestFloor);

  const forestContact = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.75), contactShadowMat.clone());
  forestContact.material.opacity = 0.65;
  forestContact.rotation.x = -Math.PI / 2;
  forestContact.position.set(0, 0.005, 0.04);
  forestGroup.add(forestContact);

  // Scatter subtle mossy stones & fallen bamboo leaves
  const rand = seededRand(2026);
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#5c6158', roughness: 0.92 });
  for (let i = 0; i < 14; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 1.6 + rand() * 3.4;
    const r = 0.1 + rand() * 0.22;
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), stoneMat);
    stone.scale.set(1.2, 0.45 + rand() * 0.2, 0.95);
    stone.position.set(Math.cos(ang) * dist, r * 0.18, Math.sin(ang) * dist);
    stone.rotation.set(rand() * 0.3, rand() * Math.PI, rand() * 0.2);
    stone.receiveShadow = true;
    stone.castShadow = false;
    forestGroup.add(stone);
  }

  const fallenLeafGeo = createBambooLeafGeometry(0.18, 0.05);
  fallenLeafGeo.rotateX(-Math.PI / 2);
  const fallenMat = new THREE.MeshStandardMaterial({
    color: '#6b823c',
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 42; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 0.9 + rand() * 3.8;
    const leaf = new THREE.Mesh(fallenLeafGeo, fallenMat);
    leaf.position.set(Math.cos(ang) * dist, 0.012, Math.sin(ang) * dist);
    leaf.rotation.y = rand() * Math.PI * 2;
    leaf.scale.setScalar(0.75 + rand() * 0.55);
    forestGroup.add(leaf);
  }

  // Towering swaying bamboo stalks surrounding the glade
  const bgBambooMat = new THREE.MeshPhysicalMaterial({
    map: textures.bamboo.map,
    bumpMap: textures.bamboo.bumpMap,
    bumpScale: 0.012,
    roughness: 0.45,
    clearcoat: 0.22,
  });
  const bgNodeMat = new THREE.MeshStandardMaterial({ color: '#316a2c', roughness: 0.55 });
  const bgLeafMat = new THREE.MeshStandardMaterial({
    map: textures.bambooLeaf,
    roughness: 0.55,
    side: THREE.DoubleSide,
  });
  const bgLeafGeo = createBambooLeafGeometry(0.38, 0.11);
  const bgStalks = [];

  for (let i = 0; i < 24; i++) {
    let ang = (i / 24) * Math.PI * 2 + (rand() - 0.5) * 0.18;
    const dist = 3.2 + rand() * 5.8;
    const x = Math.cos(ang) * dist;
    const z = Math.sin(ang) * dist;
    if (z > 1.8 && Math.abs(x) < 2.3) continue;

    const stalkPivot = new THREE.Group();
    stalkPivot.position.set(x, 0, z);
    const height = 6.5 + rand() * 5.0;
    const rad = 0.075 + rand() * 0.065;
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(rad * 0.72, rad, height, 8, 3),
      bgBambooMat
    );
    pole.position.y = height / 2;
    pole.castShadow = false;
    pole.receiveShadow = true;
    stalkPivot.add(pole);

    // Subtle node rings
    const ringGeo = new THREE.TorusGeometry(rad * 0.94, rad * 0.14, 6, 12);
    ringGeo.rotateX(Math.PI / 2);
    for (let y = 0.85; y < height - 0.6; y += 0.95 + rand() * 0.25) {
      const ring = new THREE.Mesh(ringGeo, bgNodeMat);
      ring.position.y = y;
      stalkPivot.add(ring);
    }

    // Lush overhead leaf sprigs
    for (let c = 0; c < 4; c++) {
      const ly = 1.8 + rand() * 2.6;
      const spray = new THREE.Group();
      spray.position.set(0, ly, 0);
      spray.rotation.y = rand() * Math.PI * 2;
      for (let l = 0; l < 3; l++) {
        const leaf = new THREE.Mesh(bgLeafGeo, bgLeafMat);
        leaf.rotation.set(0.65 + rand() * 0.45, l * 0.9, (rand() - 0.5) * 0.6);
        spray.add(leaf);
      }
      stalkPivot.add(spray);
    }

    const baseTiltX = (rand() - 0.5) * 0.08;
    const baseTiltZ = (rand() - 0.5) * 0.08;
    stalkPivot.rotation.set(baseTiltX, 0, baseTiltZ);
    stalkPivot.userData = { baseTiltX, baseTiltZ, phase: rand() * Math.PI * 2 };
    forestGroup.add(stalkPivot);
    bgStalks.push(stalkPivot);
  }
  scene.add(forestGroup);

  // Subtle floating dust / sunlit pollen motes
  const moteCount = 65;
  const motePositions = new Float32Array(moteCount * 3);
  const moteSpeeds = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3] = (Math.random() - 0.5) * 6.5;
    motePositions[i * 3 + 1] = 0.2 + Math.random() * 3.4;
    motePositions[i * 3 + 2] = (Math.random() - 0.5) * 5.2;
    moteSpeeds[i] = 0.25 + Math.random() * 0.45;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    color: new THREE.Color('#fff4d8'),
    size: 0.036,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  scene.add(motes);

  // Presets matching the exact Bengali environment switcher
  const presets = {
    white: {
      top: '#ffffff',
      mid: '#ffffff',
      bottom: '#f5f6f8',
      fogColor: '#ffffff',
      fogNear: 12,
      fogFar: 28,
      hemiSky: '#ffffff',
      hemiGround: '#e2dfd9',
      hemiInt: 0.92,
      keyColor: '#fff8ee',
      keyInt: 1.65,
      keyPos: [3.6, 5.8, 4.4],
      fillColor: '#e4eeff',
      fillInt: 0.65,
      rimColor: '#ffffff',
      rimInt: 0.72,
      furRimStrength: 0.45,
      furExposure: 1.02,
      moteOpacity: 0.0,
      moteColor: '#ffffff',
      showForest: false,
      showStudioFloor: false,
      transparent: false,
      bodyClass: 'theme-white',
    },
    transparent: {
      top: '#ffffff',
      mid: '#ffffff',
      bottom: '#ffffff',
      fogColor: '#ffffff',
      fogNear: 20,
      fogFar: 40,
      hemiSky: '#ffffff',
      hemiGround: '#dcd7d0',
      hemiInt: 0.94,
      keyColor: '#fff7ec',
      keyInt: 1.68,
      keyPos: [3.6, 5.8, 4.4],
      fillColor: '#e2ecff',
      fillInt: 0.65,
      rimColor: '#ffffff',
      rimInt: 0.78,
      furRimStrength: 0.48,
      furExposure: 1.02,
      moteOpacity: 0.0,
      moteColor: '#ffffff',
      showForest: false,
      showStudioFloor: false,
      transparent: true,
      bodyClass: 'theme-transparent',
    },
    studio: {
      top: '#f7eee2',
      mid: '#efe4d6',
      bottom: '#dfd0bc',
      fogColor: '#efe4d6',
      fogNear: 9,
      fogFar: 24,
      hemiSky: '#fffaf2',
      hemiGround: '#d0bc9f',
      hemiInt: 0.88,
      keyColor: '#fff4e4',
      keyInt: 1.72,
      keyPos: [3.6, 5.8, 4.4],
      fillColor: '#dce8fc',
      fillInt: 0.62,
      rimColor: '#fff5e4',
      rimInt: 0.85,
      furRimStrength: 0.56,
      furExposure: 1.0,
      moteOpacity: 0.25,
      moteColor: '#ffffff',
      showForest: false,
      showStudioFloor: true,
      transparent: false,
      bodyClass: 'theme-studio',
    },
    forest: {
      top: '#c4e0c8',
      mid: '#86ab85',
      bottom: '#324a2d',
      fogColor: '#7b9f7c',
      fogNear: 4.5,
      fogFar: 15.5,
      hemiSky: '#d4f0d8',
      hemiGround: '#2f4528',
      hemiInt: 0.92,
      keyColor: '#fff3cb',
      keyInt: 2.05,
      keyPos: [4.2, 6.2, 3.2],
      fillColor: '#8ec49e',
      fillInt: 0.55,
      rimColor: '#e2ffcf',
      rimInt: 1.25,
      furRimStrength: 0.72,
      furExposure: 1.02,
      moteOpacity: 0.68,
      moteColor: '#f7f3be',
      showForest: true,
      showStudioFloor: false,
      transparent: false,
      bodyClass: 'theme-forest',
    },
    sunset: {
      top: '#4e3557',
      mid: '#c97157',
      bottom: '#3c2426',
      fogColor: '#9c5a4d',
      fogNear: 4.2,
      fogFar: 15.0,
      hemiSky: '#f79f78',
      hemiGround: '#3d2224',
      hemiInt: 0.78,
      keyColor: '#ffba75',
      keyInt: 2.35,
      keyPos: [-4.6, 2.8, 3.1],
      fillColor: '#a783b8',
      fillInt: 0.58,
      rimColor: '#ffd48f',
      rimInt: 1.55,
      furRimStrength: 0.88,
      furExposure: 1.04,
      moteOpacity: 0.74,
      moteColor: '#ffd291',
      showForest: true,
      showStudioFloor: false,
      transparent: false,
      bodyClass: 'theme-sunset',
    },
  };

  let currentMode = 'studio';

  const applyEnvironment = (mode) => {
    const p = presets[mode] || presets.studio;
    currentMode = mode;

    skyDome.visible = !p.transparent;
    skyDome.material.uniforms.uTopColor.value.set(p.top);
    skyDome.material.uniforms.uMidColor.value.set(p.mid);
    skyDome.material.uniforms.uBottomColor.value.set(p.bottom);

    if (p.transparent) {
      scene.background = null;
      scene.fog = null;
      renderer.setClearAlpha(0);
    } else {
      scene.background = new THREE.Color(p.mid);
      scene.fog = new THREE.Fog(p.fogColor, p.fogNear, p.fogFar);
      renderer.setClearAlpha(1);
    }
    scene.environment = envMaps[mode] || envMaps.studio;

    hemiLight.color.set(p.hemiSky);
    hemiLight.groundColor.set(p.hemiGround);
    hemiLight.intensity = p.hemiInt;

    keyLight.color.set(p.keyColor);
    keyLight.intensity = p.keyInt;
    keyLight.position.set(...p.keyPos);

    fillLight.color.set(p.fillColor);
    fillLight.intensity = p.fillInt;

    rimLight.color.set(p.rimColor);
    rimLight.intensity = p.rimInt;

    studioGroup.visible = p.showStudioFloor || mode === 'white' || mode === 'transparent';
    studioFloor.visible = p.showStudioFloor;
    contactShadowMat.opacity = mode === 'transparent' ? 0.34 : mode === 'white' ? 0.28 : 0.56;
    forestGroup.visible = p.showForest;
    mossyFloorMat.color.set(p.showForest ? (mode === 'sunset' ? '#b38a72' : '#d2e2c8') : '#ffffff');

    moteMat.opacity = p.moteOpacity;
    moteMat.color.set(p.moteColor);

    sharedFurUniforms.uLightDir.value.copy(keyLight.position).normalize();
    sharedFurUniforms.uLightColor.value.set(p.keyColor);
    sharedFurUniforms.uSkyColor.value.set(p.hemiSky);
    sharedFurUniforms.uGroundColor.value.set(p.hemiGround);
    sharedFurUniforms.uRimColor.value.set(p.rimColor);
    sharedFurUniforms.uRimStrength.value = p.furRimStrength;
    sharedFurUniforms.uExposure.value = p.furExposure;

    document.body.classList.remove('theme-white', 'theme-transparent', 'theme-studio', 'theme-forest', 'theme-sunset');
    document.body.classList.add(p.bodyClass);
  };

  const update = (time, dt) => {
    // Gentle breeze sway on surrounding bamboo stalks
    if (forestGroup.visible) {
      for (const s of bgStalks) {
        const { baseTiltX, baseTiltZ, phase } = s.userData;
        s.rotation.x = baseTiltX + Math.sin(time * 0.72 + phase) * 0.022;
        s.rotation.z = baseTiltZ + Math.cos(time * 0.58 + phase * 1.3) * 0.026;
      }
    }

    // Drift floating dust/pollen motes gently upward
    const attr = moteGeo.attributes.position;
    for (let i = 0; i < moteCount; i++) {
      let y = attr.getY(i) + moteSpeeds[i] * dt * 0.14;
      let x = attr.getX(i) + Math.sin(time * 0.6 + i) * dt * 0.04;
      if (y > 3.6) y = 0.2;
      attr.setXYZ(i, x, y, attr.getZ(i));
    }
    attr.needsUpdate = true;
  };

  applyEnvironment('studio');

  return {
    applyEnvironment,
    update,
    getMode: () => currentMode,
  };
}
