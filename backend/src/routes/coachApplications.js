import express from 'express';
import crypto from 'crypto';
import { query } from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { mapCoachApplication, toMysqlDatetime } from '../utils/mappers.js';

const router = express.Router();

router.post('/', async (req, res, next) => {
  try {
    const {
      fullName,
      name,
      email,
      phone,
      experience = '',
      experienceYears = 0,
      certifications = '',
      specialty = '',
      portfolioUrl = '',
      motivation = '',
      appliedAt,
    } = req.body || {};

    const id = crypto.randomUUID();
    await query(
      `INSERT INTO coach_applications (id, full_name, name, email, phone, experience, experience_years, certifications, specialty, portfolio_url, motivation, status, applied_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
      [
        id,
        fullName || name || '',
        name || fullName || '',
        email || '',
        phone || '',
        experience,
        Number(experienceYears) || 0,
        certifications,
        specialty,
        portfolioUrl,
        motivation,
        toMysqlDatetime(appliedAt) || new Date(),
      ]
    );
    res.status(201).json({ id });
  } catch (err) {
    next(err);
  }
});

router.get('/', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { status } = req.query;
    const rows = status
      ? await query('SELECT * FROM coach_applications WHERE status = ? ORDER BY created_at DESC', [status])
      : await query('SELECT * FROM coach_applications ORDER BY created_at DESC');
    res.json(rows.map(mapCoachApplication));
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/status', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { status, reviewNote = '' } = req.body || {};
    if (!['pending', 'approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Status lamaran tidak valid.' });
    }
    await query(
      'UPDATE coach_applications SET status = ?, reviewed_by = ?, reviewed_at = NOW(), review_note = ? WHERE id = ?',
      [status, req.user.uid, reviewNote, req.params.id]
    );
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

export default router;
