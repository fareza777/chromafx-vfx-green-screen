import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { getState } from './state.js';

export const APP_PLAY_URL = 'https://play.google.com/store/apps/details?id=com.f7developer.chromafx';

export async function triggerHaptic(type = 'light') {
  if (!getState().hapticsEnabled) return;
  if (!Capacitor.isNativePlatform()) return;
  try {
    await Haptics.impact({
      style: type === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light,
    });
  } catch {
    // ignore unsupported hardware
  }
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const str = String(reader.result || '');
      const comma = str.indexOf(',');
      resolve(comma >= 0 ? str.slice(comma + 1) : str);
    };
    reader.onerror = () => reject(new Error('Failed to read exported file.'));
    reader.readAsDataURL(blob);
  });
}

function browserDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 45_000);
}

/**
 * Save exported overlay reliably to Android Documents/ChromaFX (or browser download on web).
 * Returns { uri, path, locationLabel }.
 */
export async function saveExportToDevice(blob, filename) {
  if (!Capacitor.isNativePlatform()) {
    browserDownload(blob, filename);
    return {
      uri: null,
      path: filename,
      locationLabel: 'Downloads',
    };
  }

  const base64Data = await blobToBase64(blob);
  const relPath = `ChromaFX/${filename}`;
  const result = await Filesystem.writeFile({
    path: relPath,
    data: base64Data,
    directory: Directory.Documents,
    recursive: true,
  });

  return {
    uri: result.uri,
    path: relPath,
    locationLabel: 'Documents/ChromaFX',
  };
}

export async function shareExportedFile({ uri, title, text }) {
  if (Capacitor.isNativePlatform() && uri) {
    await Share.share({
      title: title || 'ChromaFX 3D Overlay',
      text: text || 'Created with ChromaFX — VFX Green Screen: 3D Overlay by F7 Developer',
      files: [uri],
      dialogTitle: 'Share 3D VFX Overlay',
    });
    return true;
  }
  if (navigator.share) {
    await navigator.share({
      title: title || 'ChromaFX — VFX Green Screen: 3D Overlay',
      text: text || 'Create & export 3D Green Screen VFX overlays in seconds!',
      url: APP_PLAY_URL,
    });
    return true;
  }
  return false;
}

export async function shareAppLink() {
  const payload = {
    title: 'ChromaFX — VFX Green Screen: 3D Overlay',
    text: 'Create & export 3D Green Screen VFX overlays for your video edits in seconds!',
    url: APP_PLAY_URL,
    dialogTitle: 'Share ChromaFX',
  };
  if (Capacitor.isNativePlatform()) {
    await Share.share(payload);
    return true;
  }
  if (navigator.share) {
    await navigator.share(payload);
    return true;
  }
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(`${payload.text} ${APP_PLAY_URL}`);
    return 'copied';
  }
  return false;
}

export function openStoreRatePage() {
  const url = APP_PLAY_URL;
  window.open(url, '_blank', 'noopener,noreferrer');
}
