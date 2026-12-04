/**
 * SIGAP BESAPRAH - Utilitas Keamanan Mode Lokal & Persiapan Self-Hosting
 * Menghilangkan penyimpanan kata sandi plaintext di localStorage browser.
 */

const APP_SALT = 'SIGAP-BESAPRAH-BPS-6101-SAMBAS::';

/**
 * Hash deterministik cepat (FNV-1a 64-bit berlapis dengan salt aplikasi + username)
 * agar kompatibel sinkron di seluruh handler React maupun Node tanpa plaintext di localStorage.
 */
export function hashPasswordSync(rawPassword, username = '') {
  const input = `${APP_SALT}${String(username).toLowerCase()}::${String(rawPassword || '')}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5 ^ 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= (ch << 3) | (i & 7);
    h2 = Math.imul(h2, 0x01000193);
  }
  return `sh2:${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export function verifyPasswordSync(rawPassword, userObj) {
  if (!userObj) return false;
  if (userObj.passwordHash) {
    return userObj.passwordHash === hashPasswordSync(rawPassword, userObj.username);
  }
  if (userObj.password) {
    return userObj.password === rawPassword;
  }
  return false;
}

/**
 * Migrasikan objek user agar selalu menyimpan passwordHash dan bebas plaintext password.
 */
export function normalizeUserSecurity(u) {
  if (!u) return u;
  const { password, ...rest } = u;
  const passwordHash = u.passwordHash || (password ? hashPasswordSync(password, u.username) : '');
  return {
    ...rest,
    passwordHash
  };
}

/**
 * Hapus seluruh field sensitif kredensial sebelum disimpan ke state sesi aktif (sigap_user).
 */
export function stripUserSecrets(u) {
  if (!u) return u;
  const { password, passwordHash, ...safeUser } = u;
  return safeUser;
}
