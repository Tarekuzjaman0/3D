import * as THREE from 'three';
import { createFurObject } from './fur.js';
import { createHeldBamboo } from './bamboo.js';
import { createTrophyProp, createBookProp, createGlassesProp } from './props.js';

function createSculptedSphere(rx, ry, rz, segW = 36, segH = 26, deformFn = null) {
  const geo = new THREE.SphereGeometry(1, segW, segH);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i), pos.getY(i), pos.getZ(i));
    v.set(v.x * rx, v.y * ry, v.z * rz);
    if (deformFn) deformFn(v);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createLimbGeometry(length, rStart, rMid, rEnd, segs = 22, rings = 14, curveOffsetX = 0, curveOffsetZ = 0) {
  const geo = new THREE.CapsuleGeometry(1, 1, rings, segs);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i), pos.getY(i), pos.getZ(i));
    const t = THREE.MathUtils.clamp((1.5 - v.y) / 3.0, 0, 1);
    const inv = 1 - t;
    const rad = inv * inv * rStart + 2 * inv * t * rMid + t * t * rEnd;

    const endDist = Math.abs(v.y) - 0.5;
    let ny = -t * length;
    let scaleH = rad;
    if (endDist > 0) {
      const cap = Math.sqrt(Math.max(0, 1 - endDist * endDist));
      scaleH = rad * cap;
      ny = v.y > 0 ? endDist * rStart * 0.92 : -length - endDist * rEnd * 0.92;
    }

    const angle = Math.atan2(v.z, v.x);
    const bendX = Math.sin(t * Math.PI) * curveOffsetX;
    const bendZ = Math.sin(t * Math.PI) * curveOffsetZ;
    pos.setXYZ(i, Math.cos(angle) * scaleH + bendX, ny, Math.sin(angle) * scaleH + bendZ);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the upgraded high-quality lifelike 3D Panda character rig:
 * - Matte fluffy shell fur (no plastic shine!)
 * - Crisp rich burgundy eyes seated deeply inside sockets (zero milky washout!)
 * - Eyebrows hugging curved forehead surface (zero floating gap!)
 * - Open happy smile cleanly outside muzzle fur with visible white fangs & tucked coral tongue!
 * - Waving right paw showing big central pink palm pad + 3 pink toe beans straight toward camera!
 * - Left paw clearly gripping bamboo stalk positioned in front of belly (zero detached leaves!)
 */
