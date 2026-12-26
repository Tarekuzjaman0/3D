import { GIFEncoder, quantize, applyPalette } from 'gifenc';

/**
 * Triggers a clean browser download for a Blob.
 */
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
    // Frame panda tightly & cleanly in a 1:1 square sticker shot!
    camera.aspect = 1;
    camera.position.set(0.08, 1.34, 5.15);
    controls.target.set(0, 1.06, 0);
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
 * Exports a smooth looping animated .GIF sticker directly in the browser using gifenc!
 * Zero server, zero external CDN — ideal for dropping directly into EdTech mobile/web apps!
 */
export async function exportAnimatedGif({
  renderer,
  scene,
  camera,
  controls,
  stepAnimation,
  size = 380,
  fps = 12,
  durationSec = 2.0,
  transparent = false,
  bgColorHex = '#ffffff',
  filename = 'panda-reaction.gif',
  onProgress = () => {},
}) {
  const totalFrames = Math.max(8, Math.round(fps * durationSec));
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
    camera.position.set(0.08, 1.36, 5.55);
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

    // Warm up a few frames so pose settles cleanly before recording loop
    for (let w = 0; w < 6; w++) {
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
        // Reserve palette index for transparency cleanly via rgba4444 quantization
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
      // Yield to browser UI so progress bar paints smoothly!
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
