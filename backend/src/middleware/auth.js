import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';

const JWT_SECRET = String(process.env.JWT_SECRET || '').trim();

if (JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET wajib diatur dan memiliki minimal 32 karakter.');
}

export const signToken = (user) => {
  return jwt.sign(
    {
      uid: user.uid,
      email: user.email,
      role: user.role,
    },
    JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

export const requireAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

    if (!token) {
      return res.status(401).json({ error: 'Token autentikasi tidak ditemukan.' });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    const rows = await query('SELECT * FROM users WHERE uid = ? LIMIT 1', [decoded.uid]);

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Akun pengguna tidak ditemukan.' });
    }

    const userRow = rows[0];
    if (!userRow.is_active) {
      return res.status(403).json({ error: 'Akun Anda sedang dinonaktifkan oleh Admin.' });
    }

    req.user = userRow;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Sesi tidak valid atau telah kedaluwarsa.' });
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
