import express from 'express';
import crypto from 'crypto';
import { query } from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { mapInviteToken } from '../utils/mappers.js';

const router = express.Router();

const maskEmail = (email = '') => {
  const [local, domain] = String(email).split('@');
  if (!local || !domain) return '';
  if (local.length <= 2) return `${local[0] || '*'}***@${domain}`;
  return `${local.slice(0, 2)}${'*'.repeat(Math.min(5, local.length - 2))}@${domain}`;
};

router.get('/validate/:code', async (req, res, next) => {
  try {
    const rows = await query(
      'SELECT * FROM invite_tokens WHERE code = ? AND is_used = 0 LIMIT 1',
      [req.params.code]
    );
    if (rows.length === 0) {
      return res.json(null);
    }
    const token = rows[0];
    if (token.expires_at && new Date(token.expires_at) < new Date()) {
      return res.json(null);
    }
    res.json({
      id: token.id,
      role: token.role,
      targetName: token.target_name || '',
      isEmailLocked: Boolean(token.target_email),
      targetEmailMasked: token.target_email ? maskEmail(token.target_email) : '',
      expiresAt: token.expires_at,
      isUsed: Boolean(token.is_used),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { createdBy } = req.query;
    const rows = createdBy
      ? await query('SELECT * FROM invite_tokens WHERE created_by = ? ORDER BY created_at DESC', [createdBy])
      : await query('SELECT * FROM invite_tokens ORDER BY created_at DESC');
    res.json(rows.map(mapInviteToken));
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const {
      role = 'admin',
      targetEmail = '',
      targetName = '',
      expiresInHours = 72,
    } = req.body || {};

    const targetRole = role === 'coach' ? 'coach' : 'admin';
    const cleanEmail = String(targetEmail || '').trim().toLowerCase();
    const cleanName = String(targetName || '').trim();

    if (cleanEmail) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({ error: 'Format email penerima tidak valid.' });
      }
      const existingUser = await query('SELECT uid FROM users WHERE email = ? LIMIT 1', [cleanEmail]);
      if (existingUser.length > 0) {
        return res.status(409).json({
          error: `Email ${cleanEmail} sudah terdaftar di sistem.`,
        });
      }
    }

    const id = crypto.randomUUID();
    const code = crypto.randomBytes(20).toString('hex');
    const expiresAt = new Date(Date.now() + Number(expiresInHours || 72) * 3600 * 1000);

    await query(
      `INSERT INTO invite_tokens (id, code, role, target_email, target_name, pin_hash, pin_attempts, created_by, expires_at, is_used)
       VALUES (?, ?, ?, ?, ?, NULL, 0, ?, ?, 0)`,
      [id, code, targetRole, cleanEmail || null, cleanName || null, req.user.uid, expiresAt]
    );

    res.status(201).json({
      id,
      code,
      role: targetRole,
      targetEmail: cleanEmail || '',
      targetName: cleanName || '',
      expiresAt,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:idOrCode/use', requireAuth, async (req, res, next) => {
  try {
    const { usedByUid } = req.body || {};
    const rows = await query('SELECT * FROM invite_tokens WHERE id = ? OR code = ? LIMIT 1', [
      req.params.idOrCode,
      req.params.idOrCode,
    ]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Token tidak ditemukan.' });
    }
    const inv = rows[0];
    if (req.user.role !== 'admin' && inv.used_by && inv.used_by !== req.user.uid) {
      return res.status(403).json({ error: 'Akses ditolak.' });
    }
    await query(
      'UPDATE invite_tokens SET is_used = 1, used_by = COALESCE(used_by, ?), used_at = COALESCE(used_at, NOW()) WHERE id = ?',
      [usedByUid || req.user.uid, inv.id]
    );
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const rows = await query('SELECT * FROM invite_tokens WHERE id = ? LIMIT 1', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Token undangan tidak ditemukan.' });
    }
    if (rows[0].is_used) {
      return res.status(400).json({ error: 'Token yang sudah digunakan tidak dapat dihapus.' });
    }
    await query('DELETE FROM invite_tokens WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

export default router;
