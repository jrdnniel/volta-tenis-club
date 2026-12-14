import express from 'express';
import { query, withTransaction } from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { mapUser } from '../utils/mappers.js';
import { clampText, sanitizePhotoUrl } from '../utils/validation.js';
import { applyPaginationHeaders, parsePagination } from '../utils/pagination.js';

const router = express.Router();
const ROLES = ['admin', 'coach', 'member'];

/**
 * Daftar coach dilihat oleh semua user login. Data finansial dan alamat rumah tidak ikut dikirim.
 * Email dan telepon coach tetap ada karena dipakai UI untuk menghubungi coach.
 */
const mapCoachForViewer = (row, viewer) => {
  const user = mapUser(row);
  if (viewer.role === 'admin') return user;
  const { saldo: _saldo, address: _address, ...publicFields } = user;
  return publicFields;
};

/**
 * Pastikan perubahan role/status tidak menghilangkan admin aktif terakhir.
 * Dijalankan di dalam transaksi dengan mengunci baris admin.
 */
const assertAdminRemains = async (conn, targetUid, { nextRole, nextActive }) => {
  const [targetRows] = await conn.execute('SELECT uid, role, is_active FROM users WHERE uid = ? FOR UPDATE', [
    targetUid,
  ]);
  if (targetRows.length === 0) {
    const err = new Error('Pengguna tidak ditemukan.');
    err.status = 404;
    throw err;
  }
  const target = targetRows[0];
  const wasActiveAdmin = target.role === 'admin' && Boolean(target.is_active);
  const staysActiveAdmin =
    (nextRole ?? target.role) === 'admin' && (nextActive ?? Boolean(target.is_active));
  if (!wasActiveAdmin || staysActiveAdmin) return target;

  const [others] = await conn.execute(
    "SELECT uid FROM users WHERE role = 'admin' AND is_active = 1 AND uid <> ? FOR UPDATE",
    [targetUid]
  );
  if (others.length === 0) {
    const err = new Error('Tidak dapat menghapus atau menonaktifkan Admin aktif terakhir.');
    err.status = 409;
    throw err;
  }
  return target;
};

router.get('/coaches', requireAuth, async (req, res, next) => {
  try {
    const includeInactive = req.query.all === 'true' && req.user.role === 'admin';
    const sql = includeInactive
      ? "SELECT * FROM users WHERE role = 'coach' ORDER BY display_name ASC"
      : "SELECT * FROM users WHERE role = 'coach' AND is_active = 1 ORDER BY display_name ASC";
    const rows = await query(sql);
    res.json(rows.map((row) => mapCoachForViewer(row, req.user)));
  } catch (err) {
    next(err);
  }
});

router.get('/members', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const onlyActive = req.query.activeOnly === 'true';
    const whereClause = onlyActive
      ? "WHERE role = 'member' AND is_active = 1"
      : "WHERE role = 'member'";
    const paging = parsePagination(req.query);
    if (paging.enabled) {
      const [countRows, rows] = await Promise.all([
        query(`SELECT COUNT(*) AS total FROM users ${whereClause}`),
        query(`SELECT * FROM users ${whereClause} ORDER BY display_name ASC LIMIT ? OFFSET ?`, [
          paging.limit,
          paging.offset,
        ]),
      ]);
      applyPaginationHeaders(res, { ...paging, total: Number(countRows[0]?.total || 0) });
      return res.json(rows.map(mapUser));
    }
    const rows = await query(`SELECT * FROM users ${whereClause} ORDER BY display_name ASC`);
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

    if (role !== undefined && !ROLES.includes(role)) {
      return res.status(400).json({ error: 'Role tidak valid.' });
    }

    const updates = [];
    const params = [];

    if (displayName !== undefined) {
      const cleanName = clampText(displayName, 255);
      if (!cleanName) return res.status(400).json({ error: 'Nama tidak boleh kosong.' });
      updates.push('display_name = ?');
      params.push(cleanName);
    }
    if (phone !== undefined) { updates.push('phone = ?'); params.push(clampText(phone, 50)); }
    if (address !== undefined) { updates.push('address = ?'); params.push(clampText(address, 1000)); }
    if (photoURL !== undefined) {
      const safePhoto = sanitizePhotoUrl(photoURL);
      if (safePhoto === null) {
        return res.status(400).json({ error: 'Foto profil harus berupa foto yang diunggah ke server atau URL https.' });
      }
      updates.push('photo_url = ?');
      params.push(safePhoto);
    }
    if (specialty !== undefined) { updates.push('specialty = ?'); params.push(clampText(specialty, 255)); }
    if (bio !== undefined) { updates.push('bio = ?'); params.push(clampText(bio, 2000)); }
    if (experienceYears !== undefined) { updates.push('experience_years = ?'); params.push(clampText(experienceYears, 50)); }

    if (isAdmin) {
      if (hourlyRate !== undefined) {
        const rate = Number(hourlyRate);
        if (!Number.isFinite(rate) || rate < 0) {
          return res.status(400).json({ error: 'Tarif per jam tidak valid.' });
        }
        updates.push('hourly_rate = ?');
        params.push(rate);
      }
      if (isActive !== undefined) { updates.push('is_active = ?'); params.push(isActive ? 1 : 0); }
      if (role !== undefined) { updates.push('role = ?'); params.push(role); }
      if (membershipType !== undefined) {
        updates.push('membership_type = ?');
        params.push(clampText(membershipType, 50));
      }
    }

    if (updates.length > 0) {
      params.push(targetUid);
      await withTransaction(async (conn) => {
        if (isAdmin && (role !== undefined || isActive !== undefined)) {
          await assertAdminRemains(conn, targetUid, {
            nextRole: role,
            nextActive: isActive === undefined ? undefined : Boolean(isActive),
          });
        }
        await conn.execute(`UPDATE users SET ${updates.join(', ')} WHERE uid = ?`, params);
      });
    }

    const rows = await query('SELECT * FROM users WHERE uid = ? LIMIT 1', [targetUid]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
    }
    res.json(mapUser(rows[0]));
  } catch (err) {
    next(err);
  }
});

router.patch('/:uid/active', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const nextActive = Boolean((req.body || {}).isActive);
    await withTransaction(async (conn) => {
      await assertAdminRemains(conn, req.params.uid, { nextActive });
      await conn.execute('UPDATE users SET is_active = ? WHERE uid = ?', [nextActive ? 1 : 0, req.params.uid]);
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.patch('/:uid/role', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { role } = req.body || {};
    if (!ROLES.includes(role)) {
      return res.status(400).json({ error: 'Role tidak valid.' });
    }
    await withTransaction(async (conn) => {
      await assertAdminRemains(conn, req.params.uid, { nextRole: role });
      await conn.execute('UPDATE users SET role = ? WHERE uid = ?', [role, req.params.uid]);
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

export default router;
