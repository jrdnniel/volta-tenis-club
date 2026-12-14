import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';

const JWT_SECRET = String(process.env.JWT_SECRET || '').trim();

if (JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET wajib diatur dan memiliki minimal 32 karakter.');
}

// Hanya kolom yang dibutuhkan semua route. Kolom besar (photo_url, bio, address) sengaja tidak dimuat
// di setiap request; route yang membutuhkannya mengambil sendiri (contoh: GET /api/auth/me).
const AUTH_USER_COLUMNS = 'uid, email, password_hash, display_name, role, is_active';

/**
 * Sidik jari password: berubah otomatis saat password diganti, sehingga token lama
 * tidak berlaku lagi setelah reset kata sandi. Tidak membocorkan hash karena memakai HMAC.
 */
export const passwordFingerprint = (passwordHash = '') =>
  crypto.createHmac('sha256', JWT_SECRET).update(String(passwordHash)).digest('hex').slice(0, 16);

const safeEqual = (a, b) => {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
};

export const signToken = (user) => {
  return jwt.sign(
    {
      uid: user.uid,
      email: user.email,
      role: user.role,
      pv: passwordFingerprint(user.password_hash),
    },
    JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

const readBearerToken = (req) => {
  const authHeader = req.headers.authorization || '';
  return authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
};

/**
 * Memuat user dari token. Mengembalikan { user } atau { error: { status, message } }.
 */
const resolveUserFromToken = async (token) => {
  let decoded;
  try {
    decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    return { error: { status: 401, message: 'Sesi tidak valid atau telah kedaluwarsa.' } };
  }

  const rows = await query(`SELECT ${AUTH_USER_COLUMNS} FROM users WHERE uid = ? LIMIT 1`, [decoded.uid]);
  if (rows.length === 0) {
    return { error: { status: 401, message: 'Akun pengguna tidak ditemukan.' } };
  }

  const userRow = rows[0];
  // Token lama (sebelum fitur ini) tidak punya "pv" dan tetap diterima sampai kedaluwarsa.
  if (decoded.pv !== undefined && !safeEqual(decoded.pv, passwordFingerprint(userRow.password_hash))) {
    return { error: { status: 401, message: 'Sesi tidak valid atau telah kedaluwarsa.' } };
  }
  if (!userRow.is_active) {
    return { error: { status: 403, message: 'Akun Anda sedang dinonaktifkan oleh Admin.' } };
  }
  return { user: userRow };
};

export const requireAuth = async (req, res, next) => {
  try {
    const token = readBearerToken(req);
    if (!token) {
      return res.status(401).json({ error: 'Token autentikasi tidak ditemukan.' });
    }

    const { user, error } = await resolveUserFromToken(token);
    if (error) {
      return res.status(error.status).json({ error: error.message });
    }

    req.user = user;
    next();
  } catch (err) {
    // Kegagalan database tidak boleh tampak sebagai "sesi tidak valid".
    next(err);
  }
};

/**
 * Seperti requireAuth, tetapi tidak menolak request tanpa token. req.user hanya terisi jika token valid.
 */
export const optionalAuth = async (req, _res, next) => {
  try {
    const token = readBearerToken(req);
    if (token) {
      const { user } = await resolveUserFromToken(token);
      if (user) req.user = user;
    }
    next();
  } catch (err) {
    next(err);
  }
};

export const requireRole = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Anda tidak memiliki izin untuk mengakses fitur ini.' });
    }
    next();
  };
};
