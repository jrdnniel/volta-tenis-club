import express from 'express';
import crypto from 'crypto';
import { query, withTransaction } from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { mapPackage } from '../utils/mappers.js';
import { OFFICIAL_RATE_CARD_PACKAGES } from '../utils/defaultData.js';
import { clampText } from '../utils/validation.js';

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const activeOnly = req.query.activeOnly === 'true';
    const sql = activeOnly
      ? 'SELECT * FROM packages WHERE is_active = 1'
      : 'SELECT * FROM packages';
    const rows = await query(sql);
    res.json(rows.map(mapPackage));
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const p = req.body || {};
    const cleanName = clampText(p.name, 255);
    const price = Number(p.price ?? 0);
    const sessionCount = Number(p.sessionCount ?? 1);
    if (!cleanName) {
      return res.status(400).json({ error: 'Nama paket wajib diisi.' });
    }
    if (!Number.isFinite(price) || price < 0) {
      return res.status(400).json({ error: 'Harga paket tidak valid.' });
    }
    if (!Number.isFinite(sessionCount) || sessionCount <= 0 || sessionCount > 500) {
      return res.status(400).json({ error: 'Jumlah sesi paket harus lebih dari 0.' });
    }

    const id = crypto.randomUUID();
    await query(
      `INSERT INTO packages (id, category, category_name, package_type, allowed_court_types_json, badge, name, price, session_count, duration, court_note, court_policy, coach_policy, description, features_json, popular, bg_gradient, theme_color, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        clampText(p.category || 'basecamp', 100),
        clampText(p.categoryName || '', 150),
        clampText(p.packageType || p.category || 'basecamp', 100),
        JSON.stringify(Array.isArray(p.allowedCourtTypes) ? p.allowedCourtTypes : ['basecamp', 'out_basecamp']),
        clampText(p.badge || '', 100),
        cleanName,
        price,
        sessionCount,
        clampText(p.duration || '', 100),
        clampText(p.courtNote || '', 1000),
        clampText(p.courtPolicy || '', 1000),
        clampText(p.coachPolicy || '', 1000),
        clampText(p.description || '', 3000),
        JSON.stringify(Array.isArray(p.features) ? p.features : []),
        p.popular ? 1 : 0,
        clampText(p.bgGradient || '', 255),
        clampText(p.themeColor || '', 100),
        p.isActive === false ? 0 : 1,
      ]
    );
    res.status(201).json({ id });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const p = req.body || {};
    const updates = [];
    const params = [];

    const mapField = (col, val) => {
      if (val !== undefined) {
        updates.push(`${col} = ?`);
        params.push(val);
      }
    };

    if (p.price !== undefined) {
      const price = Number(p.price);
      if (!Number.isFinite(price) || price < 0) {
        return res.status(400).json({ error: 'Harga paket tidak valid.' });
      }
      mapField('price', price);
    }
    if (p.sessionCount !== undefined) {
      const sessionCount = Number(p.sessionCount);
      if (!Number.isFinite(sessionCount) || sessionCount <= 0 || sessionCount > 500) {
        return res.status(400).json({ error: 'Jumlah sesi paket harus lebih dari 0.' });
      }
      mapField('session_count', sessionCount);
    }
    if (p.name !== undefined) {
      const cleanName = clampText(p.name, 255);
      if (!cleanName) return res.status(400).json({ error: 'Nama paket tidak boleh kosong.' });
      mapField('name', cleanName);
    }

    mapField('category', p.category !== undefined ? clampText(p.category, 100) : undefined);
    mapField('category_name', p.categoryName !== undefined ? clampText(p.categoryName, 150) : undefined);
    mapField('package_type', p.packageType !== undefined ? clampText(p.packageType, 100) : undefined);
    if (p.allowedCourtTypes !== undefined) {
      mapField('allowed_court_types_json', JSON.stringify(Array.isArray(p.allowedCourtTypes) ? p.allowedCourtTypes : []));
    }
    mapField('badge', p.badge !== undefined ? clampText(p.badge, 100) : undefined);
    mapField('duration', p.duration !== undefined ? clampText(p.duration, 100) : undefined);
    mapField('court_note', p.courtNote !== undefined ? clampText(p.courtNote, 1000) : undefined);
    mapField('court_policy', p.courtPolicy !== undefined ? clampText(p.courtPolicy, 1000) : undefined);
    mapField('coach_policy', p.coachPolicy !== undefined ? clampText(p.coachPolicy, 1000) : undefined);
    mapField('description', p.description !== undefined ? clampText(p.description, 3000) : undefined);
    if (p.features !== undefined) {
      mapField('features_json', JSON.stringify(Array.isArray(p.features) ? p.features : []));
    }
    if (p.popular !== undefined) mapField('popular', p.popular ? 1 : 0);
    mapField('bg_gradient', p.bgGradient !== undefined ? clampText(p.bgGradient, 255) : undefined);
    mapField('theme_color', p.themeColor !== undefined ? clampText(p.themeColor, 100) : undefined);
    if (p.isActive !== undefined) mapField('is_active', p.isActive ? 1 : 0);

    if (updates.length > 0) {
      params.push(req.params.id);
      const result = await query(`UPDATE packages SET ${updates.join(', ')} WHERE id = ?`, params);
      if (result.affectedRows === 0) {
        return res.status(404).json({ error: 'Paket tidak ditemukan.' });
      }
    }
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/active', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { isActive } = req.body || {};
    const result = await query('UPDATE packages SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, req.params.id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Paket tidak ditemukan.' });
    }
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const result = await query('DELETE FROM packages WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Paket tidak ditemukan.' });
    }
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.post('/reset', requireAuth, requireRole('admin'), async (_req, res, next) => {
  try {
    await withTransaction(async (conn) => {
      await conn.execute('DELETE FROM packages');
      for (const p of OFFICIAL_RATE_CARD_PACKAGES) {
        await conn.execute(
          `INSERT INTO packages (id, category, category_name, package_type, allowed_court_types_json, badge, name, price, session_count, duration, court_note, court_policy, coach_policy, description, features_json, popular, bg_gradient, theme_color, is_active)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
          [
            p.id,
            p.category,
            p.categoryName || '',
            p.packageType || p.category,
            JSON.stringify(p.allowedCourtTypes || ['basecamp', 'out_basecamp']),
            p.badge || '',
            p.name,
            p.price,
            p.sessionCount,
            p.duration || '',
            p.courtNote || '',
            p.courtPolicy || '',
            p.coachPolicy || '',
            p.description || '',
            JSON.stringify(p.features || []),
            p.popular ? 1 : 0,
            p.bgGradient || '',
            p.themeColor || '',
          ]
        );
      }
    });
    const rows = await query('SELECT * FROM packages');
    res.json(rows.map(mapPackage));
  } catch (err) {
    next(err);
  }
});

export default router;
