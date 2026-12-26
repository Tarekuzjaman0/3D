import * as THREE from 'three';

function damp(current, target, lambda, dt) {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));
}

/**
 * Computes a realistic Pixar jump cycle over normalized phase u in [0, 1]:
 * - [0.00..0.18]: Anticipation squat (hips down, squash Y < 1, feet planted!)
 * - [0.18..0.82]: Parabolic gravity jump arc (launch stretch -> apex hang -> landing stretch!)
 * - [0.82..1.00]: Cushion landing squash absorbing momentum!
 */
function samplePixarJump(u) {
  if (u < 0.18) {
    const p = u / 0.18;
    const ease = Math.sin(p * Math.PI);
    return { y: -0.095 * ease, squashY: 1 - 0.13 * ease, air: 0, velY: -0.4 * ease };
  }
  if (u < 0.82) {
    const p = (u - 0.18) / 0.64; // 0..1 airborne
    const height = 4 * p * (1 - p); // pure parabolic gravity arc!
    const velY = 4 * (1 - 2 * p);
    // Stretch on takeoff & landing, relax slightly near apex hang-time
    const stretch = 1 + (0.14 - 0.08 * height) * (1 - 0.5 * Math.pow(p - 0.5, 2));
    return { y: height * 0.34, squashY: stretch, air: height, velY };
  }
  const p = (u - 0.82) / 0.18;
  const ease = Math.sin(p * Math.PI);
  return { y: -0.075 * ease, squashY: 1 - 0.11 * ease, air: 0, velY: -0.35 * ease };
}

/**
 * Pixar-grade organic animation engine with:
 * - True volume-preserving Squash & Stretch + Anticipation + Cushion Landing!
 * - Real lifting/tucking hind legs & toes during jumps (NO frozen robot pistons!)
 * - Secondary spring-damper physics on hoodie drawstrings, grad tassel, cape & ears!
 * - Natural eye saccades, asymmetric blinking & smooth head/torso overlapping lag!
 */
