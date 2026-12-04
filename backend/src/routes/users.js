import express from 'express';
import { query } from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { mapUser } from '../utils/mappers.js';

const router = express.Router();

router.get('/coaches', requireAuth, async (req, res, next) => {
  try {
    const includeInactive = req.query.all === 'true' && req.user.role === 'admin';
    const sql = includeInactive
      ? "SELECT * FROM users WHERE role = 'coach' ORDER BY display_name ASC"
      : "SELECT * FROM users WHERE role = 'coach' AND is_active = 1 ORDER BY display_name ASC";
    const rows = await query(sql);
    res.json(rows.map(mapUser));
  } catch (err) {
    next(err);
  }
});

router.get('/members', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const onlyActive = req.query.activeOnly === 'true';
    const sql = onlyActive
      ? "SELECT * FROM users WHERE role = 'member' AND is_active = 1 ORDER BY display_name ASC"
      : "SELECT * FROM users WHERE role = 'member' ORDER BY display_name ASC";
    const rows = await query(sql);
    res.json(rows.map(mapUser));
  } catch (err) {
    next(err);
  }
});

router.get('/:uid', requireAuth, async (req, res, next) => {
  try {
    if (req.user.role !== 'admin' && req.user.uid !== req.params.uid) {
      return res.status(403).json({ error: 'Akses ditolak.' });
    }
    const rows = await query('SELECT * FROM users WHERE uid = ? LIMIT 1', [req.params.uid]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
    }
    res.json(mapUser(rows[0]));
  } catch (err) {
    next(err);
  }
});

router.patch('/:uid', requireAuth, async (req, res, next) => {
  try {
    const targetUid = req.params.uid;
    const isAdmin = req.user.role === 'admin';
    if (!isAdmin && req.user.uid !== targetUid) {
      return res.status(403).json({ error: 'Akses ditolak.' });
    }

    const {
      displayName,
      phone,
      address,
      photoURL,
      hourlyRate,
      specialty,
      bio,
      experienceYears,
      isActive,
      role,
      membershipType,
    } = req.body || {};

    const updates = [];
    const params = [];

    if (displayName !== undefined) { updates.push('display_name = ?'); params.push(displayName); }
    if (phone !== undefined) { updates.push('phone = ?'); params.push(phone); }
    if (address !== undefined) { updates.push('address = ?'); params.push(address); }
    if (photoURL !== undefined) { updates.push('photo_url = ?'); params.push(photoURL); }
    if (specialty !== undefined) { updates.push('specialty = ?'); params.push(specialty); }
    if (bio !== undefined) { updates.push('bio = ?'); params.push(bio); }
    if (experienceYears !== undefined) { updates.push('experience_years = ?'); params.push(String(experienceYears)); }

    if (isAdmin) {
      if (hourlyRate !== undefined) { updates.push('hourly_rate = ?'); params.push(Number(hourlyRate) || 0); }
      if (isActive !== undefined) { updates.push('is_active = ?'); params.push(isActive ? 1 : 0); }
      if (role !== undefined && ['admin', 'coach', 'member'].includes(role)) {
        updates.push('role = ?');
        params.push(role);
      }
      if (membershipType !== undefined) {
        updates.push('membership_type = ?');
        params.push(membershipType);
      }
    }

    if (updates.length > 0) {
      params.push(targetUid);
      await query(`UPDATE users SET ${updates.join(', ')} WHERE uid = ?`, params);
    }

    const rows = await query('SELECT * FROM users WHERE uid = ? LIMIT 1', [targetUid]);
    res.json(mapUser(rows[0]));
  } catch (err) {
    next(err);
  }
});

router.patch('/:uid/active', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { isActive } = req.body || {};
    await query('UPDATE users SET is_active = ? WHERE uid = ?', [isActive ? 1 : 0, req.params.uid]);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.patch('/:uid/role', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { role } = req.body || {};
    if (!['admin', 'coach', 'member'].includes(role)) {
      return res.status(400).json({ error: 'Role tidak valid.' });
    }
    await query('UPDATE users SET role = ? WHERE uid = ?', [role, req.params.uid]);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

export default router;
