import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

import authRoutes from './routes/auth.js';
import usersRoutes from './routes/users.js';
import invitesRoutes from './routes/invites.js';
import courtsRoutes from './routes/courts.js';
import coachSchedulesRoutes from './routes/coachSchedules.js';
import coachApplicationsRoutes from './routes/coachApplications.js';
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

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const app = express();
const PORT = Number(process.env.PORT || 5000);

app.use(
  cors({
    origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : ['http://localhost:5173'],
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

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
    res.status(500).json({ status: 'error', error: err.message });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/invites', invitesRoutes);
app.use('/api/courts', courtsRoutes);
app.use('/api/coach-schedules', coachSchedulesRoutes);
app.use('/api/coach-applications', coachApplicationsRoutes);
app.use('/api/packages', packagesRoutes);
app.use('/api/member-packages', memberPackagesRoutes);
app.use('/api/dues', duesRoutes);
app.use('/api/bookings', bookingsRoutes);
app.use('/api/junior-group-sessions', juniorGroupSessionsRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/news', newsRoutes);
app.use('/api/gallery', galleryRoutes);

app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  if (status >= 500) {
    console.error('Server error:', err);
  }
  res.status(status).json({
    error: err.message || 'Terjadi kesalahan pada server.',
    code: err.code || undefined,
  });
});

app.listen(PORT, () => {
  console.log(`🚀 Volta Tenis Backend API berjalan di http://localhost:${PORT}`);
});
