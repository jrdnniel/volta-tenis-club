import express from 'express';
import crypto from 'crypto';
import { query, withTransaction } from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { mapCoachSchedule } from '../utils/mappers.js';
import {
  getHourlySlotEnd,
  isValidHourlyRange,
  splitRangeAroundSlot,
} from '../utils/coachSchedulePolicy.js';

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
    const { coachId, dayOfWeek, startTime, endTime } = req.body || {};
    const targetCoachId = req.user.role === 'admin' && coachId ? coachId : req.user.uid;
    const dayNum = Number(dayOfWeek);
    if (
      !Number.isInteger(dayNum) ||
      dayNum < 0 ||
      dayNum > 6 ||
      !isValidHourlyRange(startTime, endTime)
    ) {
      return res.status(400).json({ error: 'Hari dan rentang jadwal harus menggunakan slot penuh per jam.' });
    }

    const coachRows = await query(
      "SELECT uid, display_name FROM users WHERE uid = ? AND role = 'coach' AND is_active = 1 LIMIT 1",
      [targetCoachId]
    );
    if (coachRows.length === 0) {
      return res.status(404).json({ error: 'Pelatih tidak ditemukan atau tidak aktif.' });
    }
    const resolvedCoachName = coachRows[0].display_name || '';

    const existing = await query(
      'SELECT id FROM coach_schedules WHERE coach_id = ? AND day_of_week = ? AND start_time = ? LIMIT 1',
      [targetCoachId, dayNum, startTime]
    );
    if (existing.length > 0) {
      await query(
        'UPDATE coach_schedules SET is_available = 1, end_time = ?, coach_name = ? WHERE id = ?',
        [endTime, resolvedCoachName, existing[0].id]
      );
      return res.status(200).json({ id: existing[0].id, reactivated: true });
    }

    const id = crypto.randomUUID();
    await query(
      `INSERT INTO coach_schedules (id, coach_id, coach_name, day_of_week, start_time, end_time, is_available)
       VALUES (?, ?, ?, ?, ?, ?, 1)`,
      [id, targetCoachId, resolvedCoachName, dayNum, startTime, endTime]
    );
    res.status(201).json({ id });
  } catch (err) {
    next(err);
  }
});

