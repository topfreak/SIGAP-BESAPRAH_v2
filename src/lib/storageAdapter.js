/**
 * SIGAP BESAPRAH - Storage Adapter Layer
 * Memusatkan baca/tulis state agar mudah beralih dari mode Lokal (browser)
 * ke server Self-Hosting kantor (LAN/VPN BPS) tanpa mengubah halaman UI.
 */

export const STORAGE_MODE = import.meta.env.VITE_API_BASE_URL ? 'self_hosted_api' : 'local_browser';

export function getStorageModeInfo() {
  return {
    mode: STORAGE_MODE,
    label: STORAGE_MODE === 'self_hosted_api' ? 'Server Lokal Kantor (Self-Hosted)' : 'Penyimpanan Lokal Browser (Offline-Ready)',
    apiBaseUrl: import.meta.env.VITE_API_BASE_URL || null
  };
}

export function readStorageJson(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch (e) {
    console.warn(`readStorageJson(${key}) gagal:`, e);
    return fallback;
  }
}

export function writeStorageJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    console.error(`writeStorageJson(${key}) gagal:`, e);
    return false;
  }
}

export function removeStorageKeys(keys = []) {
  keys.forEach((k) => {
    try {
      localStorage.removeItem(k);
    } catch (e) {}
  });
}