export function createPandaAnimator({ panda, sharedFurUniforms, fxManager }) {
  const j = panda.joints;
  const wardrobe = panda.wardrobe;
  const twigs = panda.heldBamboo.userData.animatedTwigs || [];

  let mode = 'legend';
  let elapsed = 0;
  let pokeTimer = 0;
  let prevHipsY = 0.72;

  const pointerTarget = { x: 0, y: 0 };
  const pointerSmoothed = { x: 0, y: 0 };

  // Subtle alive eye saccades (so eyes never stare rigidly like a mannequin!)
  let saccadeTimer = 1.6;
  const saccadeTarget = { x: 0, y: 0 };
  const saccadeSmoothed = { x: 0, y: 0 };

  let blinkTimer = 2.4;
  let blinkProgress = 0;
  let isBlinking = false;
  let doubleBlinkQueued = false;

  let twitchTimer = 3.0;
  let twitchSide = 1;
  let twitchTime = 0;

  // Delayed head lag state for authentic Pixar overlapping action!
  let headLagX = 0;
  let headLagZ = 0;
  let headVelX = 0;
  let headVelZ = 0;

  const cur = {
    hipsY: 0.72,
    hipsRotX: 0,
    hipsRotY: 0,
    hipsRotZ: 0,
    torsoSquashY: 1,
    headRotX: 0,
    headRotY: 0,
    headRotZ: 0,
    shRX: -0.25, shRY: 0.08, shRZ: -2.05,
    elRX: -0.1, elRY: 0.04, elRZ: -0.55,
    pawRX: 0.0, pawRY: 0.0, pawRZ: 0.0,
    shLX: -0.25, shLY: -0.08, shLZ: 2.05,
    elLX: -0.1, elLY: -0.04, elLZ: 0.55,
    pawLX: 0.0, pawLY: 0.0, pawLZ: 0.0,
    legRY: 0.56, legLY: 0.56,
    legRRotX: 0, legLRotX: 0,
    legRRotZ: 0, legLRotZ: 0,
    footRRotX: 0, footLRotX: 0,
    bambooRotX: 0.08, bambooRotY: 0.12, bambooRotZ: 0.34,
    mouthScaleY: 1,
    mouthScaleX: 1,
    sadMouthScaleY: 1,
    tongueY: 0,
    eyeScaleOpen: 1,
    browLY: 0, browRY: 0,
    browLR: 0, browRR: 0,
    tailRotX: 0, tailRotY: 0,
    noseScaleY: 1,
    blushOpacity: 0.28,
  };

  const applyPropVisibility = () => {
    j.trophyPivot.visible = mode === 'legend';
    j.bookPivot.visible = mode === 'study' || mode === 'average';
    j.bambooPivot.visible = mode === 'bamboo';
    j.gripCurl.visible = mode === 'bamboo';
    j.palmL.visible = mode !== 'bamboo';

    const showSad = mode === 'cry' || mode === 'worried';
    const showNeutral = mode === 'study' || mode === 'average';
    j.mouthPivot.visible = !showSad && !showNeutral;
    j.sadMouthPivot.visible = showSad;
    j.neutralMouthPivot.visible = showNeutral;

    if (wardrobe) wardrobe.syncAccessories(mode);
  };

  const setPointer = (nx, ny) => {
    pointerTarget.x = THREE.MathUtils.clamp(nx, -1, 1);
    pointerTarget.y = THREE.MathUtils.clamp(ny, -1, 1);
  };

  const setMode = (nextMode) => {
    mode = nextMode;
    applyPropVisibility();
  };

  const triggerPoke = () => {
    pokeTimer = 0.9;
    isBlinking = true;
    blinkProgress = 0;
  };

  applyPropVisibility();

  const update = (dtRaw) => {
    const dt = Math.min(dtRaw, 0.085);
    elapsed += dt;
    sharedFurUniforms.uTime.value = elapsed;

    pointerSmoothed.x = damp(pointerSmoothed.x, pointerTarget.x, 4.5, dt);
    pointerSmoothed.y = damp(pointerSmoothed.y, pointerTarget.y, 4.5, dt);

    // Subtle alive eye saccades
    saccadeTimer -= dt;
    if (saccadeTimer <= 0) {
      saccadeTarget.x = (Math.random() - 0.5) * 0.14;
      saccadeTarget.y = (Math.random() - 0.5) * 0.09;
      saccadeTimer = 1.4 + Math.random() * 2.2;
    }
    saccadeSmoothed.x = damp(saccadeSmoothed.x, saccadeTarget.x, 12, dt);
    saccadeSmoothed.y = damp(saccadeSmoothed.y, saccadeTarget.y, 12, dt);

    // Asymmetric natural blinking
    blinkTimer -= dt;
    if (blinkTimer <= 0 && !isBlinking && mode !== 'cry') {
      isBlinking = true;
      blinkProgress = 0;
      doubleBlinkQueued = Math.random() < 0.25;
      blinkTimer = 2.4 + Math.random() * 2.6;
    }
    let blinkAmount = 0;
    if (isBlinking) {
      blinkProgress += dt * 8.2;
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

    // Ear twitch
    twitchTimer -= dt;
    if (twitchTimer <= 0) {
      twitchSide = Math.random() > 0.5 ? 1 : -1;
      twitchTime = 0.34;
      twitchTimer = 2.6 + Math.random() * 3.4;
    }
    let earTwitchL = 0;
    let earTwitchR = 0;
    if (twitchTime > 0) {
      twitchTime = Math.max(0, twitchTime - dt);
      const pulse = Math.sin((1 - twitchTime / 0.34) * Math.PI * 3) * (twitchTime / 0.34) * 0.22;
      if (twitchSide > 0) earTwitchL = pulse;
      else earTwitchR = pulse;
    }

    const breathSpeed = mode === 'cry' ? 3.2 : 1.75;
    const breath = Math.sin(elapsed * breathSpeed);

    const t = {
      hipsY: 0.72 + breath * 0.016,
      hipsRotX: breath * 0.025,
      hipsRotY: Math.sin(elapsed * 0.85) * 0.055,
      hipsRotZ: Math.sin(elapsed * 0.7) * 0.028,
      torsoSquashY: 1 + breath * 0.022,
      headRotX: 0.02 + breath * 0.018 - pointerSmoothed.y * 0.12,
      headRotY: pointerSmoothed.x * 0.2,
      headRotZ: Math.sin(elapsed * 0.95) * 0.04,
      shRX: -0.22, shRY: 0.06, shRZ: -1.05,
      elRX: -0.12, elRY: 0.04, elRZ: -1.05,
      pawRX: 0.0, pawRY: 0.0, pawRZ: 0.08,
      shLX: -0.22, shLY: -0.06, shLZ: 0.32,
      elLX: -0.16, elLY: 0.0, elLZ: 0.25,
      pawLX: 0.0, pawLY: 0.0, pawLZ: 0.0,
      legRY: 0.56, legLY: 0.56,
      legRRotX: 0, legLRotX: 0,
      legRRotZ: 0, legLRotZ: 0,
      footRRotX: 0, footLRotX: 0,
      bambooRotX: 0.08, bambooRotY: 0.12, bambooRotZ: 0.34,
      mouthScaleY: 1.0 + breath * 0.04,
      mouthScaleX: 1.0,
      sadMouthScaleY: 1.0,
      tongueY: Math.sin(elapsed * breathSpeed) * 0.004,
      eyeScaleOpen: 1.0,
      browLY: 0, browRY: 0,
      browLR: 0, browRR: 0,
      tailRotX: Math.sin(elapsed * 2.1) * 0.07,
      tailRotY: Math.cos(elapsed * 1.5) * 0.1,
      noseScaleY: 1.0 + breath * 0.02,
      blushOpacity: 0.28,
    };

    let earDroop = 0;

    if (mode === 'legend') {
      // REAL Pixar parabolic jump with anticipation squat, lift-off stretch & tucking feet!
      const u = (elapsed * 1.05) % 1;
      const jmp = samplePixarJump(u);
      const sway = Math.sin(elapsed * Math.PI * 1.05);

      t.hipsY = 0.72 + jmp.y;
      t.torsoSquashY = jmp.squashY;
      t.hipsRotZ = sway * 0.11;
      t.hipsRotY = sway * 0.16;
      t.hipsRotX = -jmp.air * 0.08 + (1 - jmp.squashY) * 0.25;

      // Feet actually LIFT off the floor & toes point playfully during airborne phase!
      t.legRY = 0.56 + jmp.air * 0.32;
      t.legLY = 0.56 + jmp.air * 0.28;
      t.legRRotX = -jmp.air * 0.24;
      t.legLRotX = jmp.air * 0.14;
      t.legRRotZ = -jmp.air * 0.14;
      t.legLRotZ = jmp.air * 0.14;
      t.footRRotX = jmp.air * 0.42;
      t.footLRotX = jmp.air * 0.36;

      t.headRotX = -0.06 - jmp.velY * 0.03;
      t.headRotZ = -sway * 0.14;

      // Right arm holds golden trophy HIGH skyward with lively swing!
      t.shRX = -0.18;
      t.shRZ = -2.28 - jmp.air * 0.14;
      t.elRX = -0.08;
      t.elRZ = -0.8 + Math.sin(elapsed * Math.PI * 2.1) * 0.12;
      t.pawRZ = -0.04;

      // Left arm pumps cheerfully!
      t.shLX = -0.22;
      t.shLZ = 2.12 + sway * 0.22 + jmp.air * 0.18;
      t.elLX = -0.08;
      t.elLZ = 0.62 + Math.cos(elapsed * Math.PI * 2.1) * 0.22;

      t.mouthScaleY = 1.18 + jmp.air * 0.18;
      t.mouthScaleX = 1.08 + jmp.air * 0.06;
      t.browLY = 0.032 + jmp.air * 0.018;
      t.browRY = 0.032 + jmp.air * 0.018;
      t.blushOpacity = 0.52;
      t.tailRotY = Math.sin(elapsed * 10.5) * 0.32;
    } else if (mode === 'excellent') {
      // Energetic alternating side-hop + joyful rhythmic CLAP!
      const u = (elapsed * 1.35) % 1;
      const jmp = samplePixarJump(u);
      const clap = Math.sin(elapsed * Math.PI * 5.4);
      const sway = Math.sin(elapsed * Math.PI * 1.35);

      t.hipsY = 0.72 + jmp.y * 0.68;
      t.torsoSquashY = THREE.MathUtils.lerp(1, jmp.squashY, 0.75);
      t.hipsRotZ = sway * 0.095;
      t.hipsRotY = sway * 0.14;

      t.legRY = 0.56 + jmp.air * 0.18;
      t.legLY = 0.56 + jmp.air * 0.18;
      t.footRRotX = jmp.air * 0.25;
      t.footLRotX = jmp.air * 0.25;

      t.headRotZ = -sway * 0.12;
      t.headRotX = -0.02 + Math.sin(elapsed * Math.PI * 2.7) * 0.05;

      t.shRX = -1.16;
      t.shRY = -0.18;
      t.shRZ = -0.42 + clap * 0.18;
      t.elRX = -0.25;
      t.elRZ = -0.68 + clap * 0.25;
      t.pawRY = 0.28;

      t.shLX = -1.16;
      t.shLY = 0.18;
      t.shLZ = 0.42 - clap * 0.18;
      t.elLX = -0.25;
      t.elLZ = 0.68 - clap * 0.25;
      t.pawLY = -0.28;

      t.mouthScaleY = 1.12 + jmp.air * 0.12;
      t.eyeScaleOpen = 0.94;
      t.browLY = 0.024 + jmp.air * 0.012;
      t.browRY = 0.024 + jmp.air * 0.012;
      t.blushOpacity = 0.46;
      t.tailRotY = Math.sin(elapsed * 8.0) * 0.26;
    } else if (mode === 'good') {
      // Friendly natural weight-shifted wave + confident warm nod!
      const wave = Math.sin(elapsed * Math.PI * 2.2);
      const shift = Math.sin(elapsed * Math.PI * 0.7);
      t.hipsRotY = -0.06 + shift * 0.08;
      t.hipsRotZ = shift * 0.045;
      t.torsoSquashY = 1 + Math.sin(elapsed * Math.PI * 1.4) * 0.03;
      t.headRotX = 0.04 + Math.sin(elapsed * Math.PI * 1.1) * 0.065;
      t.headRotZ = 0.08 + shift * 0.05;
      t.shRX = -0.22;
      t.shRZ = -1.12 + Math.sin(elapsed * Math.PI * 1.1) * 0.08;
      t.elRX = -0.1;
      t.elRZ = -1.02 + wave * 0.28;
      t.pawRZ = 0.08 + wave * 0.24;
      t.shLX = -0.16;
      t.shLZ = 0.28;
      t.elLZ = 0.18;
      t.browLY = 0.016;
      t.browRY = 0.016;
      t.blushOpacity = 0.36;
    } else if (mode === 'average') {
      const nod = Math.sin(elapsed * Math.PI * 1.0);
      t.hipsRotZ = Math.sin(elapsed * Math.PI * 0.5) * 0.045;
      t.torsoSquashY = 1 + Math.sin(elapsed * Math.PI * 1.0) * 0.025;
      t.headRotZ = 0.18 * Math.sin(elapsed * Math.PI * 0.5);
      t.headRotX = 0.08 + nod * 0.04;
      t.shRX = -0.96; t.shRZ = -0.02; t.elRX = -0.42; t.elRZ = -0.58;
      t.shLX = -0.96; t.shLZ = 0.02; t.elLX = -0.42; t.elLZ = 0.58;
      t.browLY = 0.022; t.browRY = 0.004; t.browLR = -0.1; t.browRR = 0.1;
      t.eyeScaleOpen = 1.02;
    } else if (mode === 'worried') {
      const sigh = Math.sin(elapsed * Math.PI * 0.75);
      t.hipsY = 0.69 + sigh * 0.016;
      t.torsoSquashY = 0.96 + sigh * 0.028;
      t.hipsRotX = 0.1;
      t.hipsRotZ = Math.sin(elapsed * Math.PI * 0.6) * 0.05;
      t.headRotX = 0.22 + sigh * 0.045;
      t.headRotZ = Math.sin(elapsed * Math.PI * 0.6) * 0.09;
      t.shRX = -0.35; t.shRZ = -0.22; t.elRX = -0.25; t.elRZ = -0.18;
      t.shLX = -0.35; t.shLZ = 0.22; t.elLX = -0.25; t.elLZ = 0.18;
      t.browLY = 0.012; t.browRY = 0.012; t.browLR = 0.36; t.browRR = -0.36;
      t.sadMouthScaleY = 0.68 + Math.sin(elapsed * Math.PI * 1.0) * 0.08;
      t.eyeScaleOpen = 0.84;
      earDroop = 0.28;
      t.blushOpacity = 0.1;
    } else if (mode === 'cry') {
      // Soft trembling sob with organic chest heave & streaming 3D tears!
      const sob = Math.sin(elapsed * Math.PI * 4.2);
      const sway = Math.sin(elapsed * Math.PI * 1.0);
      t.hipsY = 0.69 + Math.abs(sob) * 0.03;
      t.torsoSquashY = 0.95 + Math.abs(sob) * 0.05;
      t.hipsRotX = 0.12 + sob * 0.03;
      t.hipsRotZ = sway * 0.08;
      t.headRotX = 0.16 + sob * 0.06;
      t.headRotZ = sway * 0.12;
      t.shRX = -1.32; t.shRZ = -0.58; t.elRX = -0.62 + sob * 0.1; t.elRZ = -1.38 + sob * 0.12;
      t.shLX = -1.32; t.shLZ = 0.58; t.elLX = -0.62 - sob * 0.1; t.elLZ = 1.38 - sob * 0.12;
      t.browLY = 0.025; t.browRY = 0.025; t.browLR = 0.48; t.browRR = -0.48;
      t.sadMouthScaleY = 1.18 + Math.abs(sob) * 0.24;
      t.eyeScaleOpen = 0.24 + Math.abs(sob) * 0.06;
      earDroop = 0.44 + Math.abs(sob) * 0.06;
      t.blushOpacity = 0.22;
    } else if (mode === 'love') {
      const sway = Math.sin(elapsed * Math.PI * 2.0);
      const bounce = Math.abs(Math.sin(elapsed * Math.PI * 2.0));
      t.hipsY = 0.72 + bounce * 0.065;
      t.torsoSquashY = 0.97 + bounce * 0.07;
      t.hipsRotZ = sway * 0.1;
      t.headRotZ = sway * 0.16;
      t.headRotX = -0.02 + bounce * 0.05;
      t.shRX = -1.08; t.shRZ = -0.56; t.elRX = -0.42; t.elRZ = -1.12 + Math.sin(elapsed * Math.PI * 2.0) * 0.08;
      t.shLX = -1.08; t.shLZ = 0.56; t.elLX = -0.42; t.elLZ = 1.12 - Math.sin(elapsed * Math.PI * 2.0) * 0.08;
      t.mouthScaleY = 1.14 + bounce * 0.08;
      t.blushOpacity = 0.78 + bounce * 0.12;
      t.browLY = 0.022; t.browRY = 0.022;
      t.tailRotY = Math.sin(elapsed * 7.5) * 0.28;
    } else if (mode === 'study') {
      const read = Math.sin(elapsed * Math.PI * 1.0);
      t.hipsRotY = -0.04;
      t.headRotX = 0.18 + read * 0.04;
      t.headRotY = Math.sin(elapsed * Math.PI * 0.5) * 0.2;
      t.headRotZ = Math.sin(elapsed * Math.PI * 0.5) * 0.06;
      t.shRX = -0.98; t.shRZ = -0.02; t.elRX = -0.44; t.elRZ = -0.62;
      t.shLX = -0.98; t.shLZ = 0.02; t.elLX = -0.44; t.elLZ = 0.62;
      t.browLY = 0.008; t.browRY = 0.008;
      t.eyeScaleOpen = 0.96;
      t.blushOpacity = 0.22;
    } else if (mode === 'bamboo') {
      const wave = Math.sin(elapsed * 4.4);
      t.hipsRotY = -0.1;
      t.headRotY = 0.1 + pointerSmoothed.x * 0.16;
      t.shRX = -0.22; t.shRZ = -1.06 + Math.sin(elapsed * 2.2) * 0.06;
      t.elRX = -0.12; t.elRZ = -1.05 + wave * 0.24; t.pawRZ = 0.08 + wave * 0.22;
      t.shLX = -0.46; t.shLY = -0.14; t.shLZ = 0.22;
      t.elLX = -0.48; t.elLY = 0.06; t.elLZ = -0.44;
      t.pawLX = 0.05; t.pawLY = 0.16; t.pawLZ = -0.18;
      t.bambooRotX = 0.08; t.bambooRotY = 0.12; t.bambooRotZ = 0.34 + Math.sin(elapsed * 1.1) * 0.035;
      t.blushOpacity = 0.34;
    }

    // Playful poke bounce
    let pokeWaveBoost = 0;
    if (pokeTimer > 0) {
      pokeTimer = Math.max(0, pokeTimer - dt);
      const p = Math.sin((1 - pokeTimer / 0.9) * Math.PI);
      const wiggle = Math.sin(elapsed * 22.0) * (pokeTimer / 0.9);
      t.hipsY += p * 0.1;
      t.torsoSquashY += p * 0.08;
      t.headRotZ += wiggle * 0.14;
      t.browLY += p * 0.04;
      t.browRY += p * 0.04;
      pokeWaveBoost = wiggle * 0.28;
      earTwitchL += wiggle * 0.2;
      earTwitchR -= wiggle * 0.2;
    }

    const k = 9.0;
    for (const key of Object.keys(t)) {
      cur[key] = damp(cur[key], t[key], k, dt);
    }

    // Compute vertical velocity for secondary physics (drawstrings, cape, tassel, ears!)
    const velocityY = THREE.MathUtils.clamp((cur.hipsY - prevHipsY) / Math.max(dt, 0.008), -2.5, 2.5);
    prevHipsY = cur.hipsY;

    // Spring-damper head overlapping lag (creates genuine Pixar organic weight!)
    const springK = 85;
    const dampD = 9.5;
    const ax = (cur.hipsRotX * 0.35 - headLagX) * springK - headVelX * dampD;
    const az = (-cur.hipsRotZ * 0.35 - headLagZ) * springK - headVelZ * dampD;
    headVelX += ax * dt;
    headVelZ += az * dt;
    headLagX += headVelX * dt;
    headLagZ += headVelZ * dt;

    // Volume-preserving Squash & Stretch! (when taller, slimmer; when squashed, wider!)
    const sy = THREE.MathUtils.clamp(cur.torsoSquashY, 0.85, 1.18);
    const sxz = 1 / Math.sqrt(sy);

    j.hipsPivot.position.y = cur.hipsY;
    j.hipsPivot.rotation.set(cur.hipsRotX, cur.hipsRotY, cur.hipsRotZ);
    j.torsoFur.scale.set(sxz, sy, sxz);

    // Real lifting & tilting legs during jumps!
    j.legR.legPivot.position.y = cur.legRY;
    j.legL.legPivot.position.y = cur.legLY;
    j.legR.legPivot.rotation.set(cur.legRRotX, 0, cur.legRRotZ);
    j.legL.legPivot.rotation.set(cur.legLRotX, 0, cur.legLRotZ);
    j.legR.footPivot.rotation.x = cur.footRRotX;
    j.legL.footPivot.rotation.x = cur.footLRotX;

    j.headPivot.rotation.set(
      cur.headRotX + headLagX * 0.5 - velocityY * 0.03,
      cur.headRotY,
      cur.headRotZ + headLagZ * 0.5
    );

    const earLag = -velocityY * 0.09 + Math.sin(elapsed * 2.4 - 0.5) * 0.035;
    j.earR.rotation.z = 0.34 + earLag + earTwitchR + earDroop;
    j.earL.rotation.z = -0.34 - earLag - earTwitchL - earDroop;

    j.shoulderR.rotation.set(cur.shRX, cur.shRY, cur.shRZ);
    j.elbowR.rotation.set(cur.elRX, cur.elRY, cur.elRZ + pokeWaveBoost);
    j.pawR.rotation.set(cur.pawRX, cur.pawRY, cur.pawRZ);

    j.shoulderL.rotation.set(cur.shLX, cur.shLY, cur.shLZ);
    j.elbowL.rotation.set(cur.elLX, cur.elLY, cur.elLZ);
    j.pawL.rotation.set(cur.pawLX, cur.pawLY, cur.pawLZ);

    j.bambooPivot.rotation.set(cur.bambooRotX, cur.bambooRotY, cur.bambooRotZ);

    j.mouthPivot.scale.set(cur.mouthScaleX, cur.mouthScaleY, 1.0);
    j.sadMouthPivot.scale.set(1.0, cur.sadMouthScaleY, 1.0);
    j.tonguePivot.position.y = -0.095 + cur.tongueY;
    j.noseGroup.scale.y = cur.noseScaleY;
    j.blushMat.opacity = cur.blushOpacity;

    j.tailPivot.rotation.set(cur.tailRotX, cur.tailRotY, 0);

    j.browR.position.y = j.browR.userData.basePos.y + cur.browRY;
    j.browL.position.y = j.browL.userData.basePos.y + cur.browLY;
    j.browR.rotation.z = j.browR.userData.baseRotZ + cur.browRR;
    j.browL.rotation.z = j.browL.userData.baseRotZ + cur.browLR;

    const gazeYaw = pointerSmoothed.x * 0.2 + saccadeSmoothed.x;
    const gazePitch = -pointerSmoothed.y * 0.12 + saccadeSmoothed.y;
    const effectiveOpen = Math.max(0.0, Math.min(1.0, cur.eyeScaleOpen * (1 - blinkAmount)));
    const upperAngle = THREE.MathUtils.lerp(0.12, -1.52, effectiveOpen);
    const lowerAngle = THREE.MathUtils.lerp(-0.1, 1.48, Math.min(1, effectiveOpen + 0.15));

    [j.eyeR, j.eyeL].forEach((eye) => {
      eye.ballPivot.rotation.y = damp(eye.ballPivot.rotation.y, gazeYaw, 12, dt);
      eye.ballPivot.rotation.x = damp(eye.ballPivot.rotation.x, gazePitch, 12, dt);
      eye.upperLidPivot.rotation.x = upperAngle;
      eye.lowerLidPivot.rotation.x = lowerAngle;
    });

    if (j.bambooPivot.visible) {
      for (const twig of twigs) {
        const ph = twig.userData.phase;
        twig.rotation.z = twig.userData.baseRotZ + Math.sin(elapsed * 2.1 + ph) * 0.065;
        twig.rotation.x = twig.userData.baseRotX + Math.cos(elapsed * 1.6 + ph) * 0.04;
      }
    }

    if (wardrobe) {
      wardrobe.updatePhysics(elapsed, velocityY, mode);
    }

    if (fxManager) {
      fxManager.update(elapsed, mode);
    }

    sharedFurUniforms.uSway.value.set(
      Math.sin(elapsed * 1.8) * 0.35 + (mode === 'legend' || mode === 'excellent' ? Math.sin(elapsed * 6.0) * 1.0 : 0),
      -velocityY * 0.55,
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
