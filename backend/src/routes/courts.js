import express from 'express';
import crypto from 'crypto';
import { query } from '../config/db.js';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';
import { clampText, isEnumValue } from '../utils/validation.js';
import { mapCourt, parseJsonSafe } from '../utils/mappers.js';
import { BASECAMP_SCHEDULE_CONFIG, BASECAMP_MAX_COACHES } from '../utils/defaultData.js';

const router = express.Router();

const DAY_NAMES_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const buildDefaultDaySchedules = (scheduleDescriptions = []) => {
  const result = {};
  for (let d = 0; d <= 6; d += 1) {
    const matching = (scheduleDescriptions || []).filter(
      (r) => Array.isArray(r?.days) && r.days.includes(d)
    );
    const slots = Array.from(
      new Set(matching.flatMap((r) => (Array.isArray(r.slots) ? r.slots : [])))
    ).sort();
    result[String(d)] = {
      day: d,
      dayName: DAY_NAMES_ID[d],
      isOpen: slots.length > 0,
      slots,
      coachIds: [],
    };
  }
  return result;
};

const normalizeBasecampConfig = (rawConfig) => {
  const merged = {};
  for (const locKey of ['kosek', 'karya', 'emerald']) {
    const base = BASECAMP_SCHEDULE_CONFIG[locKey];
    const incoming = rawConfig && typeof rawConfig === 'object' ? rawConfig[locKey] : null;
    if (!incoming || typeof incoming !== 'object') {
      merged[locKey] = {
        ...base,
        daySchedules: buildDefaultDaySchedules(base.scheduleDescriptions),
      };
      continue;
    }

    const scheduleDescriptions = Array.isArray(incoming.scheduleDescriptions)
      ? incoming.scheduleDescriptions.map((rule) => ({
          daysText: String(rule?.daysText || '').trim(),
          timeText: String(rule?.timeText || '').trim(),
          days: Array.isArray(rule?.days)
            ? rule.days.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
            : [],
          slots: Array.isArray(rule?.slots)
            ? Array.from(new Set(rule.slots.map((s) => String(s || '').trim()).filter((s) => /^\d{2}:00$/.test(s)))).sort()
            : [],
        }))
      : base.scheduleDescriptions;

    const fallbackDays = buildDefaultDaySchedules(scheduleDescriptions);
    const maxCoaches = BASECAMP_MAX_COACHES[locKey] || 2;
    const daySchedules = {};
    for (let d = 0; d <= 6; d += 1) {
      const key = String(d);
      const rawDay = incoming.daySchedules?.[key];
      if (rawDay && typeof rawDay === 'object') {
        const rawAssignments = Array.isArray(rawDay.coachAssignments) ? rawDay.coachAssignments : [];
        const seenCoach = new Set();
        const coachAssignments = [];
        for (const item of rawAssignments) {
          const cid = String(item?.coachId || '').trim();
          if (!cid || seenCoach.has(cid)) continue;
          if (coachAssignments.length >= maxCoaches) break;
          seenCoach.add(cid);
          const cSlots = Array.isArray(item?.slots)
            ? Array.from(new Set(item.slots.map((s) => String(s || '').trim()).filter((s) => /^\d{2}:00$/.test(s)))).sort()
            : [];
          coachAssignments.push({
            coachId: cid,
            coachName: String(item?.coachName || '').trim(),
            slots: cSlots,
          });
        }

        const assignmentSlots = coachAssignments.flatMap((a) => a.slots || []);
        const rawSlots = Array.isArray(rawDay.slots)
          ? rawDay.slots.map((s) => String(s || '').trim()).filter((s) => /^\d{2}:00$/.test(s))
          : [];
        const slots = Array.from(new Set([...rawSlots, ...assignmentSlots])).sort();
        const coachIds = coachAssignments.length > 0
          ? coachAssignments.map((a) => a.coachId)
          : Array.isArray(rawDay.coachIds)
            ? Array.from(new Set(rawDay.coachIds.map((c) => String(c || '').trim()).filter(Boolean))).slice(0, maxCoaches)
            : [];

        daySchedules[key] = {
          day: d,
          dayName: DAY_NAMES_ID[d],
          isOpen: Boolean(rawDay.isOpen) && slots.length > 0,
          slots,
          coachIds,
          coachAssignments,
        };
      } else {
        daySchedules[key] = { ...fallbackDays[key], coachAssignments: [] };
      }
    }

    merged[locKey] = {
      locationId: locKey,
      name: String(incoming.name || base.name).trim(),
      scheduleBadge: String(incoming.scheduleBadge || '').trim() || base.scheduleBadge,
      closedDaysText: String(incoming.closedDaysText ?? base.closedDaysText ?? '').trim(),
      scheduleDescriptions,
      daySchedules,
    };
  }
  return merged;
};

