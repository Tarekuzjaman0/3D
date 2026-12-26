import * as THREE from 'three';

function makeHeartGeometry(size = 0.085) {
  const s = new THREE.Shape();
  const x = 0;
  const y = 0;
  s.moveTo(x, y - size * 0.45);
  s.bezierCurveTo(x + size * 0.85, y + size * 0.05, x + size * 0.95, y + size * 0.9, x, y + size * 0.45);
  s.bezierCurveTo(x - size * 0.95, y + size * 0.9, x - size * 0.85, y + size * 0.05, x, y - size * 0.45);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: size * 0.34,
    bevelEnabled: true,
    bevelThickness: size * 0.14,
    bevelSize: size * 0.1,
    bevelSegments: 3,
    curveSegments: 14,
  });
  geo.center();
  return geo;
}

function makeStarGeometry(outerR = 0.08, innerR = 0.036, points = 5, depth = 0.028) {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(a) * r;
    const py = -Math.sin(a) * r;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.35,
    bevelSize: outerR * 0.08,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

function makeTeardropGeometry(r = 0.032) {
  const pts = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14; // 0 bottom round .. 1 pointed top
    const y = (t - 0.38) * r * 2.7;
    const width = Math.sin(Math.pow(t, 0.55) * Math.PI) * r * (1.0 - t * 0.35);
    pts.push(new THREE.Vector2(Math.max(0.0001, width), y));
  }
  return new THREE.LatheGeometry(pts, 14);
}

function createBookPageTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fdf8ee';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle colored header bar
  ctx.fillStyle = '#e06753';
  ctx.fillRect(22, 26, 120, 12);

  // Crisp neat simulated textbook lines
  ctx.fillStyle = 'rgba(42, 52, 68, 0.25)';
  for (let y = 56; y < 228; y += 18) {
    const w = y % 36 === 0 ? 185 : 206;
    ctx.fillRect(22, y, w, 6);
  }

  // Little teal diagram box
  ctx.fillStyle = '#4aa89c';
  ctx.fillRect(156, 22, 74, 24);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Shiny golden championship trophy cup for top exam scores (90-100%).
 */
export function createTrophyProp() {
  const group = new THREE.Group();
  group.name = 'trophyProp';

  const goldMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f6c343'),
    metalness: 0.78,
    roughness: 0.2,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    emissive: new THREE.Color('#6b4300'),
    emissiveIntensity: 0.18,
  });

  const baseWoodMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#3b241d'),
    roughness: 0.45,
    metalness: 0.1,
  });

  // Pedestal base
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.13, 0.095, 20), baseWoodMat);
  base.position.y = 0.045;
  base.castShadow = true;
  group.add(base);

  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.042, 0.02), goldMat);
  plaque.position.set(0, 0.048, 0.118);
  group.add(plaque);

  // Turned gold chalice profile
  const cupPts = [
    new THREE.Vector2(0.085, 0.09),
    new THREE.Vector2(0.075, 0.12),
    new THREE.Vector2(0.032, 0.15),
    new THREE.Vector2(0.028, 0.22),
    new THREE.Vector2(0.068, 0.26),
    new THREE.Vector2(0.145, 0.34),
    new THREE.Vector2(0.16, 0.48),
    new THREE.Vector2(0.172, 0.50),
    new THREE.Vector2(0.146, 0.50),
    new THREE.Vector2(0.125, 0.35),
    new THREE.Vector2(0.001, 0.27),
  ];
  const cup = new THREE.Mesh(new THREE.LatheGeometry(cupPts, 24), goldMat);
  cup.castShadow = true;
  group.add(cup);

  // Curved twin handles
  [-1, 1].forEach((side) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.14, 0.45, 0),
      new THREE.Vector3(side * 0.225, 0.44, 0),
      new THREE.Vector3(side * 0.22, 0.33, 0),
      new THREE.Vector3(side * 0.11, 0.29, 0),
    ]);
    const handle = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.017, 8, false), goldMat);
    group.add(handle);
  });

  // Glowing golden star emblem on front of cup
  const star = new THREE.Mesh(
    makeStarGeometry(0.056, 0.026, 5, 0.018),
    new THREE.MeshStandardMaterial({
      color: '#fff2a6',
      emissive: '#f5b822',
      emissiveIntensity: 0.45,
      metalness: 0.5,
      roughness: 0.2,
    })
  );
  star.position.set(0, 0.385, 0.155);
  group.add(star);

  group.scale.setScalar(0.92);
  return group;
}

/**
 * Cute open colorful textbook prop for Study / Keep-Trying states.
 */
