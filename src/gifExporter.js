import { GIFEncoder, quantize, applyPalette } from 'gifenc';

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Exports a crisp 1:1 square transparent-or-solid PNG sticker directly from WebGL.
 */
export async function exportPngSticker({
  renderer,
  scene,
  camera,
  controls,
  size = 1024,
  transparent = true,
  filename = 'panda-sticker.png',
}) {
  const origW = renderer.domElement.width / (renderer.getPixelRatio() || 1);
  const origH = renderer.domElement.height / (renderer.getPixelRatio() || 1);
  const origPR = renderer.getPixelRatio();
  const origAspect = camera.aspect;
  const origPos = camera.position.clone();
  const origTarget = controls.target.clone();
  const origBg = scene.background;
  const origFog = scene.fog;

  try {
    camera.aspect = 1;
    camera.position.set(0.08, 1.38, 5.65);
    controls.target.set(0, 1.08, 0);
    camera.updateProjectionMatrix();
    controls.update();

    if (transparent) {
      scene.background = null;
      scene.fog = null;
      renderer.setClearAlpha(0);
    }

    renderer.setPixelRatio(1);
    renderer.setSize(size, size, false);
    renderer.render(scene, camera);

    await new Promise((resolve) => {
      renderer.domElement.toBlob((blob) => {
        if (blob) downloadBlob(blob, filename);
        resolve();
      }, 'image/png');
    });
  } finally {
    scene.background = origBg;
    scene.fog = origFog;
    renderer.setClearAlpha(origBg ? 1 : 0);
    renderer.setPixelRatio(origPR);
    renderer.setSize(origW, origH, false);
    camera.aspect = origAspect;
    camera.position.copy(origPos);
    controls.target.copy(origTarget);
    camera.updateProjectionMatrix();
    controls.update();
    renderer.render(scene, camera);
  }
}

/**
 * Exports a silky 16fps looping animated .GIF sticker directly in the browser using gifenc!
 */
export async function exportAnimatedGif({
  renderer,
  scene,
  camera,
  controls,
  stepAnimation,
  size = 420,
  fps = 16,
  durationSec = 2.0,
  transparent = false,
  bgColorHex = '#ffffff',
  filename = 'panda-reaction.gif',
  onProgress = () => {},
}) {
  const totalFrames = Math.max(12, Math.round(fps * durationSec));
  const dt = 1 / fps;
  const delayMs = Math.round(1000 / fps);

  const origW = renderer.domElement.width / (renderer.getPixelRatio() || 1);
  const origH = renderer.domElement.height / (renderer.getPixelRatio() || 1);
  const origPR = renderer.getPixelRatio();
  const origAspect = camera.aspect;
  const origPos = camera.position.clone();
  const origTarget = controls.target.clone();
  const origBg = scene.background;
  const origFog = scene.fog;

  const offCanvas = document.createElement('canvas');
  offCanvas.width = size;
  offCanvas.height = size;
  const ctx = offCanvas.getContext('2d', { willReadFrequently: true });

  try {
    camera.aspect = 1;
    camera.position.set(0.08, 1.38, 5.65);
    controls.target.set(0, 1.08, 0);
    camera.updateProjectionMatrix();
    controls.update();

    if (transparent) {
      scene.background = null;
      scene.fog = null;
      renderer.setClearAlpha(0);
    }

    renderer.setPixelRatio(1);
    renderer.setSize(size, size, false);

    // Warm up physics slightly before loop capture
    for (let w = 0; w < 8; w++) {
      stepAnimation(dt);
    }

    const gif = GIFEncoder();

    for (let i = 0; i < totalFrames; i++) {
      stepAnimation(dt);
      renderer.render(scene, camera);

      ctx.clearRect(0, 0, size, size);
      if (!transparent && bgColorHex) {
        ctx.fillStyle = bgColorHex;
        ctx.fillRect(0, 0, size, size);
      }
      ctx.drawImage(renderer.domElement, 0, 0, size, size);

      const imageData = ctx.getImageData(0, 0, size, size);
      const data = imageData.data;

      if (transparent) {
        const palette = quantize(data, 256, { format: 'rgba4444', oneBitAlpha: true });
        const index = applyPalette(data, palette, 'rgba4444');
        const transparentIndex = palette.findIndex((p) => p[3] < 128);
        gif.writeFrame(index, size, size, {
          palette,
          delay: delayMs,
          repeat: 0,
          transparent: transparentIndex >= 0,
          transparentIndex: transparentIndex >= 0 ? transparentIndex : 0,
          dispose: 2,
        });
      } else {
        const palette = quantize(data, 256);
        const index = applyPalette(data, palette);
        gif.writeFrame(index, size, size, {
          palette,
          delay: delayMs,
          repeat: 0,
        });
      }

      onProgress((i + 1) / totalFrames);
      if (i % 2 === 0) await new Promise((r) => setTimeout(r, 0));
    }

    gif.finish();
    const bytes = gif.bytes();
    const blob = new Blob([bytes], { type: 'image/gif' });
    downloadBlob(blob, filename);
    return { sizeBytes: blob.size, frames: totalFrames };
  } finally {
    scene.background = origBg;
    scene.fog = origFog;
    renderer.setClearAlpha(origBg ? 1 : 0);
    renderer.setPixelRatio(origPR);
    renderer.setSize(origW, origH, false);
    camera.aspect = origAspect;
    camera.position.copy(origPos);
    controls.target.copy(origTarget);
    camera.updateProjectionMatrix();
    controls.update();
    renderer.render(scene, camera);
  }
}

/**
 * Exports a crystal-clear 30fps .WebM loop video (zero 256-color banding, ideal for modern apps!).
 */
export async function exportWebmVideo({
  renderer,
  scene,
  camera,
  controls,
  stepAnimation,
  size = 640,
  fps = 30,
  durationSec = 2.4,
  filename = 'panda-reaction.webm',
  onProgress = () => {},
}) {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('MediaRecorder is not supported in this browser.');
  }

  const totalFrames = Math.round(fps * durationSec);
  const dt = 1 / fps;

  const origW = renderer.domElement.width / (renderer.getPixelRatio() || 1);
  const origH = renderer.domElement.height / (renderer.getPixelRatio() || 1);
  const origPR = renderer.getPixelRatio();
  const origAspect = camera.aspect;
  const origPos = camera.position.clone();
  const origTarget = controls.target.clone();

  try {
    camera.aspect = 1;
    camera.position.set(0.08, 1.38, 5.65);
    controls.target.set(0, 1.08, 0);
    camera.updateProjectionMatrix();
    controls.update();

    renderer.setPixelRatio(1);
    renderer.setSize(size, size, false);

    const stream = renderer.domElement.captureStream(fps);
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 2_600_000 });
    const chunks = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    const done = new Promise((resolve) => {
      recorder.onstop = () => resolve();
    });

    recorder.start();
    for (let i = 0; i < totalFrames; i++) {
      stepAnimation(dt);
      renderer.render(scene, camera);
      onProgress((i + 1) / totalFrames);
      await new Promise((r) => setTimeout(r, Math.round(1000 / fps)));
    }
    recorder.stop();
    await done;

    const blob = new Blob(chunks, { type: mimeType });
    downloadBlob(blob, filename);
    return { sizeBytes: blob.size, frames: totalFrames };
  } finally {
    renderer.setPixelRatio(origPR);
    renderer.setSize(origW, origH, false);
    camera.aspect = origAspect;
    camera.position.copy(origPos);
    controls.target.copy(origTarget);
    camera.updateProjectionMatrix();
    controls.update();
    renderer.render(scene, camera);
  }
}