router.get('/basecamp-schedule', async (_req, res, next) => {
  try {
    const rows = await query(
      "SELECT config_json FROM club_settings WHERE setting_key = 'basecamp_schedule' LIMIT 1"
    );
    if (rows.length > 0) {
      const parsed = parseJsonSafe(rows[0].config_json, BASECAMP_SCHEDULE_CONFIG);
      return res.json({ config: normalizeBasecampConfig(parsed) });
    }
    res.json({ config: normalizeBasecampConfig(BASECAMP_SCHEDULE_CONFIG) });
  } catch (err) {
    next(err);
  }
});

router.put('/basecamp-schedule', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { config } = req.body || {};
    if (!config || typeof config !== 'object') {
      return res.status(400).json({ error: 'Konfigurasi jadwal wajib diisi.' });
    }
    const normalized = normalizeBasecampConfig(config);
    await query(
      `INSERT INTO club_settings (setting_key, config_json, updated_by)
       VALUES ('basecamp_schedule', ?, ?)
       ON DUPLICATE KEY UPDATE config_json = VALUES(config_json), updated_by = VALUES(updated_by)`,
      [JSON.stringify(normalized), req.user.uid]
    );
    res.json({ success: true, config: normalized });
  } catch (err) {
    next(err);
  }
});

const COURT_TYPES = ['basecamp', 'out_basecamp'];
const COURT_ENVIRONMENTS = ['outdoor', 'indoor'];

router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const includeInactive = req.query.all === 'true' && req.user?.role === 'admin';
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

    const cleanName = clampText(name, 255);
    if (!cleanName) return res.status(400).json({ error: 'Nama lapangan wajib diisi.' });
    if (!isEnumValue(type, COURT_TYPES)) {
      return res.status(400).json({ error: 'Tipe lapangan tidak valid.' });
    }
    if (!isEnumValue(environment, COURT_ENVIRONMENTS)) {
      return res.status(400).json({ error: 'Lingkungan lapangan harus outdoor atau indoor.' });
    }
    const numericPrice = Number(pricePerHour);
    const numericCap = Number(maxConcurrentSessions);
    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      return res.status(400).json({ error: 'Harga per jam tidak valid.' });
    }
    if (!Number.isInteger(numericCap) || numericCap < 1 || numericCap > 50) {
      return res.status(400).json({ error: 'Kapasitas sesi bersamaan harus antara 1 sampai 50.' });
    }

    const id = crypto.randomUUID();
    await query(
      `INSERT INTO courts (id, name, location_id, location_name, address, type, environment, surface, price_per_hour, is_indoor, is_active, max_concurrent_sessions, description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      [
        id,
        cleanName,
        clampText(locationId, 64),
        clampText(locationName, 255),
        clampText(address, 1000),
        type,
        environment,
        clampText(surface, 100),
        numericPrice,
        isIndoor ? 1 : 0,
        numericCap,
        clampText(description, 2000),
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
    if (name !== undefined) {
      const cleanName = clampText(name, 255);
      if (!cleanName) return res.status(400).json({ error: 'Nama lapangan tidak boleh kosong.' });
      updates.push('name = ?');
      params.push(cleanName);
    }
    if (surface !== undefined) { updates.push('surface = ?'); params.push(clampText(surface, 100)); }
    if (pricePerHour !== undefined) {
      const numericPrice = Number(pricePerHour);
      if (!Number.isFinite(numericPrice) || numericPrice < 0) {
        return res.status(400).json({ error: 'Harga per jam tidak valid.' });
      }
      updates.push('price_per_hour = ?');
      params.push(numericPrice);
    }
    if (isIndoor !== undefined) { updates.push('is_indoor = ?'); params.push(isIndoor ? 1 : 0); }
    if (description !== undefined) { updates.push('description = ?'); params.push(clampText(description, 2000)); }
    if (isActive !== undefined) { updates.push('is_active = ?'); params.push(isActive ? 1 : 0); }

    if (updates.length > 0) {
      params.push(req.params.id);
      const result = await query(`UPDATE courts SET ${updates.join(', ')} WHERE id = ?`, params);
      if (result.affectedRows === 0) {
        return res.status(404).json({ error: 'Lapangan tidak ditemukan.' });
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
    const result = await query('UPDATE courts SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, req.params.id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Lapangan tidak ditemukan.' });
    }
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

export default router;
