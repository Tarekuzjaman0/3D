import * as THREE from 'three';

function damp(current, target, lambda, dt) {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));
}

/**
 * Full 9-reaction Chorcha-style student motivation animation engine!
 * Supports seamless live playback AND deterministic frame stepping for GIF export!
 */
export function createPandaAnimator({ panda, sharedFurUniforms, fxManager }) {
  const j = panda.joints;
  const twigs = panda.heldBamboo.userData.animatedTwigs || [];

  let mode = 'legend';
  let elapsed = 0;
  let pokeTimer = 0;

  const pointerTarget = { x: 0, y: 0 };
  const pointerSmoothed = { x: 0, y: 0 };

  let blinkTimer = 2.4;
  let blinkProgress = 0;
  let isBlinking = false;
  let doubleBlinkQueued = false;

  let twitchTimer = 3.2;
  let twitchSide = 1;
  let twitchTime = 0;

  const cur = {
    hipsY: 0.72,
    hipsRotX: 0,
    hipsRotY: 0,
    hipsRotZ: 0,
    torsoScaleX: 1,
    torsoScaleY: 1,
    torsoScaleZ: 1,
    headRotX: 0,
    headRotY: 0,
    headRotZ: 0,
    shRX: -0.25, shRY: 0.08, shRZ: -2.05,
    elRX: -0.1, elRY: 0.04, elRZ: -0.55,
    pawRX: 0.0, pawRY: 0.0, pawRZ: 0.0,
    shLX: -0.25, shLY: -0.08, shLZ: 2.05,
    elLX: -0.1, elLY: -0.04, elLZ: 0.55,
    pawLX: 0.0, pawLY: 0.0, pawLZ: 0.0,
    bambooRotX: 0.08, bambooRotY: 0.12, bambooRotZ: 0.34,
    mouthScaleY: 1,
    mouthScaleX: 1,
    sadMouthScaleY: 1,
    tongueY: 0,
    eyeScaleOpen: 1,
    browLY: 0, browRY: 0,
    browLR: 0, browRR: 0,
    legScaleY: 1,
    tailRotX: 0, tailRotY: 0,
    noseScaleY: 1,
    blushOpacity: 0,
  };

  const applyPropVisibility = () => {
    j.trophyPivot.visible = mode === 'legend';
    j.bookPivot.visible = mode === 'study' || mode === 'average';
    j.glassesProp.visible = mode === 'study';
    j.bambooPivot.visible = mode === 'bamboo';
    j.gripCurl.visible = mode === 'bamboo';
    // Hide left pink pad while bamboo grip curl is shown so paws never clash!
    j.palmL.visible = mode !== 'bamboo';

    const showSad = mode === 'cry' || mode === 'worried';
    const showNeutral = mode === 'study' || mode === 'average';
    j.mouthPivot.visible = !showSad && !showNeutral;
    j.sadMouthPivot.visible = showSad;
    j.neutralMouthPivot.visible = showNeutral;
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
    pokeTimer = 0.95;
    isBlinking = true;
    blinkProgress = 0;
  };

  // Initialize default props cleanly
  applyPropVisibility();

  const update = (dtRaw) => {
    const dt = Math.min(dtRaw, 0.085);
    elapsed += dt;
    sharedFurUniforms.uTime.value = elapsed;

    pointerSmoothed.x = damp(pointerSmoothed.x, pointerTarget.x, 4.5, dt);
    pointerSmoothed.y = damp(pointerSmoothed.y, pointerTarget.y, 4.5, dt);

    // Natural blink scheduling
    blinkTimer -= dt;
    if (blinkTimer <= 0 && !isBlinking && mode !== 'cry') {
      isBlinking = true;
      blinkProgress = 0;
      doubleBlinkQueued = Math.random() < 0.25;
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
      const pulse = Math.sin((1 - twitchTime / 0.36) * Math.PI * 3) * (twitchTime / 0.36) * 0.2;
      if (twitchSide > 0) earTwitchL = pulse;
      else earTwitchR = pulse;
    }

    const breathSpeed = mode === 'cry' ? 3.2 : mode === 'legend' || mode === 'excellent' ? 2.6 : 1.75;
    const breath = Math.sin(elapsed * breathSpeed);
    const breathAmp = mode === 'cry' ? 0.036 : 0.024;

    const t = {
      hipsY: 0.72 + breath * 0.014,
      hipsRotX: breath * 0.02,
      hipsRotY: Math.sin(elapsed * 0.7) * 0.04,
      hipsRotZ: Math.sin(elapsed * 0.65) * 0.02,
      torsoScaleX: 1 + breath * breathAmp * 0.6,
      torsoScaleY: 1 + breath * breathAmp * 0.5,
      torsoScaleZ: 1 + breath * breathAmp * 1.1,
      headRotX: 0.02 + breath * 0.015 - pointerSmoothed.y * 0.12,
      headRotY: pointerSmoothed.x * 0.2,
      headRotZ: Math.sin(elapsed * 0.9) * 0.03,
      shRX: -0.22, shRY: 0.06, shRZ: -1.05,
      elRX: -0.12, elRY: 0.04, elRZ: -1.05,
      pawRX: 0.0, pawRY: 0.0, pawRZ: 0.08,
      shLX: -0.22, shLY: -0.06, shLZ: 0.32,
      elLX: -0.16, elLY: 0.0, elLZ: 0.25,
      pawLX: 0.0, pawLY: 0.0, pawLZ: 0.0,
      bambooRotX: 0.08, bambooRotY: 0.12, bambooRotZ: 0.34,
      mouthScaleY: 1.0 + breath * 0.04,
      mouthScaleX: 1.0,
      sadMouthScaleY: 1.0,
      tongueY: Math.sin(elapsed * breathSpeed) * 0.004,
      eyeScaleOpen: 1.0,
      browLY: 0, browRY: 0,
      browLR: 0, browRR: 0,
      legScaleY: 1.0,
      tailRotX: Math.sin(elapsed * 1.8) * 0.06,
      tailRotY: Math.cos(elapsed * 1.4) * 0.08,
      noseScaleY: 1.0 + breath * 0.02,
      blushOpacity: 0.0,
    };

    let earDroop = 0;

    if (mode === 'legend') {
      // 90-100%: Champion victory jumping with GOLDEN TROPHY & CONFETTI!
      const jump = Math.abs(Math.sin(elapsed * Math.PI * 2.0));
      const sway = Math.sin(elapsed * Math.PI * 1.0);
      t.hipsY = 0.72 + jump * 0.145;
      t.legScaleY = 0.96 + jump * 0.14;
      t.hipsRotZ = sway * 0.1;
      t.hipsRotY = sway * 0.14;
      t.headRotX = -0.05 + jump * 0.06;
      t.headRotZ = -sway * 0.12;
      // Right arm holds golden trophy HIGH skyward!
      t.shRX = -0.18;
      t.shRZ = -2.28 + Math.sin(elapsed * Math.PI * 2.0) * 0.12;
      t.elRX = -0.08;
      t.elRZ = -0.82 + Math.sin(elapsed * Math.PI * 2.0) * 0.08;
      t.pawRZ = -0.04;
      // Left arm cheers sky-high!
      t.shLX = -0.22;
      t.shLZ = 2.15 + sway * 0.18;
      t.elLX = -0.08;
      t.elLZ = 0.65 + Math.cos(elapsed * Math.PI * 2.0) * 0.18;
      t.mouthScaleY = 1.2 + jump * 0.14;
      t.mouthScaleX = 1.1;
      t.eyeScaleOpen = 1.0;
      t.browLY = 0.032 + jump * 0.015;
      t.browRY = 0.032 + jump * 0.015;
      t.blushOpacity = 0.42;
      t.tailRotY = Math.sin(elapsed * Math.PI * 4.0) * 0.28;
    } else if (mode === 'excellent') {
      // 75-89%: Joyful bouncing + CLAPPING both paws together in front of chest!
      const bounce = Math.abs(Math.sin(elapsed * Math.PI * 2.0));
      const clap = Math.sin(elapsed * Math.PI * 4.0);
      const sway = Math.sin(elapsed * Math.PI * 1.0);
      t.hipsY = 0.71 + bounce * 0.09;
      t.legScaleY = 0.96 + bounce * 0.09;
      t.hipsRotZ = sway * 0.08;
      t.headRotZ = -sway * 0.1;
      t.headRotX = -0.02 + bounce * 0.04;
      // Both arms swing inward rhythmically to clap!
      t.shRX = -1.15;
      t.shRY = -0.18;
      t.shRZ = -0.45 + clap * 0.16;
      t.elRX = -0.25;
      t.elRZ = -0.68 + clap * 0.22;
      t.pawRY = 0.25;

      t.shLX = -1.15;
      t.shLY = 0.18;
      t.shLZ = 0.45 - clap * 0.16;
      t.elLX = -0.25;
      t.elLZ = 0.68 - clap * 0.22;
      t.pawLY = -0.25;

      t.mouthScaleY = 1.12 + bounce * 0.1;
      t.mouthScaleX = 1.06;
      t.eyeScaleOpen = 0.94;
      t.browLY = 0.024 + bounce * 0.01;
      t.browRY = 0.024 + bounce * 0.01;
      t.blushOpacity = 0.36;
      t.tailRotY = Math.sin(elapsed * Math.PI * 3.0) * 0.22;
    } else if (mode === 'good') {
      // 60-74%: Friendly encouraging wave + approving nod!
      const wave = Math.sin(elapsed * Math.PI * 2.0);
      t.hipsRotY = -0.06 + Math.sin(elapsed * Math.PI * 0.5) * 0.06;
      t.headRotX = 0.04 + Math.sin(elapsed * Math.PI * 1.0) * 0.06;
      t.headRotZ = 0.08 + Math.sin(elapsed * Math.PI * 0.5) * 0.04;
      t.shRX = -0.22;
      t.shRZ = -1.08 + wave * 0.06;
      t.elRX = -0.1;
      t.elRZ = -1.02 + wave * 0.24;
      t.pawRZ = 0.08 + wave * 0.22;
      t.shLX = -0.16;
      t.shLZ = 0.26;
      t.elLZ = 0.18;
      t.browLY = 0.015;
      t.browRY = 0.015;
      t.blushOpacity = 0.24;
    } else if (mode === 'average') {
      // 45-59%: "Keep trying!" — gentle encouraging head tilt, cradling open book & glowing idea bulb!
      const nod = Math.sin(elapsed * Math.PI * 1.0);
      t.hipsRotZ = Math.sin(elapsed * Math.PI * 0.5) * 0.04;
      t.headRotZ = 0.16 * Math.sin(elapsed * Math.PI * 0.5);
      t.headRotX = 0.08 + nod * 0.04;
      t.shRX = -0.96;
      t.shRZ = -0.02;
      t.elRX = -0.42;
      t.elRZ = -0.58;
      t.shLX = -0.96;
      t.shLZ = 0.02;
      t.elLX = -0.42;
      t.elLZ = 0.58;
      t.browLY = 0.022;
      t.browRY = 0.004;
      t.browLR = -0.1;
      t.browRR = 0.1;
      t.eyeScaleOpen = 1.02;
    } else if (mode === 'worried') {
      // 30-44%: Slumped shoulders, pouty frown, worried tilted brows, sliding sweat drop!
      const sway = Math.sin(elapsed * Math.PI * 1.0);
      t.hipsY = 0.695 + breath * 0.01;
      t.hipsRotX = 0.08;
      t.hipsRotZ = sway * 0.045;
      t.headRotX = 0.2 + Math.sin(elapsed * Math.PI * 0.5) * 0.04;
      t.headRotZ = sway * 0.08;
      t.shRX = -0.35;
      t.shRZ = -0.22;
      t.elRX = -0.25;
      t.elRZ = -0.18;
      t.shLX = -0.35;
      t.shLZ = 0.22;
      t.elLX = -0.25;
      t.elLZ = 0.18;
      t.browLY = 0.012;
      t.browRY = 0.012;
      t.browLR = 0.36;
      t.browRR = -0.36;
      t.sadMouthScaleY = 0.68 + Math.sin(elapsed * Math.PI * 1.0) * 0.08;
      t.eyeScaleOpen = 0.86;
      earDroop = 0.26;
    } else if (mode === 'cry') {
      // 0-29%: Expressive adorable CRYING with eye-wiping paws, tighter squint & twin 3D tear streams!
      const sob = Math.sin(elapsed * Math.PI * 4.0);
      const sway = Math.sin(elapsed * Math.PI * 1.0);
      t.hipsY = 0.69 + Math.abs(sob) * 0.024;
      t.hipsRotX = 0.1 + sob * 0.025;
      t.hipsRotZ = sway * 0.075;
      t.headRotX = 0.16 + sob * 0.055;
      t.headRotZ = sway * 0.12;
      // Both paws brought right up beside eyes wiping away tears!
      t.shRX = -1.32;
      t.shRZ = -0.58;
      t.elRX = -0.62 + sob * 0.1;
      t.elRZ = -1.38 + sob * 0.12;
      t.shLX = -1.32;
      t.shLZ = 0.58;
      t.elLX = -0.62 - sob * 0.1;
      t.elLZ = 1.38 - sob * 0.12;
      t.browLY = 0.025;
      t.browRY = 0.025;
      t.browLR = 0.48;
      t.browRR = -0.48;
      t.sadMouthScaleY = 1.16 + Math.abs(sob) * 0.24;
      t.eyeScaleOpen = 0.24 + Math.abs(sob) * 0.06;
      earDroop = 0.44 + Math.abs(sob) * 0.06;
    } else if (mode === 'love') {
      // Bonus / Streak: Shy happy wiggle with hands pressed near cheeks + floating 3D pink hearts!
      const sway = Math.sin(elapsed * Math.PI * 2.0);
      const bounce = Math.abs(Math.sin(elapsed * Math.PI * 2.0));
      t.hipsY = 0.72 + bounce * 0.055;
      t.hipsRotZ = sway * 0.09;
      t.headRotZ = sway * 0.14;
      t.headRotX = -0.02 + bounce * 0.04;
      t.shRX = -1.08;
      t.shRZ = -0.56;
      t.elRX = -0.42;
      t.elRZ = -1.12 + Math.sin(elapsed * Math.PI * 2.0) * 0.08;
      t.shLX = -1.08;
      t.shLZ = 0.56;
      t.elLX = -0.42;
      t.elLZ = 1.12 - Math.sin(elapsed * Math.PI * 2.0) * 0.08;
      t.mouthScaleY = 1.12 + bounce * 0.08;
      t.blushOpacity = 0.68 + bounce * 0.12;
      t.browLY = 0.02;
      t.browRY = 0.02;
      t.tailRotY = Math.sin(elapsed * Math.PI * 3.0) * 0.24;
    } else if (mode === 'study') {
      // Reminder: Focused cute scholar panda wearing glasses & cradling open textbook!
      const read = Math.sin(elapsed * Math.PI * 1.0);
      t.hipsRotY = -0.04;
      t.headRotX = 0.18 + read * 0.04;
      t.headRotY = Math.sin(elapsed * Math.PI * 0.5) * 0.18;
      t.headRotZ = Math.sin(elapsed * Math.PI * 0.5) * 0.05;
      t.shRX = -0.98;
      t.shRZ = -0.02;
      t.elRX = -0.44;
      t.elRZ = -0.62;
      t.shLX = -0.98;
      t.shLZ = 0.02;
      t.elLX = -0.44;
      t.elLZ = 0.62;
      t.browLY = 0.008;
      t.browRY = 0.008;
      t.eyeScaleOpen = 0.96;
    } else if (mode === 'bamboo') {
      // Original beloved waving mascot holding bamboo!
      const wave = Math.sin(elapsed * 4.4);
      t.hipsRotY = -0.1;
      t.headRotY = 0.1 + pointerSmoothed.x * 0.16;
      t.shRX = -0.22;
      t.shRZ = -1.06 + Math.sin(elapsed * 2.2) * 0.06;
      t.elRX = -0.12;
      t.elRZ = -1.05 + wave * 0.22;
      t.pawRZ = 0.08 + wave * 0.2;
      t.shLX = -0.46; t.shLY = -0.14; t.shLZ = 0.22;
      t.elLX = -0.48; t.elLY = 0.06; t.elLZ = -0.44;
      t.pawLX = 0.05; t.pawLY = 0.16; t.pawLZ = -0.18;
      t.bambooRotX = 0.08; t.bambooRotY = 0.12; t.bambooRotZ = 0.34 + Math.sin(elapsed * 1.1) * 0.035;
    }

    // Playful poke reaction
    let pokeWaveBoost = 0;
    if (pokeTimer > 0) {
      pokeTimer = Math.max(0, pokeTimer - dt);
      const p = Math.sin((1 - pokeTimer / 0.95) * Math.PI);
      const wiggle = Math.sin(elapsed * 22.0) * (pokeTimer / 0.95);
      t.hipsY += p * 0.08;
      t.headRotZ += wiggle * 0.12;
      t.browLY += p * 0.04;
      t.browRY += p * 0.04;
      pokeWaveBoost = wiggle * 0.25;
      earTwitchL += wiggle * 0.18;
      earTwitchR -= wiggle * 0.18;
    }

    const k = 7.6;
    for (const key of Object.keys(t)) {
      cur[key] = damp(cur[key], t[key], k, dt);
    }

    j.hipsPivot.position.y = cur.hipsY;
    j.hipsPivot.rotation.set(cur.hipsRotX, cur.hipsRotY, cur.hipsRotZ);

    j.torsoFur.scale.set(cur.torsoScaleX, cur.torsoScaleY, cur.torsoScaleZ);
    j.legR.legPivot.scale.y = cur.legScaleY;
    j.legL.legPivot.scale.y = cur.legScaleY;

    j.headPivot.rotation.set(cur.headRotX, cur.headRotY, cur.headRotZ);

    const earLag = Math.sin(elapsed * 2.2 - 0.5) * 0.03;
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

    const gazeYaw = pointerSmoothed.x * 0.2;
    const gazePitch = -pointerSmoothed.y * 0.12;
    const effectiveOpen = Math.max(0.0, Math.min(1.0, cur.eyeScaleOpen * (1 - blinkAmount)));
    const upperAngle = THREE.MathUtils.lerp(0.12, -1.52, effectiveOpen);
    const lowerAngle = THREE.MathUtils.lerp(-0.1, 1.48, Math.min(1, effectiveOpen + 0.15));

    [j.eyeR, j.eyeL].forEach((eye) => {
      eye.ballPivot.rotation.y = damp(eye.ballPivot.rotation.y, gazeYaw, 10, dt);
      eye.ballPivot.rotation.x = damp(eye.ballPivot.rotation.x, gazePitch, 10, dt);
      eye.upperLidPivot.rotation.x = upperAngle;
      eye.lowerLidPivot.rotation.x = lowerAngle;
    });

    // Subtle sway on bamboo twigs when bamboo is visible
    if (j.bambooPivot.visible) {
      for (const twig of twigs) {
        const ph = twig.userData.phase;
        twig.rotation.z = twig.userData.baseRotZ + Math.sin(elapsed * 2.1 + ph) * 0.065;
        twig.rotation.x = twig.userData.baseRotX + Math.cos(elapsed * 1.6 + ph) * 0.04;
      }
    }

    // Update 3D props & FX (tears, sweat, bulb, confetti, stars, hearts)
    if (fxManager) {
      fxManager.update(elapsed, mode);
    }

    // Feed lively sway into shell-fur tips
    sharedFurUniforms.uSway.value.set(
      Math.sin(elapsed * 1.8) * 0.35 + (mode === 'legend' || mode === 'excellent' ? Math.sin(elapsed * 6.0) * 1.0 : 0),
      mode === 'legend' ? Math.cos(elapsed * 6.0) * 0.6 : 0,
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
