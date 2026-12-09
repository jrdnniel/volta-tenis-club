import express from 'express';
import crypto from 'crypto';
import { query } from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { mapNotification } from '../utils/mappers.js';

const router = express.Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const targetRole = req.user.role === 'admin' ? 'admin' : req.user.role === 'coach' ? 'coach' : 'member';
    let rows;
    if (targetRole === 'member') {
      rows = await query(
        "SELECT * FROM notifications WHERE target_role = 'member' AND user_id = ? ORDER BY created_at DESC LIMIT 100",
        [req.user.uid]
      );
    } else if (targetRole === 'coach') {
      rows = await query(
        "SELECT * FROM notifications WHERE target_role = 'coach' AND (user_id IS NULL OR user_id = ?) ORDER BY created_at DESC LIMIT 100",
        [req.user.uid]
      );
    } else {
      rows = await query(
        "SELECT * FROM notifications WHERE target_role = 'admin' ORDER BY created_at DESC LIMIT 100"
      );
    }
    res.json(rows.map(mapNotification));
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const {
      type = 'SESSION_COMPLETED',
      title = '',
      message = '',
      bookingId = null,
      coachId = null,
      coachName = '',
      targetRole,
      role,
      userId = null,
      link = null,
      metadata = {},
    } = req.body || {};

    const resolvedRole = targetRole || role || 'admin';
    const mergedMeta = { ...(metadata || {}) };
    if (link && !mergedMeta.link) mergedMeta.link = link;

    const id = crypto.randomUUID();
    await query(
      `INSERT INTO notifications (id, type, title, message, booking_id, coach_id, coach_name, target_role, user_id, is_read, metadata_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
      [
        id,
        type,
        title,
        message,
        bookingId,
        coachId,
        coachName,
        resolvedRole,
        userId,
        JSON.stringify(mergedMeta),
      ]
    );
    res.status(201).json({ id });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/read', requireAuth, async (req, res, next) => {
  try {
    const targetRole = req.user.role === 'admin' ? 'admin' : req.user.role === 'coach' ? 'coach' : 'member';
    if (targetRole === 'admin') {
      await query(
        "UPDATE notifications SET is_read = 1, read_at = NOW() WHERE id = ? AND target_role = 'admin'",
        [req.params.id]
      );
    } else if (targetRole === 'coach') {
      await query(
        "UPDATE notifications SET is_read = 1, read_at = NOW() WHERE id = ? AND target_role = 'coach' AND (user_id IS NULL OR user_id = ?)",
        [req.params.id, req.user.uid]
      );
    } else {
      await query(
        "UPDATE notifications SET is_read = 1, read_at = NOW() WHERE id = ? AND target_role = 'member' AND user_id = ?",
        [req.params.id, req.user.uid]
      );
    }
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.post('/read-all', requireAuth, async (req, res, next) => {
  try {
    const targetRole = req.user.role === 'admin' ? 'admin' : req.user.role === 'coach' ? 'coach' : 'member';
    if (targetRole === 'member') {
      await query(
        "UPDATE notifications SET is_read = 1, read_at = NOW() WHERE target_role = 'member' AND user_id = ? AND is_read = 0",
        [req.user.uid]
      );
    } else if (targetRole === 'coach') {
      await query(
        "UPDATE notifications SET is_read = 1, read_at = NOW() WHERE target_role = 'coach' AND (user_id IS NULL OR user_id = ?) AND is_read = 0",
        [req.user.uid]
      );
    } else {
      await query(
        "UPDATE notifications SET is_read = 1, read_at = NOW() WHERE target_role = 'admin' AND is_read = 0"
      );
    }
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

export default router;