export function createPandaRig({ sharedFurUniforms, textures }) {
  const root = new THREE.Group();
  root.name = 'pandaRoot';

  const interactiveMeshes = [];
  const allFurMaterials = [];
  const registerFur = (furObj) => {
    allFurMaterials.push(...furObj.userData.furMaterials);
    furObj.traverse((c) => {
      if (c.userData.isPandaCore) interactiveMeshes.push(c);
    });
    return furObj;
  };

  // Shared non-fur PBR materials
  const pinkPadMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#e381ac'),
    roughness: 0.48,
    metalness: 0.0,
    bumpMap: textures.pebbleBump,
    bumpScale: 0.004,
    sheen: 0.45,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color('#ffc4dc'),
    clearcoat: 0.14,
    clearcoatRoughness: 0.52,
  });

  const innerEarMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#db7aa4'),
    roughness: 0.72,
    sheen: 0.75,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color('#ffc4dc'),
  });

  const noseMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#1c222f'),
    roughness: 0.18,
    metalness: 0.02,
    bumpMap: textures.pebbleBump,
    bumpScale: 0.005,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
    reflectivity: 0.8,
  });

  const mouthInnerMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#3a0d12'),
    roughness: 0.72,
    side: THREE.DoubleSide,
  });

  const lipMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1a202c'),
    roughness: 0.62,
  });

  const tongueMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d94134'),
    roughness: 0.3,
    clearcoat: 0.58,
    clearcoatRoughness: 0.25,
    sheen: 0.25,
    sheenColor: new THREE.Color('#ff8e7a'),
  });

  const toothMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#fffaf2'),
    roughness: 0.16,
    clearcoat: 0.62,
    clearcoatRoughness: 0.16,
  });

  // Single ultra-crisp glossy iris eyeball (NO milky cornea veil washing out burgundy color!)
  const irisMat = new THREE.MeshPhysicalMaterial({
    map: textures.eyeIris,
    roughness: 0.08,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 0.38,
  });

  // Matte velvety dark eyelid material matching eye patch fur seamlessly
  const lidMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1e2636'),
    roughness: 0.95,
    metalness: 0.0,
  });

  // --- HIERARCHY ---
  const hipsPivot = new THREE.Group();
  hipsPivot.position.set(0, 0.72, 0);
  root.add(hipsPivot);

  // --- TORSO ---
  const torsoGeo = createSculptedSphere(0.55, 0.58, 0.48, 38, 28, (v) => {
    const ny = v.y / 0.58;
    const pear = 1.0 + THREE.MathUtils.clamp(-ny * 0.22, -0.14, 0.19);
    v.x *= pear;
    v.z *= pear * (v.z > 0 ? 1.08 : 0.96);
    if (v.z > 0) {
      const bellyFactor = Math.exp(-Math.pow((ny + 0.22) * 1.9, 2)) * Math.exp(-Math.pow(v.x / 0.48, 2));
      v.z += bellyFactor * 0.11;
    }
    if (v.z < 0 && ny < 0) {
      v.z -= Math.exp(-Math.pow((ny + 0.35) * 1.7, 2)) * 0.05;
    }
    if (ny > 0.65) {
      v.y -= Math.pow((ny - 0.65) / 0.35, 2) * 0.06;
    }
  });

  const torsoFur = registerFur(
    createFurObject({
      geometry: torsoGeo,
      sharedUniforms: sharedFurUniforms,
      shells: 12,
      furLength: 0.072,
      texScale: 4.0,
      markMode: 2,
      combDir: new THREE.Vector3(0, -1, -0.12),
      gravity: 0.28,
      renderOrderBase: 10,
    })
  );
  torsoFur.position.set(0, 0.14, 0);
  hipsPivot.add(torsoFur);

  // Stubby fluffy tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, -0.1, -0.5);
  hipsPivot.add(tailPivot);

  const tailFur = registerFur(
    createFurObject({
      geometry: createSculptedSphere(0.115, 0.112, 0.115, 18, 14),
      sharedUniforms: sharedFurUniforms,
      shells: 9,
      furLength: 0.062,
      texScale: 5.8,
      markMode: 0,
      combDir: new THREE.Vector3(0, -0.5, -1),
      renderOrderBase: 5,
    })
  );
  tailPivot.add(tailFur);

  // --- NECK + HEAD ---
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.64, 0.08);
  hipsPivot.add(neckPivot);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.35, 0.05);
  neckPivot.add(headPivot);

  const headGeo = createSculptedSphere(0.56, 0.48, 0.47, 42, 30, (v) => {
    const ny = v.y / 0.48;
    const cheek = Math.exp(-Math.pow((ny + 0.18) * 1.85, 2));
    v.x *= 1.0 + cheek * 0.115;
    if (ny < -0.55) {
      v.y += Math.pow((-0.55 - ny) / 0.45, 2) * 0.045;
    }
    if (v.z > 0.12) {
      const muzzle = Math.exp(-Math.pow(v.x / 0.24, 2)) * Math.exp(-Math.pow((v.y + 0.13) / 0.21, 2));
      v.z += muzzle * 0.058;
    }
    // Deeper clean eye socket recess so glossy eyes sit naturally INSIDE the head (no bulging!)
    if (v.z > 0.18) {
      const symX = Math.abs(v.x) - 0.205;
      const dy = v.y - 0.048;
      const socket = Math.exp(-(symX * symX + dy * dy) / 0.022);
      v.z -= socket * 0.058;
    }
  });

  const headFur = registerFur(
    createFurObject({
      geometry: headGeo,
      sharedUniforms: sharedFurUniforms,
      shells: 13,
      furLength: 0.068,
      texScale: 4.3,
      markMode: 1,
      combDir: new THREE.Vector3(0, -0.85, -0.22),
      gravity: 0.22,
      renderOrderBase: 40,
    })
  );
  headPivot.add(headFur);

  // --- EARS ---
  const createEar = (side) => {
    const earPivot = new THREE.Group();
    earPivot.position.set(side * 0.43, 0.355, -0.02);
    earPivot.rotation.set(-0.08, side * -0.18, side * -0.34);

    const outerGeo = createSculptedSphere(0.145, 0.142, 0.095, 20, 14, (v) => {
      if (v.z > 0) v.z *= 0.72;
    });
    const outerFur = registerFur(
      createFurObject({
        geometry: outerGeo,
        sharedUniforms: sharedFurUniforms,
        shells: 9,
        furLength: 0.052,
        texScale: 6.2,
        markMode: 0,
        combDir: new THREE.Vector3(side * 0.4, 0.6, -0.4),
        gravity: 0.1,
        renderOrderBase: 60,
      })
    );
    earPivot.add(outerFur);

    const innerGeo = new THREE.SphereGeometry(0.088, 18, 14);
    innerGeo.scale(0.95, 0.92, 0.32);
    const innerPad = new THREE.Mesh(innerGeo, innerEarMat);
    // Seated cleanly forward outside the dark outer ear fur shells!
    innerPad.position.set(0, -0.008, 0.108);
    earPivot.add(innerPad);

    return earPivot;
  };

  const earR = createEar(-1);
  const earL = createEar(1);
  headPivot.add(earR, earL);

  // --- EYES (Planar-UV curved glossy dome so burgundy iris, pupil & catchlights stay 100% razor-sharp!) ---
  const createEye = (side) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.205, 0.052, 0.398);
    eyeGroup.rotation.set(0, side * 0.14, 0);

    const ballPivot = new THREE.Group();
    eyeGroup.add(ballPivot);

    const eyeRadius = 0.122;
    // Build a smooth front-facing convex eye dome with distortion-free planar (X,Y)->(U,V) mapping!
    const domeGeo = new THREE.SphereGeometry(eyeRadius, 28, 22, 0, Math.PI * 2, 0, Math.PI * 0.56);
    domeGeo.rotateX(Math.PI / 2);
    const dPos = domeGeo.attributes.position;
    const dUv = domeGeo.attributes.uv;
    for (let i = 0; i < dPos.count; i++) {
      const x = dPos.getX(i);
      const y = dPos.getY(i);
      const u = THREE.MathUtils.clamp(0.5 + x / (eyeRadius * 2.02), 0, 1);
      const v = THREE.MathUtils.clamp(0.5 + y / (eyeRadius * 2.02), 0, 1);
      dUv.setXY(i, u, v);
    }
    dUv.needsUpdate = true;
    const eyeBall = new THREE.Mesh(domeGeo, irisMat);
    // Pull dome slightly flat along Z so side profile stays recessed & natural
    eyeBall.scale.set(1.0, 1.04, 0.62);
    ballPivot.add(eyeBall);

    // Subtle dark eyelid spheres wrapping snugly (opened WIDE by default!)
    const upperLidPivot = new THREE.Group();
    const upperLidGeo = new THREE.SphereGeometry(
      eyeRadius * 1.06,
      24,
      12,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.52
    );
    upperLidPivot.scale.set(1.02, 1.06, 0.68);
    upperLidPivot.add(new THREE.Mesh(upperLidGeo, lidMat));
    upperLidPivot.rotation.x = -1.52;
    eyeGroup.add(upperLidPivot);

    const lowerLidPivot = new THREE.Group();
    const lowerLidGeo = new THREE.SphereGeometry(
      eyeRadius * 1.054,
      24,
      12,
      0,
      Math.PI * 2,
      Math.PI * 0.5,
      Math.PI * 0.5
    );
    lowerLidPivot.scale.set(1.02, 1.06, 0.68);
    lowerLidPivot.add(new THREE.Mesh(lowerLidGeo, lidMat));
    lowerLidPivot.rotation.x = 1.48;
    eyeGroup.add(lowerLidPivot);

    return { eyeGroup, ballPivot, upperLidPivot, lowerLidPivot };
  };

  const eyeR = createEye(-1);
  const eyeL = createEye(1);
  headPivot.add(eyeR.eyeGroup, eyeL.eyeGroup);

  // --- EYEBROWS (hugging curved forehead & clear of white outer fur shells — ZERO speckles or floating gap!) ---
  const createBrow = (side) => {
    const browPivot = new THREE.Group();
    browPivot.position.set(side * 0.165, 0.278, 0.405);
    browPivot.rotation.set(-0.52, side * 0.24, side * -0.14);

    // Deep oval bean embedded INTO head while extending cleanly past white hair tips
    const browGeo = createSculptedSphere(0.068, 0.033, 0.06, 16, 12);
    const browMesh = new THREE.Mesh(browGeo, lidMat);
    browPivot.add(browMesh);
    browPivot.userData.basePos = browPivot.position.clone();
    browPivot.userData.baseRotZ = browPivot.rotation.z;
    return browPivot;
  };

  const browR = createBrow(-1);
  const browL = createBrow(1);
  headPivot.add(browR, browL);

  // --- WET SCULPTED NOSE ---
  const noseGroup = new THREE.Group();
  noseGroup.position.set(0, -0.056, 0.556);
  const noseGeo = createSculptedSphere(0.088, 0.048, 0.058, 22, 16, (v) => {
    const ny = v.y / 0.048;
    const taper = THREE.MathUtils.clamp(0.76 + ny * 0.34, 0.42, 1.12);
    v.x *= taper;
    if (ny > 0.3) v.y *= 0.9;
  });
  const noseMesh = new THREE.Mesh(noseGeo, noseMat);
  noseMesh.castShadow = true;
  noseGroup.add(noseMesh);

  const nostrilMat = new THREE.MeshStandardMaterial({ color: '#090b10', roughness: 0.55 });
  [-1, 1].forEach((side) => {
    const nGeo = new THREE.SphereGeometry(0.014, 10, 8);
    nGeo.scale(1.15, 0.68, 0.6);
    const n = new THREE.Mesh(nGeo, nostrilMat);
    n.position.set(side * 0.036, -0.008, 0.048);
    n.rotation.z = side * -0.45;
    noseGroup.add(n);
  });

  // Philtrum line connecting nose cleanly down into smile rim
  const philtrumGeo = new THREE.CapsuleGeometry(0.01, 0.062, 6, 8);
  const philtrum = new THREE.Mesh(philtrumGeo, lipMat);
  philtrum.position.set(0, -0.05, 0.0);
  philtrum.rotation.x = 0.14;
  noseGroup.add(philtrum);

  headPivot.add(noseGroup);

  // --- OPEN HAPPY SMILE + CRISP WHITE FANGS + TUCKED CORAL TONGUE (100% clear of fur shells!) ---
  const mouthPivot = new THREE.Group();
  mouthPivot.position.set(0, -0.158, 0.552);
  mouthPivot.rotation.x = 0.12;
  headPivot.add(mouthPivot);

  const mouthShape = new THREE.Shape();
  mouthShape.moveTo(-0.154, 0.042);
  mouthShape.quadraticCurveTo(0, -0.004, 0.154, 0.042);
  mouthShape.quadraticCurveTo(0.128, -0.132, 0, -0.142);
  mouthShape.quadraticCurveTo(-0.128, -0.132, -0.154, 0.042);

  const mouthInteriorGeo = new THREE.ExtrudeGeometry(mouthShape, {
    depth: 0.075,
    bevelEnabled: true,
    bevelSize: 0.007,
    bevelThickness: 0.008,
    bevelSegments: 2,
    curveSegments: 16,
  });
  const mPos = mouthInteriorGeo.attributes.position;
  for (let i = 0; i < mPos.count; i++) {
    const mx = mPos.getX(i);
    const mz = mPos.getZ(i);
    mPos.setZ(i, mz - mx * mx * 1.15 - 0.058);
  }
  mouthInteriorGeo.computeVertexNormals();
  mouthPivot.add(new THREE.Mesh(mouthInteriorGeo, mouthInnerMat));

  // Crisp upper smile lip rim curve
  const upperLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.165, 0.048, -0.002),
    new THREE.Vector3(-0.082, 0.022, 0.024),
    new THREE.Vector3(0, 0.018, 0.032),
    new THREE.Vector3(0.082, 0.022, 0.024),
    new THREE.Vector3(0.165, 0.048, -0.002),
  ]);
  mouthPivot.add(new THREE.Mesh(new THREE.TubeGeometry(upperLipCurve, 22, 0.013, 8, false), lipMat));

  const lowerLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.156, 0.038, -0.002),
    new THREE.Vector3(-0.095, -0.1, 0.016),
    new THREE.Vector3(0, -0.14, 0.026),
    new THREE.Vector3(0.095, -0.1, 0.016),
    new THREE.Vector3(0.156, 0.038, -0.002),
  ]);
  mouthPivot.add(new THREE.Mesh(new THREE.TubeGeometry(lowerLipCurve, 22, 0.0095, 6, false), lipMat));

  // Two cute bright pearl-white upper side fangs cleanly in front of dark mouth cavity!
  [-1, 1].forEach((side) => {
    const toothGeo = new THREE.ConeGeometry(0.026, 0.048, 12);
    toothGeo.rotateX(Math.PI);
    const tooth = new THREE.Mesh(toothGeo, toothMat);
    tooth.position.set(side * 0.078, -0.002, 0.026);
    tooth.rotation.z = side * 0.14;
    tooth.scale.set(1.0, 0.95, 0.55);
    mouthPivot.add(tooth);
  });

  // Soft glossy coral-red tongue resting cleanly inside lower smile
  const tonguePivot = new THREE.Group();
  tonguePivot.position.set(0, -0.095, 0.018);
  const tongueGeo = createSculptedSphere(0.09, 0.046, 0.024, 18, 12);
  const tongue = new THREE.Mesh(tongueGeo, tongueMat);
  tongue.position.set(0, 0.012, 0.012);
  tonguePivot.add(tongue);
  mouthPivot.add(tonguePivot);

  // --- SAD / CRYING MOUTH (for worried & cry reactions — clean inverted arch!) ---
  const sadMouthPivot = new THREE.Group();
  sadMouthPivot.position.set(0, -0.185, 0.548);
  sadMouthPivot.rotation.x = 0.1;
  sadMouthPivot.visible = false;
  headPivot.add(sadMouthPivot);

  const sadShape = new THREE.Shape();
  sadShape.moveTo(-0.125, -0.078);
  sadShape.quadraticCurveTo(0, 0.055, 0.125, -0.078);
  sadShape.quadraticCurveTo(0, -0.018, -0.125, -0.078);
  const sadGeo = new THREE.ExtrudeGeometry(sadShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelSize: 0.006,
    bevelThickness: 0.008,
    bevelSegments: 2,
    curveSegments: 16,
  });
  const sPos = sadGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const mx = sPos.getX(i);
    const mz = sPos.getZ(i);
    sPos.setZ(i, mz - mx * mx * 1.1 - 0.042);
  }
  sadGeo.computeVertexNormals();
  sadMouthPivot.add(new THREE.Mesh(sadGeo, mouthInnerMat));

  const sadLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.132, -0.082, 0.004),
    new THREE.Vector3(-0.068, 0.006, 0.022),
    new THREE.Vector3(0, 0.026, 0.028),
    new THREE.Vector3(0.068, 0.006, 0.022),
    new THREE.Vector3(0.132, -0.082, 0.004),
  ]);
  sadMouthPivot.add(new THREE.Mesh(new THREE.TubeGeometry(sadLipCurve, 22, 0.013, 8, false), lipMat));

  const sadTongue = new THREE.Mesh(createSculptedSphere(0.068, 0.03, 0.02, 14, 10), tongueMat);
  sadTongue.position.set(0, -0.032, 0.016);
  sadMouthPivot.add(sadTongue);

  // --- NEUTRAL CUTE "ω" MOUTH (for study & average encouraging reactions!) ---
  const neutralMouthPivot = new THREE.Group();
  neutralMouthPivot.position.set(0, -0.155, 0.562);
  neutralMouthPivot.visible = false;
  headPivot.add(neutralMouthPivot);

  [-1, 1].forEach((side) => {
    const wCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.015, 0.016),
      new THREE.Vector3(side * 0.048, -0.022, 0.012),
      new THREE.Vector3(side * 0.105, 0.016, -0.004),
    ]);
    neutralMouthPivot.add(new THREE.Mesh(new THREE.TubeGeometry(wCurve, 14, 0.012, 8, false), lipMat));
  });

  // --- ROSY CHEEK BLUSH (glows gently in love / excellent / legend!) ---
  const blushMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ff84a5'),
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const blushGroup = new THREE.Group();
  headPivot.add(blushGroup);
  [-1, 1].forEach((side) => {
    const bGeo = new THREE.CircleGeometry(0.078, 20);
    bGeo.scale(1.25, 0.72, 1);
    const blush = new THREE.Mesh(bGeo, blushMat);
    blush.position.set(side * 0.35, -0.095, 0.448);
    blush.rotation.set(0.18, side * 0.56, side * -0.12);
    blushGroup.add(blush);
  });

  // --- ROUND GOLD SCHOLAR GLASSES (for Study mode!) ---
  const glassesProp = createGlassesProp();
  glassesProp.position.set(0, 0.008, 0.515);
  glassesProp.visible = false;
  headPivot.add(glassesProp);

  // --- RIGHT ARM (viewer's LEFT: pure smooth pink palm pad + 3 toe beans!) ---
  const shoulderR = new THREE.Group();
  shoulderR.position.set(-0.44, 0.42, 0.06);
  hipsPivot.add(shoulderR);

  shoulderR.add(
    registerFur(
      createFurObject({
        geometry: createSculptedSphere(0.195, 0.19, 0.185, 18, 14),
        sharedUniforms: sharedFurUniforms,
        shells: 9,
        furLength: 0.056,
        texScale: 5.0,
        markMode: 0,
        renderOrderBase: 24,
      })
    )
  );

  shoulderR.add(
    registerFur(
      createFurObject({
        geometry: createLimbGeometry(0.41, 0.185, 0.165, 0.148, 22, 12, -0.03, 0.02),
        sharedUniforms: sharedFurUniforms,
        shells: 10,
        furLength: 0.058,
        texScale: 4.8,
        markMode: 0,
        combDir: new THREE.Vector3(-0.3, -1, 0),
        renderOrderBase: 26,
      })
    )
  );

  const elbowR = new THREE.Group();
  elbowR.position.set(-0.02, -0.35, 0.02);
  shoulderR.add(elbowR);

  elbowR.add(
    registerFur(
      createFurObject({
        geometry: createSculptedSphere(0.156, 0.156, 0.156, 16, 12),
        sharedUniforms: sharedFurUniforms,
        shells: 8,
        furLength: 0.052,
        texScale: 5.2,
        markMode: 0,
        renderOrderBase: 29,
      })
    )
  );

  elbowR.add(
    registerFur(
      createFurObject({
        geometry: createLimbGeometry(0.35, 0.148, 0.152, 0.155, 22, 12, 0, 0.02),
        sharedUniforms: sharedFurUniforms,
        shells: 10,
        furLength: 0.056,
        texScale: 5.0,
        markMode: 0,
        renderOrderBase: 31,
      })
    )
  );

  const pawR = new THREE.Group();
  pawR.position.set(0, -0.34, 0.02);
  elbowR.add(pawR);

  pawR.add(
    registerFur(
      createFurObject({
        geometry: createSculptedSphere(0.172, 0.172, 0.132, 22, 16),
        sharedUniforms: sharedFurUniforms,
        shells: 9,
        furLength: 0.044,
        texScale: 5.8,
        markMode: 0,
        renderOrderBase: 34,
      })
    )
  );

  // Reusable clean pink palm pad builder for both paws!
  const addPalmPads = (targetPaw) => {
    const palmMatGroup = new THREE.Group();
    palmMatGroup.position.set(0, 0.008, 0.164);
    targetPaw.add(palmMatGroup);

    const mainPad = new THREE.Mesh(createSculptedSphere(0.088, 0.072, 0.036, 18, 12), pinkPadMat);
    mainPad.position.set(0, 0.022, 0);
    palmMatGroup.add(mainPad);

    const beanSpecs = [
      { x: -0.074, y: -0.076, r: 0.035, rz: 0.35 },
      { x: 0.0, y: -0.098, r: 0.039, rz: 0 },
      { x: 0.074, y: -0.076, r: 0.035, rz: -0.35 },
    ];
    beanSpecs.forEach(({ x, y, r, rz }) => {
      const bGeo = createSculptedSphere(r, r * 1.12, r * 0.56, 14, 10);
      const bean = new THREE.Mesh(bGeo, pinkPadMat);
      bean.position.set(x, y, -0.006);
      bean.rotation.z = rz;
      palmMatGroup.add(bean);
    });
    return palmMatGroup;
  };

  addPalmPads(pawR);

  // Golden Trophy anchored cleanly upright in right hand (shown in 'legend'!)
  const trophyPivot = new THREE.Group();
  trophyPivot.position.set(0, -0.1, 0.06);
  trophyPivot.rotation.set(0, 0, Math.PI);
  const trophyProp = createTrophyProp();
  trophyPivot.add(trophyProp);
  trophyPivot.visible = false;
  pawR.add(trophyPivot);

  // --- LEFT ARM (viewer's RIGHT: draped gently with 3 subtle dark spots + pink palm pads!) ---
  const shoulderL = new THREE.Group();
  shoulderL.position.set(0.44, 0.42, 0.1);
  hipsPivot.add(shoulderL);

  shoulderL.add(
    registerFur(
      createFurObject({
        geometry: createSculptedSphere(0.198, 0.192, 0.188, 18, 14),
        sharedUniforms: sharedFurUniforms,
        shells: 9,
        furLength: 0.056,
        texScale: 5.0,
        markMode: 0,
        renderOrderBase: 24,
      })
    )
  );

  shoulderL.add(
    registerFur(
      createFurObject({
        geometry: createLimbGeometry(0.42, 0.19, 0.18, 0.156, 22, 12, 0.05, 0.03),
        sharedUniforms: sharedFurUniforms,
        shells: 10,
        furLength: 0.058,
        texScale: 4.8,
        markMode: 3,
        combDir: new THREE.Vector3(0.25, -1, 0),
        renderOrderBase: 26,
      })
    )
  );

  const elbowL = new THREE.Group();
  elbowL.position.set(0.02, -0.38, 0.05);
  shoulderL.add(elbowL);

  elbowL.add(
    registerFur(
      createFurObject({
        geometry: createSculptedSphere(0.158, 0.158, 0.158, 16, 12),
        sharedUniforms: sharedFurUniforms,
        shells: 8,
        furLength: 0.052,
        texScale: 5.2,
        markMode: 0,
        renderOrderBase: 29,
      })
    )
  );

  elbowL.add(
    registerFur(
      createFurObject({
        geometry: createLimbGeometry(0.32, 0.155, 0.148, 0.135, 22, 12, -0.02, 0.05),
        sharedUniforms: sharedFurUniforms,
        shells: 10,
        furLength: 0.054,
        texScale: 5.2,
        markMode: 0,
        renderOrderBase: 31,
      })
    )
  );

  const pawL = new THREE.Group();
  pawL.position.set(-0.01, -0.29, 0.11);
  elbowL.add(pawL);

  pawL.add(
    registerFur(
      createFurObject({
        geometry: createSculptedSphere(0.152, 0.152, 0.13, 20, 14),
        sharedUniforms: sharedFurUniforms,
        shells: 9,
        furLength: 0.044,
        texScale: 5.8,
        markMode: 0,
        renderOrderBase: 34,
      })
    )
  );

  // Cute matching pink pads on left paw too (visible when clapping / crying / cheering!)
  const palmL = addPalmPads(pawL);
  palmL.scale.setScalar(0.9);

  // Cute wrapped panda thumb/paw fold visually cradling the bamboo stalk (shown only with bamboo!)
  const gripCurl = new THREE.Mesh(
    createSculptedSphere(0.088, 0.048, 0.058, 14, 10),
    lidMat
  );
  gripCurl.position.set(-0.02, -0.015, 0.21);
  gripCurl.rotation.x = 0.45;
  gripCurl.visible = false;
  pawL.add(gripCurl);

  // Bamboo prop (hidden by default so reaction stickers stay clean; shown in 'bamboo' mood!)
  const bambooPivot = new THREE.Group();
  bambooPivot.position.set(-0.04, -0.035, 0.215);
  bambooPivot.rotation.set(0.08, 0.12, 0.34);
  bambooPivot.visible = false;
  const heldBamboo = createHeldBamboo(textures.bamboo, textures.bambooLeaf);
  bambooPivot.add(heldBamboo);
  pawL.add(bambooPivot);

  // Open Textbook prop anchored cleanly on torso front (shown in 'study' & 'average'!)
  const bookPivot = new THREE.Group();
  bookPivot.position.set(0, 0.14, 0.72);
  bookPivot.rotation.set(0.45, 0, 0);
  bookPivot.visible = false;
  const bookProp = createBookProp();
  bookPivot.add(bookProp);
  hipsPivot.add(bookPivot);

  // --- LEGS & BROAD PLANTED FEET ---
  const createLeg = (side) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.28, 0.56, 0.0);
    root.add(legPivot);

    legPivot.add(
      registerFur(
        createFurObject({
          geometry: createLimbGeometry(0.46, 0.235, 0.225, 0.18, 22, 12, side * 0.045, 0.04),
          sharedUniforms: sharedFurUniforms,
          shells: 10,
          furLength: 0.062,
          texScale: 4.8,
          markMode: 0,
          combDir: new THREE.Vector3(0, -1, 0),
          gravity: 0.24,
          renderOrderBase: 14,
        })
      )
    );

    const footPivot = new THREE.Group();
    footPivot.position.set(side * 0.02, -0.45, 0.09);
    footPivot.rotation.y = side * 0.26;
    legPivot.add(footPivot);

    const footGeo = createSculptedSphere(0.165, 0.118, 0.275, 22, 14, (v) => {
      if (v.y < -0.045) {
        v.y = -0.088 + (v.y + 0.045) * 0.18;
      }
      if (v.z > 0) {
        v.x *= 1.0 + (v.z / 0.275) * 0.14;
      }
    });
    footPivot.add(
      registerFur(
        createFurObject({
          geometry: footGeo,
          sharedUniforms: sharedFurUniforms,
          shells: 9,
          furLength: 0.048,
          texScale: 5.5,
          markMode: 0,
          combDir: new THREE.Vector3(0, -0.35, 0.65),
          gravity: 0.14,
          renderOrderBase: 18,
        })
      )
    );

    const soleMat = new THREE.MeshStandardMaterial({ color: '#141922', roughness: 0.85 });
    const soleGeo = new THREE.CylinderGeometry(0.125, 0.13, 0.02, 16);
    soleGeo.scale(1.0, 1.0, 1.5);
    const sole = new THREE.Mesh(soleGeo, soleMat);
    sole.position.set(0, -0.088, 0.02);
    footPivot.add(sole);

    return { legPivot, footPivot };
  };

  const legR = createLeg(-1);
  const legL = createLeg(1);

  // Welcoming default pose mirroring photo!
  shoulderR.rotation.set(-0.22, 0.06, -1.05);
  elbowR.rotation.set(-0.12, 0.04, -1.05);
  pawR.rotation.set(0.0, 0.0, 0.08);

  shoulderL.rotation.set(-0.46, -0.14, 0.22);
  elbowL.rotation.set(-0.48, 0.06, -0.44);
  pawL.rotation.set(0.05, 0.16, -0.18);

  hipsPivot.rotation.y = -0.1;
  headPivot.rotation.set(0.03, 0.1, 0.05);

  return {
    root,
    interactiveMeshes,
    furMaterials: allFurMaterials,
    heldBamboo,
    joints: {
      hipsPivot,
      torsoFur,
      tailPivot,
      neckPivot,
      headPivot,
      earR,
      earL,
      eyeR,
      eyeL,
      browR,
      browL,
      mouthPivot,
      sadMouthPivot,
      neutralMouthPivot,
      blushMat,
      glassesProp,
      tonguePivot,
      noseGroup,
      shoulderR,
      elbowR,
      pawR,
      trophyPivot,
      shoulderL,
      elbowL,
      pawL,
      palmL,
      gripCurl,
      bambooPivot,
      bookPivot,
      legR,
      legL,
    },
  };
}
