export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 72; // batas efektif bcrypt (byte)

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const isValidEmail = (value) => {
  const email = String(value || '').trim();
  return email.length > 0 && email.length <= 254 && EMAIL_PATTERN.test(email);
};

/**
 * Mengembalikan pesan error jika password tidak memenuhi syarat, atau null jika valid.
 */
export const getPasswordError = (password) => {
  const value = String(password ?? '');
  if (value.length < MIN_PASSWORD_LENGTH) {
    return `Kata sandi minimal ${MIN_PASSWORD_LENGTH} karakter.`;
  }
  if (Buffer.byteLength(value, 'utf8') > MAX_PASSWORD_LENGTH) {
    return `Kata sandi maksimal ${MAX_PASSWORD_LENGTH} byte.`;
  }
  return null;
};

/**
 * URL media yang boleh disimpan: path lokal /uploads/... , path aset /images/... , atau http(s).
 * Mengembalikan string kosong untuk skema berbahaya (javascript:, data:, dll).
 */
export const sanitizeMediaUrl = (value, { allowEmpty = true, maxLength = 2048 } = {}) => {
  const url = String(value ?? '').trim();
  if (!url) return allowEmpty ? '' : null;
  if (url.length > maxLength) return null;
  if (/^\/(uploads|images)\/[^\s]*$/.test(url) && !url.includes('..')) return url;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return url;
  } catch {
    // bukan URL absolut
  }
  return null;
};

/**
 * Foto profil: hanya foto yang diunggah ke server atau URL https. Tanpa data URL (membengkakkan DB).
 */
export const sanitizePhotoUrl = (value) => {
  const url = String(value ?? '').trim();
  if (!url) return '';
  if (/^\/uploads\/avatars\/[A-Za-z0-9_.-]+$/.test(url)) return url;
  if (url.length <= 2048) {
    try {
      if (new URL(url).protocol === 'https:') return url;
    } catch {
      // abaikan
    }
  }
  return null;
};

export const maskTarget = (target = '') => {
  const value = String(target || '');
  if (value.includes('@')) {
    const [local, domain] = value.split('@');
    return `${local.slice(0, 2)}${'*'.repeat(Math.max(1, Math.min(5, local.length - 2)))}@${domain}`;
  }
  const digits = value.replace(/\D/g, '');
  if (digits.length <= 5) return '*'.repeat(digits.length);
  return `${digits.slice(0, 4)}${'*'.repeat(digits.length - 7)}${digits.slice(-3)}`;
};

export const clampText = (value, max) => String(value ?? '').trim().slice(0, max);

export const isEnumValue = (value, allowed) => allowed.includes(value);