export function createBookProp() {
  const group = new THREE.Group();
  group.name = 'bookProp';

  const coverMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#2f7f6f'),
    roughness: 0.45,
    clearcoat: 0.25,
  });

  const pageTex = createBookPageTexture();
  const pageMat = new THREE.MeshStandardMaterial({
    map: pageTex,
    roughness: 0.85,
  });

  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.34), coverMat);
  group.add(spine);

  [-1, 1].forEach((side) => {
    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.026, 0.35), coverMat);
    cover.position.set(side * 0.145, 0.032, 0);
    cover.rotation.z = side * 0.26;
    cover.castShadow = true;
    group.add(cover);

    const page = new THREE.Mesh(new THREE.BoxGeometry(0.235, 0.024, 0.32), pageMat);
    page.position.set(side * 0.138, 0.052, 0);
    page.rotation.z = side * 0.26;
    group.add(page);
  });

  // Cute bright yellow pencil resting slightly angled on right page
  const pencil = new THREE.Group();
  pencil.position.set(0.14, 0.095, 0.02);
  pencil.rotation.set(0.18, 0.42, 0.28);
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 0.26, 8),
    new THREE.MeshStandardMaterial({ color: '#f4be37', roughness: 0.4 })
  );
  body.rotation.x = Math.PI / 2;
  const tip = new THREE.Mesh(
    new THREE.ConeGeometry(0.014, 0.045, 8),
    new THREE.MeshStandardMaterial({ color: '#f0cfa0', roughness: 0.6 })
  );
  tip.rotation.x = Math.PI / 2;
  tip.position.z = 0.15;
  const lead = new THREE.Mesh(
    new THREE.ConeGeometry(0.005, 0.018, 6),
    new THREE.MeshStandardMaterial({ color: '#2b2d34', roughness: 0.5 })
  );
  lead.rotation.x = Math.PI / 2;
  lead.position.z = 0.172;
  const eraser = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 0.035, 8),
    new THREE.MeshStandardMaterial({ color: '#eb88a4', roughness: 0.7 })
  );
  eraser.rotation.x = Math.PI / 2;
  eraser.position.z = -0.145;
  pencil.add(body, tip, lead, eraser);
  group.add(pencil);

  // Red bookmark ribbon dangling at front
  const ribbon = new THREE.Mesh(
    new THREE.BoxGeometry(0.028, 0.16, 0.008),
    new THREE.MeshStandardMaterial({ color: '#d94c4c', roughness: 0.6 })
  );
  ribbon.position.set(0, -0.05, 0.178);
  ribbon.rotation.x = -0.16;
  group.add(ribbon);

  return group;
}

/**
 * Cute oversized round scholarly glasses for Study mood.
 */
export function createGlassesProp() {
  const group = new THREE.Group();
  group.name = 'glassesProp';

  const frameMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#c8993b'),
    metalness: 0.78,
    roughness: 0.25,
    clearcoat: 0.6,
  });

  const lensMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d8f0ff'),
    transparent: true,
    opacity: 0.16,
    roughness: 0.05,
    clearcoat: 1.0,
    depthWrite: false,
  });

  [-1, 1].forEach((side) => {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.016, 12, 32), frameMat);
    rim.position.set(side * 0.205, 0.048, 0.02);
    rim.rotation.y = side * 0.14;
    group.add(rim);

    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.132, 24), lensMat);
    lens.position.set(side * 0.205, 0.048, 0.022);
    lens.rotation.y = side * 0.14;
    group.add(lens);

    // Subtle side temples tucking toward ears
    const temple = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.28, 8), frameMat);
    temple.rotation.x = Math.PI / 2;
    temple.position.set(side * 0.345, 0.052, -0.12);
    temple.rotation.z = side * -0.12;
    group.add(temple);
  });

  // Curved nose bridge
  const bridgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.068, 0.045, 0.036),
    new THREE.Vector3(0, 0.072, 0.052),
    new THREE.Vector3(0.068, 0.045, 0.036),
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(bridgeCurve, 12, 0.013, 8, false), frameMat));

  return group;
}

/**
 * Dynamic FX manager: tears (cry), sweatDrop (worried), lightbulb (average),
 * confetti (legend/good), stars (excellent/legend), hearts (love)!
 */
