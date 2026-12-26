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
import { createPandaAnimator } from './animator.js';

const canvas = document.getElementById('scene-canvas');
const loader = document.getElementById('loader');
const statusText = document.getElementById('status-text');

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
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
camera.position.set(0.16, 1.48, 5.75);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.target.set(0, 1.02, 0);
controls.minDistance = 1.65;
controls.maxDistance = 10.5;
controls.maxPolarAngle = Math.PI * 0.495;
controls.minPolarAngle = 0.14;
controls.autoRotateSpeed = 1.45;
controls.update();

// Build procedural PBR textures once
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

// Build environment + lighting
const envManager = createEnvironmentManager({
  scene,
  renderer,
  sharedFurUniforms,
  textures,
});

// Build our high-quality lifelike 3D Panda!
const panda = createPandaRig({ sharedFurUniforms, textures });
scene.add(panda.root);

// Animation & micro-life engine
const animator = createPandaAnimator({ panda, sharedFurUniforms });

// Sparkle/heart puff particle emitter for poke interaction
const burstGroup = new THREE.Group();
scene.add(burstGroup);
const activeBursts = [];
const sparkleGeo = new THREE.OctahedronGeometry(0.045, 0);
const sparkleMatGold = new THREE.MeshBasicMaterial({ color: '#ffd978', transparent: true, opacity: 0.9 });
const sparkleMatLeaf = new THREE.MeshBasicMaterial({ color: '#6fd160', transparent: true, opacity: 0.9 });
const sparkleMatPink = new THREE.MeshBasicMaterial({ color: '#ff96ba', transparent: true, opacity: 0.9 });

function emitReactionBurst(origin) {
  const mats = [sparkleMatGold, sparkleMatLeaf, sparkleMatPink];
  for (let i = 0; i < 12; i++) {
    const mesh = new THREE.Mesh(sparkleGeo, mats[i % mats.length].clone());
    mesh.position.copy(origin);
    mesh.position.x += (Math.random() - 0.5) * 0.35;
    mesh.position.y += (Math.random() - 0.5) * 0.25;
    mesh.scale.setScalar(0.65 + Math.random() * 0.8);
    const angle = (i / 12) * Math.PI * 2 + Math.random() * 0.3;
    const speed = 0.8 + Math.random() * 0.9;
    burstGroup.add(mesh);
    activeBursts.push({
      mesh,
      vel: new THREE.Vector3(Math.cos(angle) * speed, 1.1 + Math.random() * 0.8, Math.sin(angle) * speed * 0.7),
      life: 0.85 + Math.random() * 0.35,
      maxLife: 1.0,
    });
  }
}

// Smooth camera preset transitions
const cameraPresets = {
  front: { pos: new THREE.Vector3(0.16, 1.48, 5.75), target: new THREE.Vector3(0, 1.02, 0) },
  closeup: { pos: new THREE.Vector3(0.1, 1.88, 2.75), target: new THREE.Vector3(0, 1.66, 0.2) },
  side: { pos: new THREE.Vector3(4.95, 1.42, 0.85), target: new THREE.Vector3(0, 1.02, 0) },
  back: { pos: new THREE.Vector3(-0.35, 1.62, -5.35), target: new THREE.Vector3(0, 1.02, 0) },
};

let camTransition = null;
function goToCameraPreset(name, instant = false) {
  const preset = cameraPresets[name];
  if (!preset) return;
  if (instant) {
    camera.position.copy(preset.pos);
    controls.target.copy(preset.target);
    controls.update();
    camTransition = null;
    return;
  }
  camTransition = {
    toPos: preset.pos.clone(),
    toTarget: preset.target.clone(),
  };
}

// Cancel smooth transition immediately when user drags manually
controls.addEventListener('start', () => {
  camTransition = null;
});

// Raycasting click-to-pet interaction
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
let downPos = { x: 0, y: 0 };

const pokeMessages = [
  'বাহ! পান্ডা খুব খুশি হয়েছে!',
  'হ্যালো বন্ধু! আরও খেলবে?',
  'মিষ্টি হাসি দিচ্ছে পান্ডা!',
  'বাঁশটা খুব মজার!',
];
let pokeMsgIdx = 0;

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
  const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
  if (dist > 7) return; // Ignore orbit drag!

  pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointerNDC, camera);
  const hits = raycaster.intersectObjects(panda.interactiveMeshes, false);
  if (hits.length > 0) {
    animator.triggerPoke();
    emitReactionBurst(hits[0].point.clone().add(new THREE.Vector3(0, 0.15, 0.1)));
    statusText.textContent = pokeMessages[pokeMsgIdx % pokeMessages.length];
    pokeMsgIdx++;
  }
});

