import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  createFurPatternTexture,
  createEyeIrisTexture,
  createPebbleBumpTexture,
  createBambooTextures,
  createBambooLeafTexture,
  createContactShadowTexture,
  createForestFloorTexture,
} from './textures.js';
import { createSharedFurUniforms } from './fur.js';
import { createPandaRig } from './pandaModel.js';
import { createEnvironmentManager } from './environment.js';
import { createReactionFXManager } from './props.js';
import { createPandaAnimator } from './animator.js';
import { exportAnimatedGif, exportPngSticker } from './gifExporter.js';

const canvas = document.getElementById('scene-canvas');
const loader = document.getElementById('loader');
const statusText = document.getElementById('status-text');
const scorePill = document.getElementById('score-pill');
const scoreSlider = document.getElementById('score-slider');
const scoreReadout = document.getElementById('score-readout');
const exportToast = document.getElementById('export-toast');
const exportToastText = document.getElementById('export-toast-text');
const exportProgressFill = document.getElementById('export-progress-fill');
const btnExportGif = document.getElementById('btn-export-gif');
const btnExportPng = document.getElementById('btn-export-png');
const autoRotateBtn = document.getElementById('btn-autorotate');

const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
const toBn = (num) => String(num).replace(/\d/g, (d) => bnDigits[d]);

// Chorcha-style student exam result metadata mapped to each reaction state!
const reactionMeta = {
  legend: { label: 'সেরা!', badge: '৯৫%', msg: 'অসাধারণ! তুমি আজকের চ্যাম্পিয়ন!', score: 95 },
  excellent: { label: 'খুশি', badge: '৮২%', msg: 'দারুণ রেজাল্ট! খুব খুশি হয়েছি!', score: 82 },
  good: { label: 'ভালো', badge: '৬৮%', msg: 'ভালো করেছ! এভাবেই এগিয়ে যাও!', score: 68 },
  average: { label: 'চেষ্টা', badge: '৫২%', msg: 'চেষ্টা চালিয়ে যাও, পরের বার আরও ভালো!', score: 52 },
  worried: { label: 'চিন্তিত', badge: '৩৭%', msg: 'একটু খারাপ হয়েছে, কিন্তু হতাশ হয়ো না!', score: 37 },
  cry: { label: 'কান্না', badge: '১৮%', msg: 'মন খারাপ করো না, একসাথে আবার পড়ব!', score: 18 },
  love: { label: 'ভালোবাসা', badge: 'স্ট্রিক', msg: 'অসাধারণ ধারাবাহিকতা! ভালোবাসা!', score: null },
  study: { label: 'পড়াশোনা', badge: 'প্রস্তুতি', msg: 'চলো আজ নতুন কিছু শিখি!', score: null },
  bamboo: { label: 'বাঁশ', badge: 'মাসকট', msg: 'হ্যালো বন্ধু! আমি তোমার পান্ডা!', score: null },
};

function scoreToReaction(score) {
  if (score >= 90) return 'legend';
  if (score >= 75) return 'excellent';
  if (score >= 60) return 'good';
  if (score >= 45) return 'average';
  if (score >= 30) return 'worried';
  return 'cry';
}

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  34,
  window.innerWidth / window.innerHeight,
  0.1,
  60
);
camera.position.set(0.12, 1.38, 5.75);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.target.set(0, 1.06, 0);
controls.minDistance = 1.8;
controls.maxDistance = 10.0;
controls.maxPolarAngle = Math.PI * 0.495;
controls.minPolarAngle = 0.14;
controls.autoRotateSpeed = 1.4;
controls.update();

const textures = {
  furPattern: createFurPatternTexture(256),
  eyeIris: createEyeIrisTexture(),
  pebbleBump: createPebbleBumpTexture(256),
  bamboo: createBambooTextures(),
  bambooLeaf: createBambooLeafTexture(),
  contactShadow: createContactShadowTexture(),
  forestFloor: createForestFloorTexture(),
};

const sharedFurUniforms = createSharedFurUniforms(textures.furPattern);

const envManager = createEnvironmentManager({
  scene,
  renderer,
  sharedFurUniforms,
  textures,
});

const panda = createPandaRig({ sharedFurUniforms, textures });
scene.add(panda.root);

// Dynamic 3D reaction FX (tears, sweat, bulb, confetti, stars, hearts!)
const fxManager = createReactionFXManager({
  scene,
  headPivot: panda.joints.headPivot,
});

const animator = createPandaAnimator({ panda, sharedFurUniforms, fxManager });

function setActiveReaction(mode, explicitScore = null) {
  const meta = reactionMeta[mode] || reactionMeta.legend;
  animator.setMode(mode);

  document.querySelectorAll('#anim-group .dock-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.anim === mode);
  });

  scorePill.className = `score-pill tier-${mode}`;
  if (explicitScore !== null) {
    const pct = `${toBn(explicitScore)}%`;
    scorePill.textContent = pct;
    scoreReadout.textContent = pct;
  } else {
    scorePill.textContent = meta.badge;
    if (meta.score !== null) {
      scoreSlider.value = meta.score;
      scoreReadout.textContent = `${toBn(meta.score)}%`;
    }
  }
  statusText.textContent = meta.msg;
}

// Initialize on Champion Victory pose (no bamboo — pure Chorcha-style sticker!)
setActiveReaction('legend', 95);