router.post('/toggle-slot', requireAuth, requireRole('coach', 'admin'), async (req, res, next) => {
  try {
    const { coachId, dayOfWeek, startTime } = req.body || {};
    const targetCoachId = req.user.role === 'admin' && coachId ? coachId : req.user.uid;
    const dayNum = Number(dayOfWeek);
    const endTime = getHourlySlotEnd(startTime);
    if (!Number.isInteger(dayNum) || dayNum < 0 || dayNum > 6 || !endTime) {
      return res.status(400).json({ error: 'Hari atau slot jadwal per jam tidak valid.' });
    }

    const result = await withTransaction(async (conn) => {
      const [coachRows] = await conn.execute(
        "SELECT uid, display_name FROM users WHERE uid = ? AND role = 'coach' AND is_active = 1 LIMIT 1 FOR UPDATE",
        [targetCoachId]
      );
      if (coachRows.length === 0) {
        const err = new Error('Pelatih tidak ditemukan atau tidak aktif.');
        err.status = 404;
        throw err;
      }
      const verifiedCoachName = coachRows[0].display_name || '';
      const [scheduleRows] = await conn.execute(
        `SELECT * FROM coach_schedules
         WHERE coach_id = ? AND day_of_week = ? FOR UPDATE`,
        [targetCoachId, dayNum]
      );
      const activeCoveringRows = scheduleRows.filter(
        (schedule) =>
          Boolean(schedule.is_available) &&
          String(schedule.start_time).slice(0, 5) <= startTime &&
          String(schedule.end_time).slice(0, 5) >= endTime
      );

      if (activeCoveringRows.length > 0) {
        const [conflicts] = await conn.execute(
          `SELECT id FROM bookings
           WHERE coach_id = ? AND status = 'confirmed' AND date >= CURDATE()
             AND (DAYOFWEEK(STR_TO_DATE(date, '%Y-%m-%d')) - 1) = ?
             AND start_time < ? AND end_time > ?
           LIMIT 1 FOR UPDATE`,
          [targetCoachId, dayNum, endTime, startTime]
        );
        if (conflicts.length > 0) {
          const err = new Error(
            'Slot tidak dapat dinonaktifkan karena ada booking member yang terkonfirmasi pada hari dan jam tersebut.'
          );
          err.status = 409;
          throw err;
        }

        const overlappingRows = scheduleRows.filter(
          (schedule) =>
            Boolean(schedule.is_available) &&
            String(schedule.start_time).slice(0, 5) < endTime &&
            String(schedule.end_time).slice(0, 5) > startTime
        );
        const coachDisplayName =
          verifiedCoachName || overlappingRows[0]?.coach_name || '';
        const ids = overlappingRows.map((schedule) => schedule.id);
        if (ids.length > 0) {
          await conn.execute(
            `DELETE FROM coach_schedules WHERE id IN (${ids.map(() => '?').join(', ')})`,
            ids
          );
        }

        const remainingRanges = overlappingRows.flatMap((schedule) =>
          splitRangeAroundSlot(schedule.start_time, schedule.end_time, startTime, endTime)
        );
        for (const range of remainingRanges) {
          await conn.execute(
            `INSERT INTO coach_schedules
             (id, coach_id, coach_name, day_of_week, start_time, end_time, is_available)
             VALUES (?, ?, ?, ?, ?, ?, 1)`,
            [crypto.randomUUID(), targetCoachId, coachDisplayName, dayNum, range.startTime, range.endTime]
          );
        }

        await conn.execute(
          `INSERT INTO coach_schedules
           (id, coach_id, coach_name, day_of_week, start_time, end_time, is_available)
           VALUES (?, ?, ?, ?, ?, ?, 0)`,
          [crypto.randomUUID(), targetCoachId, coachDisplayName, dayNum, startTime, endTime]
        );
        return { isAvailable: false };
      }

      const coachDisplayName = verifiedCoachName;
      await conn.execute(
        `INSERT INTO coach_schedules
         (id, coach_id, coach_name, day_of_week, start_time, end_time, is_available)
         VALUES (?, ?, ?, ?, ?, ?, 1)`,
        [crypto.randomUUID(), targetCoachId, coachDisplayName, dayNum, startTime, endTime]
      );
      return { isAvailable: true };
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.delete('/bulk', requireAuth, requireRole('coach', 'admin'), async (req, res, next) => {
  try {
    const scheduleIds = [...new Set(
      Array.isArray(req.body?.scheduleIds)
        ? req.body.scheduleIds.filter((id) => typeof id === 'string' && id.trim())
        : []
    )];
    if (scheduleIds.length === 0 || scheduleIds.length > 100) {
      return res.status(400).json({ error: 'Pilih antara 1 sampai 100 slot jadwal untuk dihapus.' });
    }

    await withTransaction(async (conn) => {
      const [rows] = await conn.execute(
        `SELECT * FROM coach_schedules
         WHERE id IN (${scheduleIds.map(() => '?').join(', ')}) FOR UPDATE`,
        scheduleIds
      );
      if (rows.length !== scheduleIds.length) {
        const err = new Error('Sebagian slot jadwal tidak ditemukan.');
        err.status = 404;
        throw err;
      }
      if (req.user.role !== 'admin' && rows.some((row) => row.coach_id !== req.user.uid)) {
        const err = new Error('Anda tidak memiliki izin menghapus sebagian slot jadwal yang dipilih.');
        err.status = 403;
        throw err;
      }

      for (const schedule of rows) {
        const [conflicts] = await conn.execute(
          `SELECT id FROM bookings
           WHERE coach_id = ? AND status = 'confirmed' AND date >= CURDATE()
             AND (DAYOFWEEK(STR_TO_DATE(date, '%Y-%m-%d')) - 1) = ?
             AND start_time < ? AND end_time > ?
           LIMIT 1`,
          [schedule.coach_id, Number(schedule.day_of_week), schedule.end_time, schedule.start_time]
        );
        if (conflicts.length > 0) {
          const err = new Error(
            `Jadwal ${schedule.start_time}–${schedule.end_time} tidak dapat dihapus karena memiliki booking member yang terkonfirmasi.`
          );
          err.status = 409;
          throw err;
        }
      }

      await conn.execute(
        `DELETE FROM coach_schedules WHERE id IN (${scheduleIds.map(() => '?').join(', ')})`,
        scheduleIds
      );
    });

    res.json({ success: true, deletedCount: scheduleIds.length });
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
    if (
      (dayOfWeek !== undefined &&
        (!Number.isInteger(Number(dayOfWeek)) || Number(dayOfWeek) < 0 || Number(dayOfWeek) > 6)) ||
      ((startTime !== undefined || endTime !== undefined) &&
        !isValidHourlyRange(startTime ?? sched.start_time, endTime ?? sched.end_time))
    ) {
      return res.status(400).json({ error: 'Hari dan rentang jadwal harus menggunakan slot penuh per jam.' });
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
