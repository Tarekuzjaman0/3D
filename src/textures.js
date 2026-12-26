import * as THREE from 'three';

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * High-density fluffy clumped fur pattern DataTexture (256x256, tileable).
 */
export function createFurPatternTexture(size = 256) {
  const data = new Uint8Array(size * size * 4);
  const rand = seededRandom(4219);

  const heights = new Float32Array(size * size);
  const clumps = new Float32Array(size * size);
  const tints = new Float32Array(size * size);

  for (let i = 0; i < size * size; i++) {
    heights[i] = 0.08 + rand() * 0.14;
    clumps[i] = 0.5;
    tints[i] = 0.82 + rand() * 0.18;
  }

  for (let s = 0; s < 3000; s++) {
    const cx = Math.floor(rand() * size);
    const cy = Math.floor(rand() * size);
    const rx = 1.8 + rand() * 2.5;
    const ry = 2.6 + rand() * 3.8;
    const peak = 0.54 + rand() * 0.46;
    const shade = 0.78 + rand() * 0.25;
    const cVal = 0.35 + rand() * 0.65;

    const irx = Math.ceil(rx);
    const iry = Math.ceil(ry);
    for (let dy = -iry; dy <= iry; dy++) {
      for (let dx = -irx; dx <= irx; dx++) {
        const d2 = (dx / rx) * (dx / rx) + (dy / ry) * (dy / ry);
        if (d2 >= 1.0) continue;
        const fall = Math.pow(1.0 - d2, 0.78) * peak;
        const px = (cx + dx + size * 2) % size;
        const py = (cy + dy + size * 2) % size;
        const idx = py * size + px;
        if (fall > heights[idx]) {
          heights[idx] = fall;
          tints[idx] = shade;
          clumps[idx] = cVal;
        }
      }
    }
  }

  for (let i = 0; i < size * size; i++) {
    const off = i * 4;
    data[off] = Math.floor(Math.min(1, heights[i]) * 255);
    data[off + 1] = Math.floor(Math.min(1, clumps[i]) * 255);
    data[off + 2] = Math.floor(Math.min(1, tints[i]) * 255);
    data[off + 3] = 255;
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Tactile woven fleece/cotton cloth bump texture (makes hoodie, jacket & panjabi look real!).
 */
export function createFleeceTexture(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = seededRandom(7732);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Subtle knit grid
  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      const v = 112 + Math.floor(rand() * 44);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 3, 2);
      const v2 = 96 + Math.floor(rand() * 38);
      ctx.fillStyle = `rgb(${v2},${v2},${v2})`;
      ctx.fillRect((x + 2) % size, y + 2, 3, 2);
    }
  }

  // Soft organic fleece fuzz pills
  for (let i = 0; i < 1400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.8 + rand() * 1.8;
    const v = 135 + Math.floor(rand() * 55);
    ctx.fillStyle = `rgba(${v},${v},${v},0.28)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

/**
 * Ribbed knit bump texture for hoodie cuffs, waist hem & bomber collars.
 */
export function createRibbedKnitTexture(size = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  for (let x = 0; x < size; x += 6) {
    const grad = ctx.createLinearGradient(x, 0, x + 6, 0);
    grad.addColorStop(0.0, '#4a4a4a');
    grad.addColorStop(0.5, '#dcdcdc');
    grad.addColorStop(1.0, '#4a4a4a');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 6, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  return tex;
}

/**
 * Soft feathered radial peach-pink cheek blush decal texture (Pixar warm cheeks!).
 */
export function createSoftBlushTexture(size = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const grad = ctx.createRadialGradient(cx, cx, size * 0.04, cx, cx, size * 0.48);
  grad.addColorStop(0.0, 'rgba(248, 128, 148, 0.92)');
  grad.addColorStop(0.45, 'rgba(248, 142, 158, 0.42)');
  grad.addColorStop(1.0, 'rgba(248, 158, 172, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Warm, luminous Pixar-grade dark burgundy-brown iris texture with rich fiber detail
 * and crisp softbox catchlights matching panda_red_hoodie_ref!
 */
export function createEyeIrisTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const rand = seededRandom(1337);

  // Soft warm ivory sclera (tiny natural shadow at very rim)
  const scleraGrad = ctx.createRadialGradient(cx, cy, size * 0.34, cx, cy, size * 0.5);
  scleraGrad.addColorStop(0.0, '#fdfcfb');
  scleraGrad.addColorStop(0.84, '#f2ecef');
  scleraGrad.addColorStop(1.0, '#cfc5ce');
  ctx.fillStyle = scleraGrad;
  ctx.fillRect(0, 0, size, size);

  const irisR = size * 0.38;

  // Soft dark limbal ring
  ctx.beginPath();
  ctx.arc(cx, cy, irisR * 1.03, 0, Math.PI * 2);
  ctx.fillStyle = '#18090c';
  ctx.fill();

  // Warm chocolate-burgundy iris gradient
  const irisGrad = ctx.createRadialGradient(cx, cy + irisR * 0.16, irisR * 0.1, cx, cy, irisR);
  irisGrad.addColorStop(0.0, '#3e0e14');
  irisGrad.addColorStop(0.4, '#7a1f27');
  irisGrad.addColorStop(0.76, '#962b33');
  irisGrad.addColorStop(0.92, '#4e1319');
  irisGrad.addColorStop(1.0, '#1c080c');

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = irisGrad;
  ctx.fillRect(cx - irisR, cy - irisR, irisR * 2, irisR * 2);

  // Warm amber-rose bottom crescent bounce (makes eyes feel truly soulful & alive!)
  const glowGrad = ctx.createRadialGradient(cx, cy + irisR * 0.44, irisR * 0.04, cx, cy + irisR * 0.42, irisR * 0.62);
  glowGrad.addColorStop(0.0, 'rgba(255, 132, 110, 0.52)');
  glowGrad.addColorStop(0.55, 'rgba(210, 72, 62, 0.18)');
  glowGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glowGrad;
  ctx.fillRect(cx - irisR, cy - irisR, irisR * 2, irisR * 2);

  for (let i = 0; i < 200; i++) {
    const angle = (i / 200) * Math.PI * 2 + (rand() - 0.5) * 0.04;
    const r0 = irisR * (0.44 + rand() * 0.1);
    const r1 = irisR * (0.9 + rand() * 0.08);
    ctx.strokeStyle = rand() > 0.42
      ? `rgba(235, 120, 108, ${0.1 + rand() * 0.2})`
      : `rgba(26, 6, 10, ${0.14 + rand() * 0.22})`;
    ctx.lineWidth = 1.4 + rand() * 2.0;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * r0, cy + Math.sin(angle) * r0);
    ctx.lineTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
    ctx.stroke();
  }

  // Soft glossy deep pupil
  const pupilR = irisR * 0.54;
  const pupilGrad = ctx.createRadialGradient(cx, cy, pupilR * 0.1, cx, cy, pupilR);
  pupilGrad.addColorStop(0, '#040306');
  pupilGrad.addColorStop(0.85, '#09070d');
  pupilGrad.addColorStop(1, 'rgba(28, 6, 12, 0.92)');
  ctx.beginPath();
  ctx.arc(cx, cy, pupilR, 0, Math.PI * 2);
  ctx.fillStyle = pupilGrad;
  ctx.fill();

  // Signature Pixar soft dual catchlights!
  ctx.fillStyle = 'rgba(255, 255, 255, 0.97)';
  ctx.beginPath();
  ctx.ellipse(cx - irisR * 0.28, cy - irisR * 0.3, irisR * 0.24, irisR * 0.19, -0.42, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 252, 244, 0.88)';
  ctx.beginPath();
  ctx.arc(cx + irisR * 0.3, cy + irisR * 0.23, irisR * 0.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createPebbleBumpTexture(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = seededRandom(8871);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 2200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1.6 + rand() * 3.0;
    const v = 110 + Math.floor(rand() * 110);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgb(${v},${v},${v})`);
    g.addColorStop(1, 'rgba(110,110,110,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createBambooTextures() {
  const w = 256;
  const h = 512;
  const cColor = document.createElement('canvas');
  cColor.width = w;
  cColor.height = h;
  const ctx = cColor.getContext('2d');

  const cBump = document.createElement('canvas');
  cBump.width = w;
  cBump.height = h;
  const btx = cBump.getContext('2d');

  const rand = seededRandom(5512);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#4d9c40');
  grad.addColorStop(0.28, '#6dc050');
  grad.addColorStop(0.58, '#5eb046');
  grad.addColorStop(0.85, '#76c754');
  grad.addColorStop(1.0, '#438c39');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  btx.fillStyle = '#808080';
  btx.fillRect(0, 0, w, h);

  for (let i = 0; i < 420; i++) {
    const x = rand() * w;
    const lw = 0.8 + rand() * 1.8;
    const bright = rand() > 0.48;
    ctx.fillStyle = bright
      ? `rgba(176, 238, 122, ${0.09 + rand() * 0.14})`
      : `rgba(34, 86, 30, ${0.08 + rand() * 0.16})`;
    ctx.fillRect(x, 0, lw, h);

    btx.fillStyle = bright ? 'rgba(175,175,175,0.2)' : 'rgba(95,95,95,0.2)';
    btx.fillRect(x, 0, lw, h);
  }

  for (let i = 0; i < 140; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 1 + rand() * 2.5;
    ctx.fillStyle = `rgba(38, 76, 30, ${0.08 + rand() * 0.12})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(cColor);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

export function createBambooLeafTexture() {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, h, 0, 0);
  grad.addColorStop(0.0, '#2c7232');
  grad.addColorStop(0.35, '#429e44');
  grad.addColorStop(0.75, '#5ebd50');
  grad.addColorStop(1.0, '#8dd960');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(185, 242, 134, 0.3)';
  ctx.lineWidth = 1.4;
  for (let x = 8; x < w; x += 8) {
    ctx.beginPath();
    ctx.moveTo(w / 2 + (x - w / 2) * 0.2, h);
    ctx.quadraticCurveTo(x, h * 0.5, w / 2 + (x - w / 2) * 0.12, 0);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(204, 248, 152, 0.78)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(w / 2, h);
  ctx.lineTo(w / 2, 0);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const grad = ctx.createRadialGradient(cx, cx, size * 0.05, cx, cx, size * 0.5);
  grad.addColorStop(0.0, 'rgba(32, 24, 22, 0.44)');
  grad.addColorStop(0.4, 'rgba(42, 30, 26, 0.22)');
  grad.addColorStop(0.72, 'rgba(56, 42, 36, 0.07)');
  grad.addColorStop(1.0, 'rgba(56, 42, 36, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

export function createForestFloorTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = seededRandom(9001);

  ctx.fillStyle = '#33482d';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 10 + rand() * 34;
    const tone = rand();
    ctx.fillStyle =
      tone < 0.4
        ? `rgba(66, 98, 48, ${0.18 + rand() * 0.22})`
        : tone < 0.78
          ? `rgba(42, 58, 32, ${0.22 + rand() * 0.2})`
          : `rgba(104, 92, 56, ${0.14 + rand() * 0.16})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 1800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 3 + rand() * 8;
    const ang = rand() * Math.PI * 2;
    ctx.strokeStyle = rand() > 0.35
      ? `rgba(96, 138, 66, ${0.22 + rand() * 0.3})`
      : `rgba(148, 126, 70, ${0.2 + rand() * 0.25})`;
    ctx.lineWidth = 1 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  return tex;
}

export function createStudioEnvTexture(pmremGenerator, mode = 'studio') {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
  if (mode === 'studio') {
    skyGrad.addColorStop(0.0, '#fffaf2');
    skyGrad.addColorStop(0.45, '#f4e8d9');
    skyGrad.addColorStop(0.55, '#dfd0bf');
    skyGrad.addColorStop(1.0, '#b8a898');
  } else if (mode === 'forest') {
    skyGrad.addColorStop(0.0, '#d2e8d4');
    skyGrad.addColorStop(0.45, '#78a576');
    skyGrad.addColorStop(0.55, '#3b5a36');
    skyGrad.addColorStop(1.0, '#1e2f1c');
  } else {
    skyGrad.addColorStop(0.0, '#5a3d62');
    skyGrad.addColorStop(0.38, '#d97b5f');
    skyGrad.addColorStop(0.54, '#f8be82');
    skyGrad.addColorStop(0.65, '#4e2f34');
    skyGrad.addColorStop(1.0, '#1c1216');
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  const drawBox = (x, y, rx, ry, color) => {
    const g = ctx.createRadialGradient(x, y, rx * 0.1, x, y, Math.max(rx, ry));
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  if (mode === 'studio') {
    drawBox(w * 0.32, h * 0.28, 70, 48, 'rgba(255, 252, 244, 0.96)');
    drawBox(w * 0.72, h * 0.35, 58, 36, 'rgba(218, 232, 252, 0.72)');
  } else if (mode === 'forest') {
    drawBox(w * 0.3, h * 0.24, 64, 42, 'rgba(255, 248, 210, 0.95)');
    drawBox(w * 0.68, h * 0.3, 55, 35, 'rgba(182, 232, 185, 0.65)');
  } else {
    drawBox(w * 0.28, h * 0.42, 85, 52, 'rgba(255, 210, 148, 0.98)');
    drawBox(w * 0.75, h * 0.28, 60, 40, 'rgba(188, 134, 190, 0.55)');
  }

  const eqTex = new THREE.CanvasTexture(canvas);
  eqTex.mapping = THREE.EquirectangularReflectionMapping;
  eqTex.colorSpace = THREE.SRGBColorSpace;
  const rt = pmremGenerator.fromEquirectangular(eqTex);
  eqTex.dispose();
  return rt.texture;
}
