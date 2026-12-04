import express from 'express';
import crypto from 'crypto';
import { query } from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { mapCourt, parseJsonSafe } from '../utils/mappers.js';
import { BASECAMP_SCHEDULE_CONFIG } from '../utils/defaultData.js';

const router = express.Router();

router.get('/basecamp-schedule', async (_req, res, next) => {
  try {
    const rows = await query(
      "SELECT config_json FROM club_settings WHERE setting_key = 'basecamp_schedule' LIMIT 1"
    );
    if (rows.length > 0) {
      return res.json({ config: parseJsonSafe(rows[0].config_json, BASECAMP_SCHEDULE_CONFIG) });
    }
    res.json({ config: BASECAMP_SCHEDULE_CONFIG });
  } catch (err) {
    next(err);
  }
});

router.put('/basecamp-schedule', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { config } = req.body || {};
    if (!config) {
      return res.status(400).json({ error: 'Konfigurasi jadwal wajib diisi.' });
    }
    await query(
      `INSERT INTO club_settings (setting_key, config_json, updated_by)
       VALUES ('basecamp_schedule', ?, ?)
       ON DUPLICATE KEY UPDATE config_json = VALUES(config_json), updated_by = VALUES(updated_by)`,
      [JSON.stringify(config), req.user.uid]
    );
    res.json({ success: true, config });
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const includeInactive = req.query.all === 'true';
    const sql = includeInactive
      ? 'SELECT * FROM courts ORDER BY is_active DESC, name ASC'
      : 'SELECT * FROM courts WHERE is_active = 1 ORDER BY name ASC';
    const rows = await query(sql);
    res.json(rows.map(mapCourt));
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const {
      name,
      locationId = '',
      locationName = '',
      address = '',
      type = 'basecamp',
      environment = 'outdoor',
      surface = 'hard',
      pricePerHour = 0,
      isIndoor = false,
      maxConcurrentSessions = 2,
      description = '',
    } = req.body || {};

    if (!name) return res.status(400).json({ error: 'Nama lapangan wajib diisi.' });

    const id = crypto.randomUUID();
    await query(
      `INSERT INTO courts (id, name, location_id, location_name, address, type, environment, surface, price_per_hour, is_indoor, is_active, max_concurrent_sessions, description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      [
        id,
        name,
        locationId,
        locationName,
        address,
        type,
        environment,
        surface,
        Number(pricePerHour) || 0,
        isIndoor ? 1 : 0,
        Number(maxConcurrentSessions) || 2,
        description,
      ]
    );
    res.status(201).json({ id });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { name, surface, pricePerHour, isIndoor, description, isActive } = req.body || {};
    const updates = [];
    const params = [];
    if (name !== undefined) { updates.push('name = ?'); params.push(name); }
    if (surface !== undefined) { updates.push('surface = ?'); params.push(surface); }
    if (pricePerHour !== undefined) { updates.push('price_per_hour = ?'); params.push(Number(pricePerHour) || 0); }
    if (isIndoor !== undefined) { updates.push('is_indoor = ?'); params.push(isIndoor ? 1 : 0); }
    if (description !== undefined) { updates.push('description = ?'); params.push(description); }
    if (isActive !== undefined) { updates.push('is_active = ?'); params.push(isActive ? 1 : 0); }

    if (updates.length > 0) {
      params.push(req.params.id);
      await query(`UPDATE courts SET ${updates.join(', ')} WHERE id = ?`, params);
    }
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/active', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { isActive } = req.body || {};
    await query('UPDATE courts SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, req.params.id]);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

export default router;