export function createReactionFXManager({ scene, headPivot }) {
  // 1. Crying 3D glossy tear streams attached cleanly to headPivot near lower corners of eyes!
  const tearMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#5ec4ff'),
    emissive: new THREE.Color('#1d6ca8'),
    emissiveIntensity: 0.22,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.92,
  });

  const tearStreamGroup = new THREE.Group();
  tearStreamGroup.visible = false;
  headPivot.add(tearStreamGroup);

  const tearDrops = [];
  const dropGeo = makeTeardropGeometry(0.028);

  [-1, 1].forEach((side) => {
    // Glistening pooled tear ribbon under each eye
    const pool = new THREE.Mesh(new THREE.SphereGeometry(0.046, 14, 10), tearMat);
    pool.scale.set(1.35, 0.42, 0.55);
    pool.position.set(side * 0.225, -0.056, 0.495);
    pool.rotation.z = side * -0.18;
    tearStreamGroup.add(pool);

    // 4 animated falling teardrop beads per eye!
    for (let i = 0; i < 4; i++) {
      const drop = new THREE.Mesh(dropGeo, tearMat);
      tearStreamGroup.add(drop);
      tearDrops.push({ mesh: drop, side, phase: i * 0.25 });
    }
  });

  // 2. Worried sweat drop on temple
  const sweatGroup = new THREE.Group();
  sweatGroup.visible = false;
  const sweatDrop = new THREE.Mesh(makeTeardropGeometry(0.052), tearMat);
  sweatDrop.position.set(0.45, 0.25, 0.34);
  sweatDrop.rotation.z = -0.2;
  sweatGroup.add(sweatDrop);
  headPivot.add(sweatGroup);

  // 3. Encouraging glowing idea lightbulb floating above head
  const bulbGroup = new THREE.Group();
  bulbGroup.visible = false;
  bulbGroup.position.set(0.32, 0.72, 0.08);
  const bulbGlass = new THREE.Mesh(
    new THREE.SphereGeometry(0.095, 18, 14),
    new THREE.MeshPhysicalMaterial({
      color: '#ffe570',
      emissive: '#ffb82e',
      emissiveIntensity: 0.75,
      roughness: 0.18,
      clearcoat: 0.8,
    })
  );
  const bulbBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.046, 0.042, 0.068, 12),
    new THREE.MeshStandardMaterial({ color: '#8f98a6', metalness: 0.7, roughness: 0.35 })
  );
  bulbBase.position.y = -0.095;
  bulbGroup.add(bulbGlass, bulbBase);
  headPivot.add(bulbGroup);

  // 4. Swirling colorful 3D confetti (legend / good)
  const confettiGroup = new THREE.Group();
  confettiGroup.visible = false;
  scene.add(confettiGroup);

  const confettiColors = ['#ffd43b', '#ff6b6b', '#4dabf7', '#51cf66', '#f783ac', '#ff922b'];
  const confettiGeo = new THREE.PlaneGeometry(0.075, 0.042);
  const confettiItems = [];
  for (let i = 0; i < 48; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: confettiColors[i % confettiColors.length],
      roughness: 0.45,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(confettiGeo, mat);
    const rx = (Math.random() - 0.5) * 2.9;
    const rz = (Math.random() - 0.5) * 1.9;
    const ry = 0.2 + Math.random() * 2.8;
    confettiGroup.add(m);
    confettiItems.push({
      mesh: m,
      x: rx,
      y: ry,
      z: rz,
      speedY: 0.65 + Math.random() * 0.65,
      swayAmp: 0.12 + Math.random() * 0.18,
      spinX: (Math.random() - 0.5) * 7,
      spinY: (Math.random() - 0.5) * 7,
      phase: Math.random() * Math.PI * 2,
    });
  }

  // 5. Orbiting golden 3D stars (excellent / legend)
  const starsGroup = new THREE.Group();
  starsGroup.visible = false;
  scene.add(starsGroup);

  const starGeo = makeStarGeometry(0.088, 0.038, 5, 0.03);
  const starMat = new THREE.MeshPhysicalMaterial({
    color: '#ffd94a',
    emissive: '#e69f14',
    emissiveIntensity: 0.42,
    metalness: 0.55,
    roughness: 0.18,
    clearcoat: 0.8,
  });
  const starItems = [];
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(starGeo, starMat);
    starsGroup.add(m);
    starItems.push({
      mesh: m,
      angle: (i / 8) * Math.PI * 2,
      radius: 1.32 + (i % 2) * 0.26,
      baseY: 1.25 + (i % 3) * 0.36,
      phase: i * 0.8,
    });
  }

  // 6. Floating glossy 3D pink hearts (love)
  const heartsGroup = new THREE.Group();
  heartsGroup.visible = false;
  scene.add(heartsGroup);

  const heartGeo = makeHeartGeometry(0.11);
  const heartColors = ['#ff4d7d', '#ff7aa2', '#f7396a'];
  const heartItems = [];
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(
      heartGeo,
      new THREE.MeshPhysicalMaterial({
        color: heartColors[i % heartColors.length],
        emissive: '#a81845',
        emissiveIntensity: 0.24,
        roughness: 0.2,
        clearcoat: 0.9,
      })
    );
    heartsGroup.add(m);
    heartItems.push({
      mesh: m,
      x: (Math.random() - 0.5) * 1.9,
      z: (Math.random() - 0.5) * 1.0,
      phase: i * 0.1,
      speed: 0.42 + (i % 3) * 0.1,
    });
  }

  const update = (time, mode) => {
    const isCry = mode === 'cry';
    const isWorried = mode === 'worried';
    const isAverage = mode === 'average';
    const isLegend = mode === 'legend';
    const isExcellent = mode === 'excellent';
    const isGood = mode === 'good';
    const isLove = mode === 'love';

    // Tears
    tearStreamGroup.visible = isCry;
    if (isCry) {
      for (const td of tearDrops) {
        const cyc = (time * 1.45 + td.phase) % 1;
        // Stream arcs outward past cheeks down to floor
        const x = td.side * (0.24 + cyc * 0.22);
        const y = -0.05 - Math.pow(cyc, 1.35) * 0.62;
        const z = 0.5 + Math.sin(cyc * Math.PI) * 0.11;
        td.mesh.position.set(x, y, z);
        td.mesh.rotation.z = td.side * -0.35;
        const sc = Math.sin(cyc * Math.PI) * 1.15;
        td.mesh.scale.setScalar(Math.max(0.01, sc));
      }
    }

    // Sweat drop
    sweatGroup.visible = isWorried;
    if (isWorried) {
      const slide = (time * 0.45) % 1;
      sweatDrop.position.y = 0.34 - slide * 0.16;
      const sc = Math.min(1, Math.sin(slide * Math.PI) * 1.35);
      sweatDrop.scale.setScalar(Math.max(0.01, sc));
    }

    // Idea bulb
    bulbGroup.visible = isAverage;
    if (isAverage) {
      bulbGroup.position.y = 0.72 + Math.sin(time * 3.1) * 0.055;
      bulbGroup.rotation.z = Math.sin(time * 2.2) * 0.12;
      bulbGlass.material.emissiveIntensity = 0.65 + Math.sin(time * 4.5) * 0.25;
    }

    // Confetti (full burst on legend, subtle cheerful sprinkle on good!)
    confettiGroup.visible = isLegend || isGood;
    if (confettiGroup.visible) {
      const maxCount = isLegend ? confettiItems.length : 18;
      confettiItems.forEach((c, idx) => {
        c.mesh.visible = idx < maxCount;
        if (!c.mesh.visible) return;
        const ySpan = 2.9;
        const y = ((c.y - time * c.speedY) % ySpan + ySpan) % ySpan + 0.1;
        const x = c.x + Math.sin(time * 2.2 + c.phase) * c.swayAmp;
        c.mesh.position.set(x, y, c.z);
        c.mesh.rotation.set(time * c.spinX, time * c.spinY, c.phase);
      });
    }

    // Stars (legend & excellent)
    starsGroup.visible = isLegend || isExcellent;
    if (starsGroup.visible) {
      for (const s of starItems) {
        const a = s.angle + time * (isLegend ? 1.5 : 1.0);
        s.mesh.position.set(
          Math.cos(a) * s.radius,
          s.baseY + Math.sin(time * 3.2 + s.phase) * 0.16,
          Math.sin(a) * s.radius * 0.72
        );
        s.mesh.rotation.y = time * 2.6 + s.phase;
        s.mesh.rotation.z = Math.sin(time * 2.1 + s.phase) * 0.35;
        const pulse = (isLegend ? 1.08 : 0.92) + Math.sin(time * 4.5 + s.phase) * 0.18;
        s.mesh.scale.setScalar(pulse);
      }
    }

    // Hearts (love)
    heartsGroup.visible = isLove;
    if (isLove) {
      for (const h of heartItems) {
        const t = (time * h.speed + h.phase) % 1;
        h.mesh.position.set(
          h.x + Math.sin(time * 2.4 + h.phase * 10) * 0.12,
          0.65 + t * 2.05,
          h.z
        );
        h.mesh.rotation.y = time * 1.9 + h.phase * 6;
        const sc = Math.sin(t * Math.PI) * 1.15;
        h.mesh.scale.setScalar(Math.max(0.01, sc));
      }
    }
  };

  return { update };
}
