import * as THREE from 'three';

function createGarmentShell(rx, ry, rz, yMin = -0.35, yMax = 0.54, flare = 0.0, segW = 36, segH = 24) {
  const geo = new THREE.SphereGeometry(1, segW, segH);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i), pos.getY(i), pos.getZ(i));
    let y = v.y * ry;
    // Clamp gently into cozy garment tube silhouette
    const t = THREE.MathUtils.clamp((v.y + 1) * 0.5, 0, 1);
    const pear = 1.0 + THREE.MathUtils.clamp(-v.y * 0.2, -0.1, 0.19) + (1 - t) * flare;

    let x = v.x * rx * pear;
    let z = v.z * rz * pear * (v.z > 0 ? 1.1 : 0.98);
    if (v.z > 0) {
      const bellyFactor = Math.exp(-Math.pow((v.y + 0.22) * 1.9, 2)) * Math.exp(-Math.pow(v.x / 0.88, 2));
      z += bellyFactor * 0.115;
    }

    // Pull bottom/top hems gracefully inward instead of leaving ragged cuts
    if (y < yMin) {
      const diff = yMin - y;
      y = yMin - Math.min(diff * 0.08, 0.02);
      x *= 0.96;
      z *= 0.96;
    }
    if (y > yMax) {
      const diff = y - yMax;
      y = yMax + Math.min(diff * 0.05, 0.015);
      x *= 0.82;
      z *= 0.82;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createSleeveTube(length, rTop, rBot, curveX = 0, curveZ = 0) {
  const geo = new THREE.CylinderGeometry(rTop, rBot, length, 24, 10, true);
  geo.translate(0, -length * 0.5, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp(-y / length, 0, 1);
    const puff = 1.0 + Math.sin(t * Math.PI) * 0.1;
    // Slight cloth wrinkle ripple
    const fold = 1.0 + Math.sin(t * Math.PI * 3.0) * 0.028;
    pos.setXYZ(i, x * puff * fold + Math.sin(t * Math.PI) * curveX, y, z * puff * fold + Math.sin(t * Math.PI) * curveZ);
  }
  geo.computeVertexNormals();
  return geo;
}

function makeStarMesh(outerR = 0.08, innerR = 0.036, mat) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(a) * r;
    const py = -Math.sin(a) * r;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.014, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 });
  geo.center();
  return new THREE.Mesh(geo, mat);
}

/**
 * Complete A-to-Z 3D Panda Wardrobe & Accessories Engine!
 * Builds 6 rich tailored outfits (with full torso + shoulder + upper/lower sleeves + cuffs!)
 * and 5 toggleable mix-and-match accessories, plus dynamic color tinting & secondary spring motion!
 */
