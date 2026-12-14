import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

import authRoutes from './routes/auth.js';
import usersRoutes from './routes/users.js';
import invitesRoutes from './routes/invites.js';
import courtsRoutes from './routes/courts.js';
import coachSchedulesRoutes from './routes/coachSchedules.js';
import packagesRoutes from './routes/packages.js';
import memberPackagesRoutes from './routes/memberPackages.js';
import duesRoutes from './routes/dues.js';
import bookingsRoutes from './routes/bookings.js';
import juniorGroupSessionsRoutes from './routes/juniorGroupSessions.js';
import notificationsRoutes from './routes/notifications.js';
import newsRoutes from './routes/news.js';
import galleryRoutes from './routes/gallery.js';
import { query } from './config/db.js';
import { verifyProofAccess } from './utils/privateProofs.js';
import { createRateLimit } from './middleware/rateLimit.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const app = express();
const PORT = Number(process.env.PORT || 5000);

app.use(
  cors({
    origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : ['http://localhost:5173'],
    credentials: true,
    exposedHeaders: ['X-Page', 'X-Limit', 'X-Total-Count'],
  })
);
app.disable('x-powered-by');

// Di belakang reverse proxy (Nginx, Cloudflare, dll) isi TRUST_PROXY agar req.ip = IP klien asli.
// Nilai: jumlah hop (mis. 1), atau 'true'. Kosong = tidak mempercayai header proxy.
if (process.env.TRUST_PROXY) {
  const rawTrust = process.env.TRUST_PROXY.trim();
  app.set('trust proxy', /^\d+$/.test(rawTrust) ? Number(rawTrust) : rawTrust === 'true');
}

app.use((_req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('X-Frame-Options', 'SAMEORIGIN');
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.set('Cross-Origin-Resource-Policy', 'cross-origin');
  next();
});
// Batas laju umum untuk seluruh API (batas khusus auth/OTP ada di routes/auth.js).
app.use(
  '/api',
  createRateLimit({
    windowMs: 15 * 60 * 1000,
    max: 3000,
    scope: 'api-global',
    message: 'Terlalu banyak permintaan. Coba lagi beberapa saat lagi.',
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

const uploadsDir = path.resolve(__dirname, '../uploads');
const proofsDir = path.join(uploadsDir, 'proofs');

app.use('/uploads/avatars', express.static(path.join(uploadsDir, 'avatars')));
app.use('/uploads/landing', express.static(path.join(uploadsDir, 'landing')));
app.get('/uploads/proofs/:filename', (req, res, next) => {
  const filename = req.params.filename;
  if (!verifyProofAccess({ filename, expires: req.query.expires, signature: req.query.sig })) {
    return res.status(403).json({ error: 'Tautan bukti pembayaran tidak valid atau telah kedaluwarsa.' });
  }
  return res.sendFile(path.join(proofsDir, filename), (err) => {
    if (err) next(err);
  });
});

app.get('/api/health', async (_req, res) => {
  try {
    await query('SELECT 1');
    res.json({ status: 'ok', database: 'mysql' });
  } catch (err) {
    console.error('Health check gagal:', err);
    res.status(500).json({ status: 'error' });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/invites', invitesRoutes);
app.use('/api/courts', courtsRoutes);
app.use('/api/coach-schedules', coachSchedulesRoutes);
app.use('/api/packages', packagesRoutes);
app.use('/api/member-packages', memberPackagesRoutes);
app.use('/api/dues', duesRoutes);
app.use('/api/bookings', bookingsRoutes);
app.use('/api/junior-group-sessions', juniorGroupSessionsRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/news', newsRoutes);
app.use('/api/gallery', galleryRoutes);

app.use((err, _req, res, _next) => {
  if (err?.name === 'MulterError' && !err.status) {
    err.status = 400;
    if (err.code === 'LIMIT_FILE_SIZE') err.message = 'Ukuran file melebihi batas yang diizinkan.';
  }
  const status = err.status || 500;
  if (status >= 500) {
    console.error('Server error:', err);
  }
  res.status(status).json({
    error: status >= 500 ? 'Terjadi kesalahan pada server.' : err.message || 'Permintaan tidak valid.',
    code: status >= 500 ? undefined : err.code || undefined,
  });
});

app.listen(PORT, () => {
  console.log(`🚀 Volta Tenis Backend API berjalan di http://localhost:${PORT}`);
});
