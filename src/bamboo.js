import * as THREE from 'three';

/**
 * Organic tapered curved bamboo leaf BufferGeometry with central camber.
 */
export function createBambooLeafGeometry(length = 0.17, width = 0.052) {
  const geo = new THREE.PlaneGeometry(width, length, 4, 8);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = (y + length * 0.5) / length;
    const widthProfile = Math.sin(Math.pow(t, 0.72) * Math.PI);
    const nx = x * (0.12 + 0.98 * widthProfile);
    const archZ = -Math.pow(t, 1.8) * length * 0.24;
    const midribFold = Math.abs(nx) * 0.18;
    pos.setXYZ(i, nx, t * length, archZ + midribFold);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Realistic held bamboo stalk prop with swollen nodal rings, hollow cut pith ends,
 * firmly attached branching twigs (zero floating/detached leaves!), and arched veined leaves.
 */
export function createHeldBamboo(bambooTextures, leafTexture) {
  const root = new THREE.Group();
  root.name = 'heldBamboo';

  const culmMat = new THREE.MeshPhysicalMaterial({
    map: bambooTextures.map,
    bumpMap: bambooTextures.bumpMap,
    bumpScale: 0.008,
    roughness: 0.38,
    metalness: 0.0,
    clearcoat: 0.34,
    clearcoatRoughness: 0.28,
  });

  const nodeMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#3b8434'),
    roughness: 0.5,
    clearcoat: 0.18,
  });

  const cutInnerMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#dce8a8'),
    roughness: 0.78,
  });

  const cutRimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#6db852'),
    roughness: 0.45,
  });

  const twigMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#357c30'),
    roughness: 0.52,
  });

  const leafMat = new THREE.MeshPhysicalMaterial({
    map: leafTexture,
    roughness: 0.42,
    metalness: 0.0,
    clearcoat: 0.22,
    clearcoatRoughness: 0.35,
    side: THREE.DoubleSide,
  });

  const stalkLength = 1.12;
  const radius = 0.05;
  const stalkGeo = new THREE.CylinderGeometry(radius * 0.94, radius * 1.04, stalkLength, 22, 14);
  stalkGeo.rotateZ(-Math.PI / 2);

  const sPos = stalkGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const x = sPos.getX(i);
    const y = sPos.getY(i);
    const z = sPos.getZ(i);
    const r = Math.hypot(y, z);
    if (r > 0.001) {
      const bow = Math.sin(((x / stalkLength) + 0.5) * Math.PI) * 0.012;
      const t = ((x / stalkLength) + 0.5) * 4.0;
      const nodeProx = Math.abs(Math.sin(t * Math.PI));
      const scale = 0.96 + 0.06 * (1 - nodeProx);
      sPos.setY(i, y * scale + bow);
      sPos.setZ(i, z * scale);
    }
  }
  stalkGeo.computeVertexNormals();

  const stalkMesh = new THREE.Mesh(stalkGeo, culmMat);
  stalkMesh.castShadow = true;
  stalkMesh.receiveShadow = true;
  root.add(stalkMesh);

  const nodePositions = [-0.32, -0.05, 0.22, 0.44];
  const ringGeo = new THREE.TorusGeometry(radius * 1.02, 0.0115, 10, 26);
  ringGeo.rotateY(Math.PI / 2);
  const ringThinGeo = new THREE.TorusGeometry(radius * 1.0, 0.0065, 8, 22);
  ringThinGeo.rotateY(Math.PI / 2);

  nodePositions.forEach((nx, i) => {
    const bow = Math.sin(((nx / stalkLength) + 0.5) * Math.PI) * 0.012;
    const nodeGroup = new THREE.Group();
    nodeGroup.position.set(nx, bow, 0);
    const r1 = new THREE.Mesh(ringGeo, nodeMat);
    const r2 = new THREE.Mesh(ringThinGeo, cutRimMat);
    r2.position.x = 0.014;
    const s = 1.04 - i * 0.025;
    nodeGroup.scale.set(1, s, s);
    nodeGroup.add(r1, r2);
    root.add(nodeGroup);
  });

  [-stalkLength / 2, stalkLength / 2].forEach((ex, side) => {
    const capGroup = new THREE.Group();
    capGroup.position.set(ex, 0, 0);
    capGroup.rotation.y = side === 0 ? -Math.PI / 2 : Math.PI / 2;
    const outerR = side === 0 ? radius * 1.02 : radius * 0.93;
    const innerRing = new THREE.Mesh(new THREE.CircleGeometry(outerR * 0.9, 18), cutInnerMat);
    const hollow = new THREE.Mesh(
      new THREE.CircleGeometry(outerR * 0.45, 14),
      new THREE.MeshStandardMaterial({ color: '#456134', roughness: 0.9 })
    );
    hollow.position.z = 0.002;
    capGroup.add(innerRing, hollow);
    root.add(capGroup);
  });

  const leafGeo = createBambooLeafGeometry(0.165, 0.052);
  const leafSmallGeo = createBambooLeafGeometry(0.125, 0.042);
  const animatedTwigs = [];

  // Every twig anchors firmly RIGHT ON the node collar surface with slightly thicker visible stems!
  const addTwigCluster = ({ x, rotZ, rotY = 0, rotX = 0, length = 0.24, leafSpecs = [] }) => {
    const bow = Math.sin(((x / stalkLength) + 0.5) * Math.PI) * 0.012;
    const pivot = new THREE.Group();
    // Embed base cleanly INSIDE the bamboo node (z = 0.012) & angled forward (+Z) away from belly!
    pivot.position.set(x, bow, 0.012);
    pivot.rotation.set(rotX, rotY, rotZ);

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.01, 0),
      new THREE.Vector3(0.016, length * 0.45, 0.035),
      new THREE.Vector3(-0.008, length, 0.068),
    ]);
    const stemGeo = new THREE.TubeGeometry(curve, 8, 0.0095, 6, false);
    const stem = new THREE.Mesh(stemGeo, twigMat);
    stem.castShadow = true;
    pivot.add(stem);

    leafSpecs.forEach(({ t, yaw, pitch, roll, small }) => {
      const pt = curve.getPoint(t);
      const leafHolder = new THREE.Group();
      leafHolder.position.copy(pt);
      leafHolder.rotation.set(pitch, yaw, roll);
      const leaf = new THREE.Mesh(small ? leafSmallGeo : leafGeo, leafMat);
      leaf.castShadow = true;
      leafHolder.add(leaf);
      pivot.add(leafHolder);
    });

    pivot.userData.baseRotZ = rotZ;
    pivot.userData.baseRotX = rotX;
    pivot.userData.phase = x * 5.2 + rotZ * 1.7;
    animatedTwigs.push(pivot);
    root.add(pivot);
  };

  // 1. Upper-left twig pointing up-left clearly in front of the white belly
  addTwigCluster({
    x: -0.32,
    rotZ: 0.42,
    rotX: 0.25,
    length: 0.24,
    leafSpecs: [
      { t: 0.52, yaw: 0.25, pitch: 0.22, roll: 0.92, small: true },
      { t: 0.74, yaw: -0.2, pitch: 0.18, roll: -0.82, small: false },
      { t: 0.98, yaw: 0.08, pitch: 0.12, roll: 0.14, small: false },
    ],
  });

  // 2. Lower-left delicate twig sweeping outward & forward so it NEVER clips belly!
  addTwigCluster({
    x: -0.32,
    rotZ: 2.38,
    rotX: 0.38,
    length: 0.2,
    leafSpecs: [
      { t: 0.54, yaw: 0.22, pitch: 0.15, roll: -0.88, small: true },
      { t: 0.84, yaw: -0.18, pitch: 0.2, roll: 0.82, small: false },
      { t: 1.0, yaw: 0.08, pitch: 0.1, roll: -0.08, small: false },
    ],
  });

  // 3. Upper-right prominent twig sprouting upward near the panda's hip
  addTwigCluster({
    x: 0.22,
    rotZ: -0.22,
    rotX: 0.22,
    length: 0.28,
    leafSpecs: [
      { t: 0.44, yaw: 0.18, pitch: 0.14, roll: 0.95, small: false },
      { t: 0.66, yaw: -0.26, pitch: 0.16, roll: -0.88, small: true },
      { t: 0.86, yaw: 0.15, pitch: 0.12, roll: 0.64, small: false },
      { t: 1.0, yaw: 0.05, pitch: 0.1, roll: -0.06, small: false },
    ],
  });

  // 4. Lower-right side cluster drooping playfully
  addTwigCluster({
    x: 0.22,
    rotZ: -2.18,
    rotX: 0.32,
    length: 0.22,
    leafSpecs: [
      { t: 0.5, yaw: 0.15, pitch: 0.18, roll: 0.82, small: true },
      { t: 0.8, yaw: -0.22, pitch: 0.18, roll: -0.78, small: false },
      { t: 0.98, yaw: 0.08, pitch: 0.1, roll: 0.12, small: false },
    ],
  });

  root.userData.animatedTwigs = animatedTwigs;
  return root;
}
