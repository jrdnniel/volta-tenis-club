import express from 'express';
import crypto from 'crypto';
import { query, withTransaction } from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { mapPackage } from '../utils/mappers.js';
import { OFFICIAL_RATE_CARD_PACKAGES } from '../utils/defaultData.js';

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
    const id = p.id || crypto.randomUUID();
    await query(
      `INSERT INTO packages (id, category, category_name, package_type, allowed_court_types_json, badge, name, price, session_count, duration, court_note, court_policy, coach_policy, description, features_json, popular, bg_gradient, theme_color, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        p.category || 'basecamp',
        p.categoryName || '',
        p.packageType || p.category || 'basecamp',
        JSON.stringify(p.allowedCourtTypes || ['basecamp', 'out_basecamp']),
        p.badge || '',
        p.name || 'Paket Baru',
        Number(p.price) || 0,
        Number(p.sessionCount) || 1,
        p.duration || '',
        p.courtNote || '',
        p.courtPolicy || '',
        p.coachPolicy || '',
        p.description || '',
        JSON.stringify(p.features || []),
        p.popular ? 1 : 0,
        p.bgGradient || '',
        p.themeColor || '',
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

    mapField('category', p.category);
    mapField('category_name', p.categoryName);
    mapField('package_type', p.packageType);
    if (p.allowedCourtTypes !== undefined) mapField('allowed_court_types_json', JSON.stringify(p.allowedCourtTypes));
    mapField('badge', p.badge);
    mapField('name', p.name);
    if (p.price !== undefined) mapField('price', Number(p.price) || 0);
    if (p.sessionCount !== undefined) mapField('session_count', Number(p.sessionCount) || 1);
    mapField('duration', p.duration);
    mapField('court_note', p.courtNote);
    mapField('court_policy', p.courtPolicy);
    mapField('coach_policy', p.coachPolicy);
    mapField('description', p.description);
    if (p.features !== undefined) mapField('features_json', JSON.stringify(p.features));
    if (p.popular !== undefined) mapField('popular', p.popular ? 1 : 0);
    mapField('bg_gradient', p.bgGradient);
    mapField('theme_color', p.themeColor);
    if (p.isActive !== undefined) mapField('is_active', p.isActive ? 1 : 0);

    if (updates.length > 0) {
      params.push(req.params.id);
      await query(`UPDATE packages SET ${updates.join(', ')} WHERE id = ?`, params);
    }
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/active', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { isActive } = req.body || {};
    await query('UPDATE packages SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, req.params.id]);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    await query('DELETE FROM packages WHERE id = ?', [req.params.id]);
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
