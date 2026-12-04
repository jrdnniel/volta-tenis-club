import express from 'express';
import crypto from 'crypto';
import { query } from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { mapCoachSchedule } from '../utils/mappers.js';

const router = express.Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { coachId, dayOfWeek, startTime, endTime } = req.query;
    if (coachId) {
      const rows = await query(
        'SELECT * FROM coach_schedules WHERE coach_id = ? ORDER BY day_of_week ASC, start_time ASC',
        [coachId]
      );
      return res.json(rows.map(mapCoachSchedule));
    }

    if (dayOfWeek !== undefined) {
      const rows = await query(
        'SELECT * FROM coach_schedules WHERE day_of_week = ? AND is_available = 1',
        [Number(dayOfWeek)]
      );
      const mapped = rows.map(mapCoachSchedule);
      if (startTime && endTime) {
        return res.json(mapped.filter((s) => s.startTime <= startTime && s.endTime >= endTime));
      }
      return res.json(mapped);
    }

    const rows = await query('SELECT * FROM coach_schedules ORDER BY day_of_week ASC, start_time ASC');
    res.json(rows.map(mapCoachSchedule));
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, requireRole('coach', 'admin'), async (req, res, next) => {
  try {
    const { coachId, coachName, dayOfWeek, startTime, endTime } = req.body || {};
    const targetCoachId = req.user.role === 'admin' && coachId ? coachId : req.user.uid;
    const dayNum = Number(dayOfWeek);

    const existing = await query(
      'SELECT id FROM coach_schedules WHERE coach_id = ? AND day_of_week = ? AND start_time = ? LIMIT 1',
      [targetCoachId, dayNum, startTime]
    );
    if (existing.length > 0) {
      await query(
        'UPDATE coach_schedules SET is_available = 1, end_time = ?, coach_name = ? WHERE id = ?',
        [endTime, coachName || req.user.display_name || '', existing[0].id]
      );
      return res.status(200).json({ id: existing[0].id, reactivated: true });
    }

    const id = crypto.randomUUID();
    await query(
      `INSERT INTO coach_schedules (id, coach_id, coach_name, day_of_week, start_time, end_time, is_available)
       VALUES (?, ?, ?, ?, ?, ?, 1)`,
      [id, targetCoachId, coachName || req.user.display_name || '', dayNum, startTime, endTime]
    );
    res.status(201).json({ id });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireAuth, requireRole('coach', 'admin'), async (req, res, next) => {
  try {
    const { isAvailable, dayOfWeek, startTime, endTime } = req.body || {};
    const existingRows = await query('SELECT * FROM coach_schedules WHERE id = ? LIMIT 1', [req.params.id]);
    if (existingRows.length === 0) {
      return res.status(404).json({ error: 'Slot jadwal tidak ditemukan.' });
    }
    const sched = existingRows[0];
    if (req.user.role !== 'admin' && sched.coach_id !== req.user.uid) {
      return res.status(403).json({ error: 'Akses ditolak.' });
    }

    if (isAvailable === false || isAvailable === 0) {
      const conflicts = await query(
        `SELECT id, date, start_time, end_time FROM bookings
         WHERE coach_id = ? AND status = 'confirmed' AND date >= CURDATE()
           AND (DAYOFWEEK(STR_TO_DATE(date, '%Y-%m-%d')) - 1) = ?
           AND start_time < ? AND end_time > ?`,
        [sched.coach_id, Number(sched.day_of_week), sched.end_time, sched.start_time]
      );
      if (conflicts.length > 0) {
        return res.status(409).json({
          error: `Tidak dapat menonaktifkan slot ini karena terdapat ${conflicts.length} booking Member yang terkonfirmasi pada jadwal tersebut.`,
        });
      }
    }

    const updates = [];
    const params = [];
    if (isAvailable !== undefined) { updates.push('is_available = ?'); params.push(isAvailable ? 1 : 0); }
    if (dayOfWeek !== undefined) { updates.push('day_of_week = ?'); params.push(Number(dayOfWeek)); }
    if (startTime !== undefined) { updates.push('start_time = ?'); params.push(startTime); }
    if (endTime !== undefined) { updates.push('end_time = ?'); params.push(endTime); }

    if (updates.length > 0) {
      params.push(req.params.id);
      await query(`UPDATE coach_schedules SET ${updates.join(', ')} WHERE id = ?`, params);
    }
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, requireRole('coach', 'admin'), async (req, res, next) => {
  try {
    const existingRows = await query('SELECT * FROM coach_schedules WHERE id = ? LIMIT 1', [req.params.id]);
    if (existingRows.length === 0) {
      return res.status(404).json({ error: 'Slot jadwal tidak ditemukan.' });
    }
    const sched = existingRows[0];
    if (req.user.role !== 'admin' && sched.coach_id !== req.user.uid) {
      return res.status(403).json({ error: 'Akses ditolak.' });
    }

    const conflicts = await query(
      `SELECT id FROM bookings
       WHERE coach_id = ? AND status = 'confirmed' AND date >= CURDATE()
         AND (DAYOFWEEK(STR_TO_DATE(date, '%Y-%m-%d')) - 1) = ?
         AND start_time < ? AND end_time > ?`,
      [sched.coach_id, Number(sched.day_of_week), sched.end_time, sched.start_time]
    );
    if (conflicts.length > 0) {
      return res.status(409).json({
        error: 'Tidak dapat menghapus slot ini karena sudah ada booking Member yang terkonfirmasi pada hari dan jam tersebut.',
      });
    }

    await query('DELETE FROM coach_schedules WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

export default router;
