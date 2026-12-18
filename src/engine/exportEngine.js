import { ASPECT_RATIOS } from './chromaStage.js';

function slugify(text) {
  return String(text || 'overlay')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'overlay';
}

function pickVideoMimeType() {
  if (typeof MediaRecorder === 'undefined') return null;
  const candidates = [
    'video/mp4;codecs=avc1.42E01E',
    'video/mp4',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported?.(mime)) return mime;
  }
  return '';
}

function canvasToBlob(canvas, type = 'image/png') {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to encode PNG image.'));
    }, type);
  });
}

export function getExportDimensions(aspectKey, hd = false) {
  const spec = ASPECT_RATIOS[aspectKey] || ASPECT_RATIOS['9:16'];
  return {
    width: hd ? spec.hdWidth : spec.sdWidth,
    height: hd ? spec.hdHeight : spec.sdHeight,
  };
}

/**
 * Export a single high-resolution PNG frame (transparent alpha OR baked chroma background).
 */
export async function exportPngFrame(stage, { hd = false, transparent = true, onProgress } = {}) {
  const preset = stage.getPreset();
  const { width, height } = getExportDimensions(stage.getAspect(), hd);
  onProgress?.(0.25, `Rendering ${width}×${height} PNG…`);
  await new Promise((r) => requestAnimationFrame(r));

  const frameCanvas = stage.captureSingleFrame(stage.getTime(), width, height, {
    transparent,
    captureBg: stage.getBackground(),
  });
  onProgress?.(0.75, 'Encoding PNG…');
  const blob = await canvasToBlob(frameCanvas, 'image/png');
  frameCanvas.width = frameCanvas.height = 1;
  onProgress?.(1, 'Done');

  const suffix = transparent ? 'alpha' : stage.getBackground();
  const filename = `chromafx-${slugify(preset.title)}-${suffix}-${width}x${height}.png`;
  return { blob, filename, mimeType: 'image/png', width, height };
}

/**
 * Export a deterministic 4×4 transparent PNG sprite sheet (16 frames evenly spaced across loop).
 */
export async function exportSpriteSheet(stage, { hd = false, transparent = true, onProgress } = {}) {
  const preset = stage.getPreset();
  const cols = 4;
  const totalFrames = cols * cols;
  const tileSize = hd ? 512 : 320;
  const sheet = document.createElement('canvas');
  sheet.width = tileSize * cols;
  sheet.height = tileSize * cols;
  const ctx = sheet.getContext('2d');
  const duration = Math.max(0.5, stage.getDuration());
  const session = stage.beginOfflineCapture(tileSize, tileSize, {
    transparent,
    captureBg: stage.getBackground(),
  });

  try {
    for (let i = 0; i < totalFrames; i++) {
      onProgress?.(i / totalFrames, `Rendering sprite frame ${i + 1}/${totalFrames}…`);
      await new Promise((r) => requestAnimationFrame(r));
      const t = (duration * i) / totalFrames;
      const frame = session.drawAt(t);
      const col = i % cols;
      const row = Math.floor(i / cols);
      ctx.drawImage(frame, col * tileSize, row * tileSize, tileSize, tileSize);
    }
    onProgress?.(0.95, 'Encoding sprite sheet…');
    const blob = await canvasToBlob(sheet, 'image/png');
    onProgress?.(1, 'Done');
    const filename = `chromafx-${slugify(preset.title)}-4x4-sheet-${sheet.width}px.png`;
    return { blob, filename, mimeType: 'image/png', width: sheet.width, height: sheet.height };
  } finally {
    session.close();
    sheet.width = sheet.height = 1;
  }
}

/**
 * Record a smooth real-time MP4/WebM chroma-key video clip directly from the WebGL 2 canvas.
 */
export async function exportVideoClip(stage, { hd = false, durationLimitSec = 6, onProgress } = {}) {
  const mimeType = pickVideoMimeType();
  if (mimeType === null) {
    throw new Error('Video recording is not supported on this WebView. Use PNG or Sprite Sheet export.');
  }

  const preset = stage.getPreset();
  const { width, height } = getExportDimensions(stage.getAspect(), hd);
  const fps = hd ? 60 : 30;
  const bitrate = hd ? 10_000_000 : 5_500_000;
  const rawDur = stage.getDuration();
  const clipDuration = durationLimitSec > 0 ? Math.max(1.5, Math.min(durationLimitSec, 12)) : Math.max(1.5, Math.min(8, rawDur));
  const captureBg = stage.getBackground() === 'scene' ? 'green' : stage.getBackground();

  // Render onto an exact-dimension WebGL session while recording its MediaStream
  const session = stage.beginOfflineCapture(width, height, { transparent: false, captureBg });
  const webglCanvas = stage.getCanvas();
  const stream = webglCanvas.captureStream(fps);
  const chunks = [];

  const recorderOpts = mimeType ? { mimeType, videoBitsPerSecond: bitrate } : { videoBitsPerSecond: bitrate };
  const recorder = new MediaRecorder(stream, recorderOpts);

  let rafId = 0;
  const donePromise = new Promise((resolve, reject) => {
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onerror = (ev) => reject(new Error(ev.error?.message || 'Video encoding error.'));
    recorder.onstop = resolve;
  });

  try {
    recorder.start(250);
    const startMs = performance.now();

    await new Promise((resolve) => {
      function tick(now) {
        const elapsed = (now - startMs) / 1000;
        const progress = Math.min(1, elapsed / clipDuration);
        session.drawAt(elapsed);
        onProgress?.(progress * 0.92, `Recording ${width}×${height} @ ${fps}fps (${Math.ceil(Math.max(0, clipDuration - elapsed))}s)…`);
        if (elapsed >= clipDuration) {
          resolve();
        } else {
          rafId = requestAnimationFrame(tick);
        }
      }
      rafId = requestAnimationFrame(tick);
    });

    if (recorder.state !== 'inactive') recorder.stop();
    await donePromise;

    const finalMime = recorder.mimeType || mimeType || 'video/webm';
    const ext = finalMime.includes('mp4') ? 'mp4' : 'webm';
    const blob = new Blob(chunks, { type: finalMime });
    if (!blob.size) throw new Error('Recorded video was empty.');
    onProgress?.(1, 'Saved!');
    const filename = `chromafx-${slugify(preset.title)}-${captureBg}-${width}x${height}.${ext}`;
    return { blob, filename, mimeType: finalMime, width, height, fps };
  } finally {
    cancelAnimationFrame(rafId);
    stream.getTracks().forEach((t) => t.stop());
    session.close();
  }
}
