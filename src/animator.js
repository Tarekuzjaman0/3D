import * as THREE from 'three';

function damp(current, target, lambda, dt) {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));
}

/**
 * Lifelike hierarchical animation engine with:
 * - Natural chest/belly breathing & weight shift
 * - Asymmetric blinking & occasional double-blink
 * - Ear twitches & bamboo twig spring sway
 * - Cursor/touch gaze tracking (head + glossy pupils!)
 * - 5 smooth crossfading character states: wave, happy, munch, curious, sleep
 * - Poke/pet happy reaction burst
 */
export function createPandaAnimator({ panda, sharedFurUniforms }) {
  const j = panda.joints;
  const twigs = panda.heldBamboo.userData.animatedTwigs || [];

  let mode = 'wave';
  let elapsed = 0;
  let pokeTimer = 0;

  // Cursor normalized coordinates (-1..1) for smooth gaze tracking
  const pointerTarget = { x: 0, y: 0 };
  const pointerSmoothed = { x: 0, y: 0 };

  // Blink state machine
  let blinkTimer = 2.4;
  let blinkProgress = 0;
  let isBlinking = false;
  let doubleBlinkQueued = false;

  // Ear twitch state
  let twitchTimer = 3.2;
  let twitchSide = 1;
  let twitchTime = 0;

  // Target pose struct smoothly damped every frame
  const cur = {
    hipsY: 0.72,
    hipsRotX: 0,
    hipsRotY: -0.1,
    hipsRotZ: 0,
    torsoScaleX: 1,
    torsoScaleY: 1,
    torsoScaleZ: 1,
    headRotX: 0.03,
    headRotY: 0.1,
    headRotZ: 0.05,
    shRX: -0.22, shRY: 0.06, shRZ: -1.05,
    elRX: -0.12, elRY: 0.04, elRZ: -1.05,
    pawRX: 0.0, pawRY: 0.0, pawRZ: 0.08,
    shLX: -0.46, shLY: -0.14, shLZ: 0.22,
    elLX: -0.48, elLY: 0.06, elLZ: -0.44,
    pawLX: 0.05, pawLY: 0.16, pawLZ: -0.18,
    bambooRotX: 0.08, bambooRotY: 0.12, bambooRotZ: 0.34,
    mouthScaleY: 1,
    mouthScaleX: 1,
    tongueY: 0,
    eyeScaleOpen: 1,
    browLY: 0, browRY: 0,
    browLR: 0, browRR: 0,
    legScaleY: 1,
    tailRotX: 0, tailRotY: 0,
    noseScaleY: 1,
  };

  const setPointer = (nx, ny) => {
    pointerTarget.x = THREE.MathUtils.clamp(nx, -1, 1);
    pointerTarget.y = THREE.MathUtils.clamp(ny, -1, 1);
  };

  const setMode = (nextMode) => {
    mode = nextMode;
  };

  const triggerPoke = () => {
    pokeTimer = 1.05;
    isBlinking = true;
    blinkProgress = 0;
  };

  const update = (dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    elapsed += dt;
    sharedFurUniforms.uTime.value = elapsed;

    // Smooth cursor gaze tracking
    pointerSmoothed.x = damp(pointerSmoothed.x, pointerTarget.x, 4.5, dt);
    pointerSmoothed.y = damp(pointerSmoothed.y, pointerTarget.y, 4.5, dt);

    // Update blink timing
    blinkTimer -= dt;
    if (blinkTimer <= 0 && !isBlinking && mode !== 'sleep') {
      isBlinking = true;
      blinkProgress = 0;
      doubleBlinkQueued = Math.random() < 0.28;
      blinkTimer = 2.6 + Math.random() * 2.8;
    }

    let blinkAmount = 0;
    if (isBlinking) {
      blinkProgress += dt * 7.8;
      if (blinkProgress >= Math.PI) {
        if (doubleBlinkQueued) {
          doubleBlinkQueued = false;
          blinkProgress = 0;
        } else {
          isBlinking = false;
          blinkProgress = 0;
        }
      } else {
        blinkAmount = Math.sin(blinkProgress);
      }
    }

    // Independent cute ear twitch timing
    twitchTimer -= dt;
    if (twitchTimer <= 0) {
      twitchSide = Math.random() > 0.5 ? 1 : -1;
      twitchTime = 0.36;
      twitchTimer = 2.8 + Math.random() * 3.6;
    }
    let earTwitchL = 0;
    let earTwitchR = 0;
    if (twitchTime > 0) {
      twitchTime = Math.max(0, twitchTime - dt);
      const pulse = Math.sin((1 - twitchTime / 0.36) * Math.PI * 3) * (twitchTime / 0.36) * 0.22;
      if (twitchSide > 0) earTwitchL = pulse;
      else earTwitchR = pulse;
    }

    const breathSpeed = mode === 'sleep' ? 1.15 : mode === 'happy' ? 2.45 : 1.75;
    const breath = Math.sin(elapsed * breathSpeed);
    const breathAmp = mode === 'sleep' ? 0.042 : 0.024;

    const t = {
      hipsY: 0.72 + breath * 0.014,
      hipsRotX: breath * 0.022,
      hipsRotY: -0.1 + Math.sin(elapsed * 0.75) * 0.045,
      hipsRotZ: Math.sin(elapsed * 0.65) * 0.022,
      torsoScaleX: 1 + breath * breathAmp * 0.65,
      torsoScaleY: 1 + breath * breathAmp * 0.55,
      torsoScaleZ: 1 + breath * breathAmp * 1.15,
      headRotX: 0.03 + breath * 0.018 - pointerSmoothed.y * 0.14,
      headRotY: 0.1 + pointerSmoothed.x * 0.24,
      headRotZ: 0.05 + Math.sin(elapsed * 0.9) * 0.03,
      shRX: -0.22, shRY: 0.06, shRZ: -1.05,
      elRX: -0.12, elRY: 0.04, elRZ: -1.05,
      pawRX: 0.0, pawRY: 0.0, pawRZ: 0.08,
      shLX: -0.46, shLY: -0.14, shLZ: 0.22,
      elLX: -0.48, elLY: 0.06, elLZ: -0.44,
      pawLX: 0.05, pawLY: 0.16, pawLZ: -0.18,
      bambooRotX: 0.08, bambooRotY: 0.12, bambooRotZ: 0.34,
      mouthScaleY: 1.0 + breath * 0.04,
      mouthScaleX: 1.0,
      tongueY: Math.sin(elapsed * breathSpeed) * 0.004,
      eyeScaleOpen: 1.0,
      browLY: 0, browRY: 0,
      browLR: 0, browRR: 0,
      legScaleY: 1.0,
      tailRotX: Math.sin(elapsed * 1.8) * 0.06,
      tailRotY: Math.cos(elapsed * 1.4) * 0.08,
      noseScaleY: 1.0 + breath * 0.025,
    };

    if (mode === 'wave') {
      const wave = Math.sin(elapsed * 4.4);
      const waveSlow = Math.sin(elapsed * 2.2);
      t.shRZ = -1.06 + waveSlow * 0.06;
      t.elRZ = -1.05 + wave * 0.22;
      t.pawRZ = 0.08 + wave * 0.2;
      t.shLZ = 0.22 + Math.sin(elapsed * 1.1) * 0.03;
      t.bambooRotZ = 0.34 + Math.sin(elapsed * 1.1 + 0.5) * 0.035;
      t.browLY = 0.01 + Math.max(0, waveSlow) * 0.01;
      t.browRY = 0.01 + Math.max(0, waveSlow) * 0.01;
    } else if (mode === 'happy') {
      const bounce = Math.abs(Math.sin(elapsed * 5.2));
      const sway = Math.sin(elapsed * 2.6);
      t.hipsY = 0.7 + bounce * 0.085;
      t.hipsRotZ = sway * 0.1;
      t.hipsRotY = -0.05 + Math.sin(elapsed * 2.6) * 0.16;
      t.legScaleY = 0.96 + bounce * 0.08;
      t.headRotZ = -sway * 0.14;
      t.headRotX = -0.05 + bounce * 0.08;
      t.shRX = -0.25;
      t.shRZ = -1.28 + Math.sin(elapsed * 5.2) * 0.14;
      t.elRX = -0.14;
      t.elRZ = -0.86 + Math.sin(elapsed * 10.4) * 0.24;
      t.pawRZ = Math.sin(elapsed * 10.4) * 0.24;
      t.shLZ = 0.36 + sway * 0.12;
      t.elLZ = -0.56 - bounce * 0.12;
      t.bambooRotZ = 0.4 + sway * 0.14;
      t.mouthScaleY = 1.15 + bounce * 0.1;
      t.mouthScaleX = 1.08;
      t.eyeScaleOpen = 0.96;
      t.browLY = 0.025 + bounce * 0.012;
      t.browRY = 0.025 + bounce * 0.012;
      t.tailRotY = Math.sin(elapsed * 9.0) * 0.26;
    } else if (mode === 'munch') {
      const chew = Math.sin(elapsed * 6.8);
      const nod = Math.sin(elapsed * 3.4);
      t.hipsRotY = 0.06;
      t.headRotX = 0.12 + nod * 0.04;
      t.headRotY = 0.16 + Math.sin(elapsed * 1.4) * 0.06;
      t.headRotZ = -0.06 + nod * 0.03;
      t.shLX = -1.26 + Math.sin(elapsed * 3.4) * 0.05;
      t.shLY = -0.2;
      t.shLZ = 0.12;
      t.elLX = -0.58;
      t.elLZ = -0.78;
      t.pawLX = 0.12;
      t.pawLZ = -0.22;
      t.bambooRotX = 0.36;
      t.bambooRotY = -0.36;
      t.bambooRotZ = 0.3 + chew * 0.04;
      t.shRX = -0.18;
      t.shRZ = -0.68;
      t.elRX = -0.08;
      t.elRZ = -0.88;
      t.mouthScaleY = 0.78 + Math.abs(chew) * 0.32;
      t.mouthScaleX = 1.04 - Math.abs(chew) * 0.06;
      t.tongueY = chew * 0.008;
      t.eyeScaleOpen = 0.94;
      t.noseScaleY = 1.0 + Math.abs(chew) * 0.12;
      t.browLY = 0.006;
      t.browRY = 0.006;
      t.browLR = 0.08;
      t.browRR = -0.08;
    } else if (mode === 'curious') {
      const lookCycle = Math.sin(elapsed * 0.95);
      t.headRotZ = 0.24 * Math.sin(elapsed * 0.72);
      t.headRotY = lookCycle * 0.4 + pointerSmoothed.x * 0.15;
      t.headRotX = -0.06 + Math.sin(elapsed * 1.4) * 0.08;
      t.hipsRotZ = Math.sin(elapsed * 0.72) * 0.06;
      t.hipsRotY = lookCycle * 0.16;
      t.shRX = -0.2;
      t.shRZ = -0.86 + Math.sin(elapsed * 1.5) * 0.08;
      t.elRX = -0.1;
      t.elRZ = -0.82;
      t.mouthScaleY = 0.85;
      t.mouthScaleX = 0.92;
      t.browLY = 0.036;
      t.browRY = -0.008;
      t.browLR = -0.14;
      t.browRR = 0.16;
      t.eyeScaleOpen = 1.04;
    } else if (mode === 'sleep') {
      const doze = Math.sin(elapsed * 0.75);
      t.hipsY = 0.69 + breath * 0.016;
      t.hipsRotX = 0.08 + breath * 0.03;
      t.hipsRotZ = Math.sin(elapsed * 0.42) * 0.04;
      t.headRotX = 0.22 + Math.max(0, doze) * 0.08;
      t.headRotY = 0.04;
      t.headRotZ = 0.14 + Math.sin(elapsed * 0.4) * 0.04;
      t.shRX = -0.12;
      t.shRZ = -0.35;
      t.elRX = -0.1;
      t.elRZ = -0.28;
      t.shLX = -0.34;
      t.shLZ = 0.16;
      t.elLZ = -0.38;
      t.bambooRotZ = 0.22;
      t.eyeScaleOpen = 0.02;
      t.mouthScaleY = 0.48 + breath * 0.06;
      t.mouthScaleX = 0.82;
      t.browLY = -0.015;
      t.browRY = -0.015;
      t.browLR = 0.16;
      t.browRR = -0.16;
    }

    // Add playful reaction when clicked / poked!
    let pokeWaveBoost = 0;
    if (pokeTimer > 0) {
      pokeTimer = Math.max(0, pokeTimer - dt);
      const p = Math.sin((1 - pokeTimer / 1.05) * Math.PI);
      const wiggle = Math.sin(elapsed * 22.0) * (pokeTimer / 1.05);
      t.hipsY += p * 0.075;
      t.headRotZ += wiggle * 0.12;
      t.browLY += p * 0.048;
      t.browRY += p * 0.048;
      t.mouthScaleY += p * 0.22;
      t.shRZ -= p * 0.28;
      pokeWaveBoost = wiggle * 0.35;
      earTwitchL += wiggle * 0.2;
      earTwitchR -= wiggle * 0.2;
    }

    // Apply smooth exponential damping across all joints
    const k = 7.2;
    for (const key of Object.keys(t)) {
      cur[key] = damp(cur[key], t[key], k, dt);
    }

    // Commit to 3D rig hierarchy
    j.hipsPivot.position.y = cur.hipsY;
    j.hipsPivot.rotation.set(cur.hipsRotX, cur.hipsRotY, cur.hipsRotZ);

    j.torsoFur.scale.set(cur.torsoScaleX, cur.torsoScaleY, cur.torsoScaleZ);
    j.legR.legPivot.scale.y = cur.legScaleY;
    j.legL.legPivot.scale.y = cur.legScaleY;

    j.headPivot.rotation.set(cur.headRotX, cur.headRotY, cur.headRotZ);

    // Subtle natural ear bounce following hips/head motion
    const earLag = Math.sin(elapsed * 2.2 - 0.5) * 0.03;
    j.earR.rotation.z = 0.34 + earLag + earTwitchR;
    j.earL.rotation.z = -0.34 - earLag - earTwitchL;

    j.shoulderR.rotation.set(cur.shRX, cur.shRY, cur.shRZ);
    j.elbowR.rotation.set(cur.elRX, cur.elRY, cur.elRZ + pokeWaveBoost);
    j.pawR.rotation.set(cur.pawRX, cur.pawRY, cur.pawRZ);

    j.shoulderL.rotation.set(cur.shLX, cur.shLY, cur.shLZ);
    j.elbowL.rotation.set(cur.elLX, cur.elLY, cur.elLZ);
    j.pawL.rotation.set(cur.pawLX, cur.pawLY, cur.pawLZ);

    j.bambooPivot.rotation.set(cur.bambooRotX, cur.bambooRotY, cur.bambooRotZ);

    j.mouthPivot.scale.set(cur.mouthScaleX, cur.mouthScaleY, 1.0);
    j.tonguePivot.position.y = -0.095 + cur.tongueY;
    j.noseGroup.scale.y = cur.noseScaleY;

    j.tailPivot.rotation.set(cur.tailRotX, cur.tailRotY, 0);

    // Floating eyebrows
    j.browR.position.y = j.browR.userData.basePos.y + cur.browRY;
    j.browL.position.y = j.browL.userData.basePos.y + cur.browLY;
    j.browR.rotation.z = j.browR.userData.baseRotZ + cur.browRR;
    j.browL.rotation.z = j.browL.userData.baseRotZ + cur.browLR;

    // Glossy eyes gaze tracking + natural 3D eyelid blinking
    const gazeYaw = pointerSmoothed.x * 0.22;
    const gazePitch = -pointerSmoothed.y * 0.14;
    const effectiveOpen = Math.max(0.0, Math.min(1.0, cur.eyeScaleOpen * (1 - blinkAmount)));
    // Closed = 0.12, Wide open = -1.52 (clear vivid burgundy iris!)
    const upperAngle = THREE.MathUtils.lerp(0.12, -1.52, effectiveOpen);
    const lowerAngle = THREE.MathUtils.lerp(-0.1, 1.48, Math.min(1, effectiveOpen + 0.15));

    [j.eyeR, j.eyeL].forEach((eye) => {
      eye.ballPivot.rotation.y = damp(eye.ballPivot.rotation.y, gazeYaw, 10, dt);
      eye.ballPivot.rotation.x = damp(eye.ballPivot.rotation.x, gazePitch, 10, dt);
      eye.upperLidPivot.rotation.x = upperAngle;
      eye.lowerLidPivot.rotation.x = lowerAngle;
    });

    // Organic breeze sway on bamboo leaf twigs!
    for (const twig of twigs) {
      const ph = twig.userData.phase;
      twig.rotation.z = twig.userData.baseRotZ + Math.sin(elapsed * 2.1 + ph) * 0.065;
      twig.rotation.x = twig.userData.baseRotX + Math.cos(elapsed * 1.6 + ph) * 0.04;
    }

    // Feed subtle sway inertia into shell-fur shader so fur tips ripple alive!
    sharedFurUniforms.uSway.value.set(
      Math.sin(elapsed * 1.8) * 0.35 + (mode === 'happy' ? Math.sin(elapsed * 5.2) * 0.9 : 0),
      mode === 'happy' ? Math.cos(elapsed * 5.2) * 0.5 : 0,
      Math.cos(elapsed * 1.5) * 0.28
    );
  };

  return {
    update,
    setMode,
    setPointer,
    triggerPoke,
    getMode: () => mode,
  };
}
