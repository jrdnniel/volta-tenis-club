import express from 'express';
import crypto from 'crypto';
import { query, withTransaction } from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { restorePackageSession } from '../services/bookingDomain.js';

const router = express.Router();
const SESSION_CAPACITY = 13;
const SESSION_DURATION_MINUTES = 120;

const toMinutes = (time) => {
  const [hours, minutes] = String(time || '').split(':').map(Number);
  return hours * 60 + minutes;
};

const isValidDate = (date) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date))) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
};

const isValidTime = (time) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(time));

const mapSession = (row) => ({
  id: row.id,
  date: row.session_date,
  startTime: row.start_time,
  endTime: row.end_time,
  venueName: row.venue_name,
  coachId: row.coach_id,
  coachName: row.coach_name,
  capacity: Number(row.capacity),
  reservedCount: Number(row.reserved_count || 0),
  status: row.status,
  createdAt: row.created_at,
});

const getSessionsSql = (whereClause) => `
  SELECT s.*,
         COALESCE(reservations.reserved_count, 0) AS reserved_count
  FROM junior_group_sessions s
  LEFT JOIN (
    SELECT junior_group_session_id, COUNT(*) AS reserved_count
    FROM bookings
    WHERE status IN ('confirmed', 'completed') AND junior_group_session_id IS NOT NULL
    GROUP BY junior_group_session_id
  ) reservations ON reservations.junior_group_session_id = s.id
  ${whereClause}
  ORDER BY s.session_date ASC, s.start_time ASC
`;

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const canManage = req.user.role === 'admin' && req.query.all === 'true';
    const whereClause = canManage
      ? ''
      : `WHERE s.status = 'open'
         AND s.session_date >= DATE_FORMAT(CURDATE(), '%Y-%m-%d')`;
    const rows = await query(getSessionsSql(whereClause));
    res.json(rows.map(mapSession));
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { date, startTime, venueName, coachId } = req.body || {};
    const venue = String(venueName || '').trim();
    const coachUid = String(coachId || '').trim();
    if (!isValidDate(date) || !isValidTime(startTime) || !venue || venue.length > 255 || !coachUid) {
      return res.status(400).json({ error: 'Tanggal, jam mulai, tempat, dan coach wajib diisi dengan benar.' });
    }

    const startMinutes = toMinutes(startTime);
    const endMinutes = startMinutes + SESSION_DURATION_MINUTES;
    if (endMinutes > 24 * 60) {
      return res.status(400).json({ error: 'Sesi Junior Group berdurasi 2 jam dan tidak boleh melewati tengah malam.' });
    }
    const endTime = `${String(Math.floor(endMinutes / 60)).padStart(2, '0')}:${String(endMinutes % 60).padStart(2, '0')}`;
    const sessionStart = new Date(`${date}T${startTime}:00+07:00`);
    if (sessionStart <= new Date()) {
      return res.status(400).json({ error: 'Jadwal kelas harus dimulai pada waktu mendatang.' });
    }

    const id = crypto.randomUUID();
    await withTransaction(async (conn) => {
      const [coachRows] = await conn.execute(
        "SELECT uid, display_name FROM users WHERE uid = ? AND role = 'coach' AND is_active = 1 LIMIT 1 FOR UPDATE",
        [coachUid]
      );
      if (coachRows.length === 0) {
        const err = new Error('Coach tidak ditemukan atau tidak aktif.');
        err.status = 400;
        throw err;
      }

      const [bookingRows] = await conn.execute(
        "SELECT start_time, end_time FROM bookings WHERE coach_id = ? AND date = ? AND status = 'confirmed' FOR UPDATE",
        [coachUid, date]
      );
      const hasBookingConflict = bookingRows.some(
        (booking) => startTime < booking.end_time && booking.start_time < endTime
      );
      const [sessionRows] = await conn.execute(
        "SELECT start_time, end_time FROM junior_group_sessions WHERE coach_id = ? AND session_date = ? AND status = 'open' FOR UPDATE",
        [coachUid, date]
      );
      const hasClassConflict = sessionRows.some(
        (session) => startTime < session.end_time && session.start_time < endTime
      );
      if (hasBookingConflict || hasClassConflict) {
        const err = new Error('Coach sudah memiliki sesi yang bertabrakan pada tanggal dan jam tersebut.');
        err.status = 409;
        throw err;
      }

      await conn.execute(
        `INSERT INTO junior_group_sessions
          (id, session_date, start_time, end_time, venue_name, coach_id, coach_name, capacity, status, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)`,
        [
          id,
          date,
          startTime,
          endTime,
          venue,
          coachRows[0].uid,
          coachRows[0].display_name,
          SESSION_CAPACITY,
          req.user.uid,
        ]
      );
    });

    res.status(201).json({ id });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/close', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const cancelledCount = await withTransaction(async (conn) => {
      const [sessionRows] = await conn.execute(
        "SELECT * FROM junior_group_sessions WHERE id = ? AND status = 'open' LIMIT 1 FOR UPDATE",
        [req.params.id]
      );
      if (sessionRows.length === 0) {
        const err = new Error('Jadwal kelas tidak ditemukan atau sudah ditutup.');
        err.status = 404;
        throw err;
      }
      const session = sessionRows[0];

      await conn.execute("UPDATE junior_group_sessions SET status = 'closed' WHERE id = ?", [req.params.id]);

      const [affectedBookings] = await conn.execute(
        "SELECT * FROM bookings WHERE junior_group_session_id = ? AND status = 'confirmed' FOR UPDATE",
        [req.params.id]
      );

      for (const booking of affectedBookings) {
        await conn.execute(
          "UPDATE bookings SET status = 'cancelled', cancelled_by = ?, cancelled_at = NOW(), cancel_reason = ? WHERE id = ?",
          [req.user.uid, 'Kelas Junior Group ditutup oleh Admin', booking.id]
        );

        await restorePackageSession(conn, booking);

        if (booking.user_id) {
          await conn.execute(
            `INSERT INTO notifications (id, type, title, message, booking_id, target_role, user_id, is_read, metadata_json)
             VALUES (?, 'BOOKING_CANCELLED', ?, ?, ?, 'member', ?, 0, ?)`,
            [
              crypto.randomUUID(),
              'Kelas Junior Group Ditutup Admin',
              `Jadwal kelas Junior Group pada ${session.session_date} pukul ${session.start_time} di ${session.venue_name} telah ditutup oleh Admin. Kuota paket Anda telah dikembalikan.`,
              booking.id,
              booking.user_id,
              JSON.stringify({ link: '/dashboard/my-bookings' }),
            ]
          );
        }
      }

      return affectedBookings.length;
    });

    res.json({ success: true, cancelledBookings: cancelledCount });
  } catch (err) {
    next(err);
  }
});

export default router;