// Wire HUD UI buttons
const animLabels = {
  wave: 'হ্যালো বলছে ও হাত নাড়ছে',
  happy: 'আনন্দে লাফাচ্ছে ও নাচছে',
  munch: 'মজা করে বাঁশ খাচ্ছে',
  curious: 'চারপাশে উঁকি দিয়ে দেখছে',
  sleep: 'শান্ত হয়ে ঘুমিয়ে আছে',
};

document.querySelectorAll('#anim-group .dock-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#anim-group .dock-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const anim = btn.dataset.anim;
    animator.setMode(anim);
    if (animLabels[anim]) statusText.textContent = animLabels[anim];
  });
});

document.querySelectorAll('#env-group .pill-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#env-group .pill-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    envManager.applyEnvironment(btn.dataset.env);
  });
});

document.querySelectorAll('#view-group .view-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#view-group .view-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    goToCameraPreset(btn.dataset.view);
  });
});

const autoRotateBtn = document.getElementById('btn-autorotate');
autoRotateBtn.addEventListener('click', () => {
  controls.autoRotate = !controls.autoRotate;
  autoRotateBtn.classList.toggle('active', controls.autoRotate);
  autoRotateBtn.setAttribute('aria-pressed', String(controls.autoRotate));
});

document.getElementById('btn-reset-cam').addEventListener('click', () => {
  controls.autoRotate = false;
  autoRotateBtn.classList.remove('active');
  autoRotateBtn.setAttribute('aria-pressed', 'false');
  document.querySelectorAll('#view-group .view-btn').forEach((b) => b.classList.toggle('active', b.dataset.view === 'front'));
  goToCameraPreset('front');
});

// Resize handler
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
});

// Expose tiny debug hook for automated visual verification
window.__pandaDebug = {
  setMode: (m) => {
    animator.setMode(m);
    document.querySelectorAll('#anim-group .dock-btn').forEach((b) => b.classList.toggle('active', b.dataset.anim === m));
  },
  setEnv: (e) => {
    envManager.applyEnvironment(e);
    document.querySelectorAll('#env-group .pill-btn').forEach((b) => b.classList.toggle('active', b.dataset.env === e));
  },
  setView: (v) => {
    goToCameraPreset(v, true);
    document.querySelectorAll('#view-group .view-btn').forEach((b) => b.classList.toggle('active', b.dataset.view === v));
  },
  poke: () => {
    animator.triggerPoke();
    emitReactionBurst(new THREE.Vector3(0, 1.5, 0.5));
  },
};

// Main loop
const clock = new THREE.Clock();
let firstFrame = true;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  animator.update(dt);
  envManager.update(elapsed, dt);

  // Smooth camera preset easing
  if (camTransition) {
    const f = 1 - Math.exp(-5.8 * dt);
    camera.position.lerp(camTransition.toPos, f);
    controls.target.lerp(camTransition.toTarget, f);
    if (
      camera.position.distanceTo(camTransition.toPos) < 0.015 &&
      controls.target.distanceTo(camTransition.toTarget) < 0.015
    ) {
      camTransition = null;
    }
  }

  // Update sparkle burst particles
  for (let i = activeBursts.length - 1; i >= 0; i--) {
    const p = activeBursts[i];
    p.life -= dt;
    p.vel.y -= 2.4 * dt;
    p.mesh.position.addScaledVector(p.vel, dt);
    p.mesh.rotation.x += dt * 4.5;
    p.mesh.rotation.y += dt * 3.8;
    const t = Math.max(0, p.life / p.maxLife);
    p.mesh.material.opacity = t;
    p.mesh.scale.setScalar(t * 0.95 + 0.1);
    if (p.life <= 0) {
      burstGroup.remove(p.mesh);
      p.mesh.material.dispose();
      activeBursts.splice(i, 1);
    }
  }

  controls.update();
  renderer.render(scene, camera);

  if (firstFrame) {
    firstFrame = false;
    loader.classList.add('hidden');
  }
}

animate();