export function createPandaWardrobe({ joints, textures }) {
  // Primary cloth material (dynamically recolored by user swatch!)
  const clothMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#c63232'), // Iconic Pixar Red Hoodie default!
    roughness: 0.86,
    metalness: 0.0,
    bumpMap: textures.fleece,
    bumpScale: 0.012,
    sheen: 0.88,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color('#ff8e84'),
    side: THREE.DoubleSide,
  });

  const ribMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#aa2525'),
    roughness: 0.9,
    bumpMap: textures.ribbedKnit,
    bumpScale: 0.018,
    sheen: 0.65,
    sheenColor: new THREE.Color('#f47c74'),
  });

  const creamMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f3ede2'),
    roughness: 0.78,
    bumpMap: textures.fleece,
    bumpScale: 0.009,
    sheen: 0.55,
    sheenColor: new THREE.Color('#ffffff'),
    side: THREE.DoubleSide,
  });

  const goldMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f4c442'),
    metalness: 0.78,
    roughness: 0.24,
    clearcoat: 0.65,
  });

  const darkRobeMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#222733'),
    roughness: 0.82,
    bumpMap: textures.fleece,
    bumpScale: 0.008,
    sheen: 0.55,
    sheenColor: new THREE.Color('#5a6782'),
    side: THREE.DoubleSide,
  });

  const satinMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#c63232'),
    roughness: 0.34,
    metalness: 0.08,
    clearcoat: 0.48,
    clearcoatRoughness: 0.28,
    sheen: 0.9,
    sheenColor: new THREE.Color('#ff9d94'),
    side: THREE.DoubleSide,
  });

  // --- TORSO GARMENT ANCHOR (attached inside torsoFur so squash & stretch stay 100% locked!) ---
  const torsoClothAnchor = new THREE.Group();
  joints.torsoFur.add(torsoClothAnchor);

  // --- 1. RED FLEECE PULLOVER HOODIE (DEFAULT — modeled straight from panda_red_hoodie_ref!) ---
  const hoodieGroup = new THREE.Group();
  const hoodieBodyGeo = createGarmentShell(0.625, 0.59, 0.555, -0.34, 0.51, 0.02);
  const hoodieBody = new THREE.Mesh(hoodieBodyGeo, clothMat);
  hoodieBody.castShadow = true;
  hoodieBody.receiveShadow = true;
  hoodieGroup.add(hoodieBody);

  // Cozy ribbed waistband hem hugging plump belly
  const hemRing = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.068, 12, 34), ribMat);
  hemRing.rotation.x = Math.PI / 2;
  hemRing.scale.set(1.03, 0.94, 1.0);
  hemRing.position.set(0, -0.31, 0.025);
  hemRing.castShadow = true;
  hoodieGroup.add(hemRing);

  // Thick cozy neck collar ring framing panda's chin!
  const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.085, 14, 30), clothMat);
  collarRing.rotation.x = Math.PI / 2 + 0.16;
  collarRing.scale.set(1.06, 0.96, 1.0);
  collarRing.position.set(0, 0.49, 0.04);
  collarRing.castShadow = true;
  hoodieGroup.add(collarRing);

  // Draped plump hood resting behind the neck & upper back!
  const hoodBack = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.65),
    clothMat
  );
  hoodBack.scale.set(1.08, 0.62, 0.92);
  hoodBack.position.set(0, 0.44, -0.34);
  hoodBack.rotation.x = -0.82;
  hoodBack.castShadow = true;
  hoodieGroup.add(hoodBack);

  // Wide front Kangaroo Pocket with subtle stitched top seam!
  const pocketShape = new THREE.Shape();
  pocketShape.moveTo(-0.24, 0.08);
  pocketShape.lineTo(0.24, 0.08);
  pocketShape.quadraticCurveTo(0.32, 0.04, 0.34, -0.14);
  pocketShape.lineTo(-0.34, -0.14);
  pocketShape.quadraticCurveTo(-0.32, 0.04, -0.24, 0.08);
  const pocketGeo = new THREE.ExtrudeGeometry(pocketShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelSize: 0.02,
    bevelThickness: 0.022,
    bevelSegments: 3,
  });
  const pPos = pocketGeo.attributes.position;
  for (let i = 0; i < pPos.count; i++) {
    const px = pPos.getX(i);
    const py = pPos.getY(i);
    pPos.setZ(i, pPos.getZ(i) - px * px * 0.68 - py * py * 0.25);
  }
  pocketGeo.computeVertexNormals();
  const pocket = new THREE.Mesh(pocketGeo, clothMat);
  pocket.position.set(0, -0.12, 0.628);
  pocket.rotation.x = 0.14;
  pocket.castShadow = true;
  hoodieGroup.add(pocket);

  // Pocket rim trim seam
  const pocketSeam = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.014, 8, 20, Math.PI),
    ribMat
  );
  pocketSeam.position.set(0, -0.04, 0.66);
  pocketSeam.rotation.set(0.18, 0, Math.PI);
  pocketSeam.scale.set(1.15, 0.22, 1.0);
  hoodieGroup.add(pocketSeam);

  // Braided cream-white drawstrings draped cleanly in front of red hoodie chest!
  const drawstringPivots = [];
  [-1, 1].forEach((side) => {
    const piv = new THREE.Group();
    piv.position.set(side * 0.14, 0.45, 0.475);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.015, -0.14, 0.12),
      new THREE.Vector3(side * 0.01, -0.29, 0.16),
    ]);
    const cord = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.02, 8, false), creamMat);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), creamMat);
    knot.position.set(side * 0.01, -0.3, 0.16);
    const grommet = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.007, 6, 14), goldMat);
    grommet.position.set(0, 0.005, 0.005);
    piv.add(cord, knot, grommet);
    piv.userData.side = side;
    hoodieGroup.add(piv);
    drawstringPivots.push(piv);
  });
  torsoClothAnchor.add(hoodieGroup);

  // --- 2. VARSITY BOMBER JACKET ---
  const varsityGroup = new THREE.Group();
  varsityGroup.visible = false;
  const vBody = new THREE.Mesh(hoodieBodyGeo, clothMat);
  vBody.castShadow = true;
  varsityGroup.add(vBody);

  const vHem = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.068, 12, 34), creamMat);
  vHem.rotation.x = Math.PI / 2;
  vHem.scale.set(1.03, 0.94, 1.0);
  vHem.position.set(0, -0.31, 0.025);
  varsityGroup.add(vHem);

  const vCollar = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.088, 12, 30), creamMat);
  vCollar.rotation.x = Math.PI / 2 + 0.16;
  vCollar.scale.set(1.06, 0.96, 1.0);
  vCollar.position.set(0, 0.51, 0.04);
  varsityGroup.add(vCollar);

  const placket = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.04), creamMat);
  placket.position.set(0, 0.06, 0.618);
  placket.rotation.x = -0.08;
  varsityGroup.add(placket);
  for (let i = 0; i < 4; i++) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), goldMat);
    btn.position.set(0, 0.31 - i * 0.17, 0.635 + Math.sin(i * 0.8) * 0.02);
    varsityGroup.add(btn);
  }
  const vStar = makeStarMesh(0.085, 0.04, goldMat);
  vStar.position.set(0.24, 0.18, 0.56);
  vStar.rotation.y = 0.32;
  varsityGroup.add(vStar);
  torsoClothAnchor.add(varsityGroup);

  // --- 3. BANGLADESHI FESTIVE RED PANJABI ---
  const panjabiGroup = new THREE.Group();
  panjabiGroup.visible = false;
  const pBodyGeo = createGarmentShell(0.635, 0.64, 0.565, -0.44, 0.51, 0.1);
  const pBody = new THREE.Mesh(pBodyGeo, satinMat);
  pBody.castShadow = true;
  panjabiGroup.add(pBody);

  const pCollar = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.056, 12, 30), goldMat);
  pCollar.rotation.x = Math.PI / 2 + 0.14;
  pCollar.scale.set(1.06, 0.96, 1.0);
  pCollar.position.set(0, 0.495, 0.04);
  panjabiGroup.add(pCollar);

  const pPlacket = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.48, 0.036), goldMat);
  pPlacket.position.set(0, 0.24, 0.575);
  pPlacket.rotation.x = -0.22;
  panjabiGroup.add(pPlacket);
  for (let i = 0; i < 4; i++) {
    const btn = new THREE.SphereGeometry(0.022, 10, 8);
    const bm = new THREE.Mesh(btn, creamMat);
    bm.position.set(0, 0.4 - i * 0.11, 0.565 + i * 0.024);
    panjabiGroup.add(bm);
  }
  const pHem = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.022, 10, 36), goldMat);
  pHem.rotation.x = Math.PI / 2;
  pHem.scale.set(1.03, 0.94, 1.0);
  pHem.position.set(0, -0.41, 0.025);
  panjabiGroup.add(pHem);
  torsoClothAnchor.add(panjabiGroup);

  // --- 4. GRADUATION GOWN + HONOR STOLE ---
  const gradGroup = new THREE.Group();
  gradGroup.visible = false;
  const gBody = new THREE.Mesh(createGarmentShell(0.64, 0.65, 0.57, -0.46, 0.52, 0.1), darkRobeMat);
  gBody.castShadow = true;
  gradGroup.add(gBody);

  [-1, 1].forEach((side) => {
    const stoleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.14, 0.48, -0.28),
      new THREE.Vector3(side * 0.28, 0.46, 0.12),
      new THREE.Vector3(side * 0.2, 0.18, 0.58),
      new THREE.Vector3(side * 0.22, -0.32, 0.56),
    ]);
    const stole = new THREE.Mesh(new THREE.TubeGeometry(stoleCurve, 18, 0.068, 8, false), satinMat);
    stole.scale.z = 0.45;
    stole.position.z = 0.34;
    gradGroup.add(stole);
  });
  const gHem = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.022, 10, 36), goldMat);
  gHem.rotation.x = Math.PI / 2;
  gHem.scale.set(1.03, 0.94, 1.0);
  gHem.position.set(0, -0.43, 0.025);
  gradGroup.add(gHem);
  torsoClothAnchor.add(gradGroup);

  // --- 5. SUPERHERO RED VEST & BILLOWING SATIN CAPE (expanded cleanly over shoulders & belly!) ---
  const capeGroup = new THREE.Group();
  capeGroup.visible = false;
  const vestBody = new THREE.Mesh(createGarmentShell(0.635, 0.59, 0.565, -0.32, 0.51, 0.02), clothMat);
  vestBody.castShadow = true;
  capeGroup.add(vestBody);

  const heroStar = makeStarMesh(0.125, 0.056, goldMat);
  heroStar.position.set(0, 0.16, 0.638);
  capeGroup.add(heroStar);

  const capePivot = new THREE.Group();
  capePivot.position.set(0, 0.46, -0.36);
  const capeGeo = new THREE.PlaneGeometry(0.95, 1.08, 12, 12);
  const cPos = capeGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    const cx = cPos.getX(i);
    const cy = cPos.getY(i);
    const t = (0.54 - cy) / 1.08;
    const flare = 0.68 + t * 0.62;
    cPos.setXYZ(i, cx * flare, -t * 1.08, -Math.pow(t, 1.35) * 0.34 - Math.sin(cx * 3.5) * 0.04 * t);
  }
  capeGeo.computeVertexNormals();
  const capeMesh = new THREE.Mesh(capeGeo, satinMat);
  capeMesh.castShadow = true;
  capePivot.add(capeMesh);
  capeGroup.add(capePivot);

  [-1, 1].forEach((side) => {
    const clasp = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.025, 16), goldMat);
    clasp.rotation.x = Math.PI / 2;
    clasp.position.set(side * 0.25, 0.44, 0.34);
    capeGroup.add(clasp);
  });
  torsoClothAnchor.add(capeGroup);

  // --- COZY ARM SLEEVES & RIBBED CUFFS ---
  const buildSleevePair = (upperParent, elbowParent, side) => {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.228, 18, 14), clothMat);
    upperParent.add(cap);
    const upperSleeve = new THREE.Mesh(createSleeveTube(0.39, 0.215, 0.19, side * 0.02, 0.02), clothMat);
    upperParent.add(upperSleeve);

    const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.188, 16, 12), clothMat);
    elbowParent.add(elbowCap);
    const foreSleeve = new THREE.Mesh(createSleeveTube(0.28, 0.182, 0.17, 0, 0.02), clothMat);
    elbowParent.add(foreSleeve);

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.162, 0.046, 12, 24), ribMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, -0.275, 0.015);
    cuff.castShadow = true;
    elbowParent.add(cuff);

    return { cap, upperSleeve, elbowCap, foreSleeve, cuff };
  };

  const sleeveR = buildSleevePair(joints.shoulderR, joints.elbowR, -1);
  const sleeveL = buildSleevePair(joints.shoulderL, joints.elbowL, 1);

  // --- HEAD ACCESSORIES ---
  const gradCapGroup = new THREE.Group();
  gradCapGroup.position.set(0, 0.46, -0.02);
  gradCapGroup.rotation.set(-0.08, 0, -0.05);
  gradCapGroup.visible = false;

  const skullCap = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.14, 24), darkRobeMat);
  skullCap.position.y = 0.03;
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.035, 0.68), darkRobeMat);
  board.position.y = 0.11;
  board.rotation.y = Math.PI / 4;
  board.castShadow = true;
  const topBtn = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), goldMat);
  topBtn.position.y = 0.135;

  const tasselPivot = new THREE.Group();
  tasselPivot.position.set(0, 0.13, 0);
  const tCord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.42, 6), goldMat);
  tCord.rotation.z = Math.PI / 2;
  tCord.position.x = 0.21;
  const tDrop = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 6), goldMat);
  tDrop.position.set(0.41, -0.12, 0);
  const tFringe = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.11, 10), goldMat);
  tFringe.position.set(0.41, -0.25, 0);
  tasselPivot.add(tCord, tDrop, tFringe);
  gradCapGroup.add(skullCap, board, topBtn, tasselPivot);
  joints.headPivot.add(gradCapGroup);

  const crownGroup = new THREE.Group();
  crownGroup.position.set(0, 0.48, 0.0);
  crownGroup.visible = false;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.23, 0.16, 20, 1, true), goldMat);
  band.position.y = 0.08;
  const baseRim = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.028, 10, 24), goldMat);
  baseRim.rotation.x = Math.PI / 2;
  const rubyMat = new THREE.MeshPhysicalMaterial({ color: '#e02448', emissive: '#6e0a1d', emissiveIntensity: 0.3, roughness: 0.12, clearcoat: 1.0 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.16, 6), goldMat);
    spike.position.set(Math.cos(a) * 0.26, 0.22, Math.sin(a) * 0.26);
    const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), i % 2 === 0 ? rubyMat : goldMat);
    pearl.position.set(Math.cos(a) * 0.26, 0.31, Math.sin(a) * 0.26);
    crownGroup.add(spike, pearl);
  }
  crownGroup.add(band, baseRim);
  joints.headPivot.add(crownGroup);

  // Cute cushioned headphones spaced widely cleanly outside plush panda cheeks!
  const headphonesGroup = new THREE.Group();
  headphonesGroup.visible = false;
  const arc = new THREE.Mesh(new THREE.TorusGeometry(0.67, 0.044, 12, 32, Math.PI), clothMat);
  arc.position.set(0, 0.04, 0.0);
  headphonesGroup.add(arc);
  [-1, 1].forEach((side) => {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.1, 20), clothMat);
    cup.rotation.z = Math.PI / 2;
    cup.position.set(side * 0.675, 0.04, 0.06);
    const pad = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.042, 10, 20), creamMat);
    pad.rotation.y = Math.PI / 2;
    pad.position.set(side * 0.625, 0.04, 0.06);
    headphonesGroup.add(cup, pad);
  });
  joints.headPivot.add(headphonesGroup);

  const bowtieGroup = new THREE.Group();
  bowtieGroup.position.set(0, 0.44, 0.515);
  bowtieGroup.visible = false;
  [-1, 1].forEach((side) => {
    const wing = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.16, 12), satinMat);
    wing.rotation.z = side * Math.PI / 2;
    wing.scale.set(1, 1, 0.5);
    wing.position.x = side * 0.075;
    bowtieGroup.add(wing);
  });
  bowtieGroup.add(new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), goldMat));
  torsoClothAnchor.add(bowtieGroup);

  // Rich saturated ACES-calibrated colors! (deep cinema crimson default!)
  const colorThemes = {
    red: { main: '#9e171b', rib: '#780e12', sheen: '#de4d4d' },
    blue: { main: '#1c4685', rib: '#122f5e', sheen: '#6a9ee6' },
    green: { main: '#1b633c', rib: '#114529', sheen: '#5bc48a' },
    gold: { main: '#bd7a10', rib: '#8f5908', sheen: '#f2c361' },
    plum: { main: '#69225e', rib: '#4a1442', sheen: '#d17bc4' },
  };

  let currentOutfit = 'redHoodie';
  const accessories = {
    cap: false,
    crown: false,
    glasses: false,
    headphones: false,
    bowtie: false,
  };

  const applySleeveStyle = (outfit) => {
    const showSleeves = outfit !== 'none' && outfit !== 'cape';
    // HIDE inner black arm fur whenever tailored sleeves are worn -> ZERO z-fighting or clipping EVER!
    if (joints.armFurGroups) {
      joints.armFurGroups.forEach((g) => {
        g.visible = !showSleeves;
      });
    }

    [sleeveR, sleeveL].forEach((s) => {
      Object.values(s).forEach((m) => (m.visible = showSleeves));
      if (!showSleeves) return;
      if (outfit === 'varsity') {
        s.cap.material = creamMat;
        s.upperSleeve.material = creamMat;
        s.elbowCap.material = creamMat;
        s.foreSleeve.material = creamMat;
        s.cuff.material = ribMat;
      } else if (outfit === 'graduation') {
        s.cap.material = darkRobeMat;
        s.upperSleeve.material = darkRobeMat;
        s.elbowCap.material = darkRobeMat;
        s.foreSleeve.material = darkRobeMat;
        s.cuff.material = satinMat;
      } else if (outfit === 'panjabi') {
        s.cap.material = satinMat;
        s.upperSleeve.material = satinMat;
        s.elbowCap.material = satinMat;
        s.foreSleeve.material = satinMat;
        s.cuff.material = goldMat;
      } else {
        s.cap.material = clothMat;
        s.upperSleeve.material = clothMat;
        s.elbowCap.material = clothMat;
        s.foreSleeve.material = clothMat;
        s.cuff.material = ribMat;
      }
    });
  };

  const syncAccessories = (mode = 'legend') => {
    gradCapGroup.visible = accessories.cap || currentOutfit === 'graduation';
    crownGroup.visible = accessories.crown;
    headphonesGroup.visible = accessories.headphones;
    bowtieGroup.visible = accessories.bowtie;
    joints.glassesProp.visible = accessories.glasses || mode === 'study';
  };

  const setOutfit = (outfit, mode = 'legend') => {
    currentOutfit = outfit;
    hoodieGroup.visible = outfit === 'redHoodie';
    varsityGroup.visible = outfit === 'varsity';
    panjabiGroup.visible = outfit === 'panjabi';
    gradGroup.visible = outfit === 'graduation';
    capeGroup.visible = outfit === 'cape';
    applySleeveStyle(outfit);
    syncAccessories(mode);
  };

  const setColor = (colorKey) => {
    const c = colorThemes[colorKey] || colorThemes.red;
    clothMat.color.set(c.main);
    clothMat.sheenColor.set(c.sheen);
    ribMat.color.set(c.rib);
    ribMat.sheenColor.set(c.sheen);
    satinMat.color.set(c.main);
    satinMat.sheenColor.set(c.sheen);
  };

  const setAccessory = (name, enabled, mode = 'legend') => {
    accessories[name] = Boolean(enabled);
    syncAccessories(mode);
  };

  // Secondary spring motion for drawstrings, graduation tassel & superhero cape!
  const updatePhysics = (time, velocityY, mode) => {
    if (hoodieGroup.visible) {
      drawstringPivots.forEach((p, idx) => {
        const s = p.userData.side;
        p.rotation.z = Math.sin(time * 3.8 + idx * 0.7) * 0.065 + s * Math.max(0, -velocityY) * 0.14;
        p.rotation.x = Math.cos(time * 3.2 + idx * 0.5) * 0.05 + velocityY * 0.18;
      });
    }
    if (gradCapGroup.visible) {
      tasselPivot.rotation.z = Math.sin(time * 3.2) * 0.12 - velocityY * 0.25;
      tasselPivot.rotation.y = Math.cos(time * 1.8) * 0.18;
    }
    if (capeGroup.visible) {
      const energy = mode === 'legend' || mode === 'excellent' ? 0.36 : 0.12;
      capePivot.rotation.x = 0.22 + energy + Math.sin(time * 4.5) * 0.16 + Math.max(0, -velocityY) * 0.35;
      capePivot.rotation.z = Math.sin(time * 2.4) * 0.08;
    }
  };

  // Default to iconic Pixar Red Hoodie!
  setOutfit('redHoodie');
  setColor('red');

  return {
    setOutfit,
    setColor,
    setAccessory,
    syncAccessories,
    updatePhysics,
    getOutfit: () => currentOutfit,
    getAccessories: () => ({ ...accessories }),
  };
}