// Score slider interaction
scoreSlider.addEventListener('input', () => {
  const val = Number(scoreSlider.value);
  const mode = scoreToReaction(val);
  setActiveReaction(mode, val);
});

// Reaction mood pills
document.querySelectorAll('#anim-group .dock-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    setActiveReaction(btn.dataset.anim, null);
  });
});

// Background switcher
const envBgColors = {
  white: '#ffffff',
  studio: '#efe4d6',
  forest: '#86ab85',
  sunset: '#c97157',
  transparent: null,
};

document.querySelectorAll('#env-group .pill-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#env-group .pill-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    envManager.applyEnvironment(btn.dataset.env);
  });
});

// Auto-rotate toggle
autoRotateBtn.addEventListener('click', () => {
  controls.autoRotate = !controls.autoRotate;
  autoRotateBtn.classList.toggle('active', controls.autoRotate);
  autoRotateBtn.setAttribute('aria-pressed', String(controls.autoRotate));
});

// Pointer gaze tracking + click-to-pet reaction
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
let downPos = { x: 0, y: 0 };

window.addEventListener('pointermove', (e) => {
  const nx = (e.clientX / window.innerWidth) * 2 - 1;
  const ny = -(e.clientY / window.innerHeight) * 2 + 1;
  animator.setPointer(nx, ny);
});

canvas.addEventListener('pointerdown', (e) => {
  downPos.x = e.clientX;
  downPos.y = e.clientY;
});

canvas.addEventListener('pointerup', (e) => {
  if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 7) return;
  pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointerNDC, camera);
  const hits = raycaster.intersectObjects(panda.interactiveMeshes, false);
  if (hits.length > 0) {
    animator.triggerPoke();
  }
});

// --- Export Animated .GIF & .PNG Sticker ---
let isExporting = false;

function showToast(text, pct = 0) {
  exportToast.classList.remove('hidden');
  exportToastText.textContent = text;
  exportProgressFill.style.width = `${Math.round(pct * 100)}%`;
}

function hideToast(delay = 1400) {
  setTimeout(() => exportToast.classList.add('hidden'), delay);
}

btnExportGif.addEventListener('click', async () => {
  if (isExporting) return;
  isExporting = true;
  btnExportGif.disabled = true;
  btnExportPng.disabled = true;

  const mode = animator.getMode();
  const envMode = envManager.getMode();
  const isTransparent = envMode === 'transparent';
  const bgColorHex = envBgColors[envMode] || '#ffffff';

  showToast(`GIF তৈরি হচ্ছে… ০%`, 0.02);

  try {
    const res = await exportAnimatedGif({
      renderer,
      scene,
      camera,
      controls,
      stepAnimation: (dt) => {
        animator.update(dt);
        envManager.update(sharedFurUniforms.uTime.value, dt);
      },
      size: 380,
      fps: 12,
      durationSec: 2.0,
      transparent: isTransparent,
      bgColorHex,
      filename: `panda-${mode}.gif`,
      onProgress: (p) => {
        showToast(`GIF তৈরি হচ্ছে… ${toBn(Math.round(p * 100))}%`, p);
      },
    });
    const kb = Math.round(res.sizeBytes / 1024);
    showToast(`ডাউনলোড সম্পন্ন! (${toBn(kb)} KB)`, 1);
    hideToast(2200);
  } catch (err) {
    console.error('GIF export failed:', err);
    showToast('GIF তৈরিতে সমস্যা হয়েছে', 0);
    hideToast(2200);
  } finally {
    isExporting = false;
    btnExportGif.disabled = false;
    btnExportPng.disabled = false;
  }
});

btnExportPng.addEventListener('click', async () => {
  if (isExporting) return;
  isExporting = true;
  btnExportPng.disabled = true;
  const mode = animator.getMode();
  const isTransparent = envManager.getMode() === 'transparent';

  try {
    showToast('PNG স্টিকার তৈরি হচ্ছে…', 0.65);
    await exportPngSticker({
      renderer,
      scene,
      camera,
      controls,
      size: 1024,
      transparent: isTransparent,
      filename: `panda-${mode}.png`,
    });
    showToast('PNG ডাউনলোড সম্পন্ন!', 1);
    hideToast(1600);
  } catch (err) {
    console.error('PNG export failed:', err);
    showToast('PNG তৈরিতে সমস্যা হয়েছে', 0);
    hideToast(1800);
  } finally {
    isExporting = false;
    btnExportPng.disabled = false;
  }
});

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
});

// Clean debug hook for visual inspection
window.__pandaDebug = {
  setMode: (m) => setActiveReaction(m, null),
  setScore: (s) => {
    scoreSlider.value = s;
    setActiveReaction(scoreToReaction(s), s);
  },
  setEnv: (e) => {
    envManager.applyEnvironment(e);
    document.querySelectorAll('#env-group .pill-btn').forEach((b) => b.classList.toggle('active', b.dataset.env === e));
  },
};

const clock = new THREE.Clock();
let firstFrame = true;

function animate() {
  requestAnimationFrame(animate);
  if (isExporting) return; // GIF exporter drives deterministic frames!

  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  animator.update(dt);
  envManager.update(elapsed, dt);

  controls.update();
  renderer.render(scene, camera);

  if (firstFrame) {
    firstFrame = false;
    loader.classList.add('hidden');
  }
}

animate();
