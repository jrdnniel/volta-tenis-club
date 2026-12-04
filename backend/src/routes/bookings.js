import express from 'express';
import crypto from 'crypto';
import { query, withTransaction } from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { mapBooking, parseJsonSafe, toMysqlDatetime } from '../utils/mappers.js';
import { BASECAMP_SCHEDULE_CONFIG, getBasecampScheduleForDate } from '../utils/defaultData.js';

const router = express.Router();

const isTimeOverlap = (start1, end1, start2, end2) => start1 < end2 && start2 < end1;

const toMinutes = (hhmm = '00:00') => {
  const [h, m] = String(hhmm).split(':').map((n) => parseInt(n, 10) || 0);
  return h * 60 + m;
};

const getMinutesGap = (start1, end1, start2, end2) => {
  if (isTimeOverlap(start1, end1, start2, end2)) return 0;
  const s1 = toMinutes(start1);
  const e1 = toMinutes(end1);
  const s2 = toMinutes(start2);
  const e2 = toMinutes(end2);
  if (e1 <= s2) return s2 - e1;
  if (e2 <= s1) return s1 - e2;
  return 0;
};

const BASECAMP_LOCATION_CAP = {
  kosek: 4,
  karya: 2,
  emerald: 2,
};

const resolveLocationId = ({ courtType, courtId, courtLocationId }) => {
  if (courtType === 'out_basecamp' || courtId === 'out_basecamp') return 'out_basecamp';
  if (courtLocationId) return courtLocationId;
  const cid = String(courtId || '').toLowerCase();
  if (cid.startsWith('kosek')) return 'kosek';
  if (cid.startsWith('karya')) return 'karya';
  if (cid.startsWith('emerald')) return 'emerald';
  return cid || 'basecamp';
};

const isJuniorGroupBooking = (b = {}) => {
  const haystack = `${b.packageId || b.package_id || ''} ${b.packageCategory || ''} ${b.packageName || b.package_name || ''}`.toLowerCase();
  return haystack.includes('junior');
};

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { date, status, coachId, userId, scope } = req.query;

    if (req.user.role === 'admin' || scope === 'all') {
      if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Akses ditolak.' });
      }
      const rows = await query('SELECT * FROM bookings ORDER BY date DESC, start_time DESC');
      return res.json(rows.map(mapBooking));
    }

    if (date) {
      const targetStatus = status || 'confirmed';
      const rows = await query(
        'SELECT * FROM bookings WHERE date = ? AND status = ? ORDER BY start_time ASC',
        [date, targetStatus]
      );
      return res.json(rows.map(mapBooking));
    }

    if (coachId) {
      if (req.user.role !== 'coach' && req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Akses ditolak.' });
      }
      const rows = await query(
        'SELECT * FROM bookings WHERE coach_id = ? OR LOWER(TRIM(coach_name)) = LOWER(TRIM(?)) ORDER BY date DESC, start_time DESC',
        [coachId, req.user.display_name || '']
      );
      return res.json(rows.map(mapBooking));
    }

    const targetUid = userId || req.user.uid;
    const rows = await query(
      'SELECT * FROM bookings WHERE user_id = ? ORDER BY date DESC, start_time DESC',
      [targetUid]
    );
    res.json(rows.map(mapBooking));
  } catch (err) {
    next(err);
  }
});

router.get('/my', requireAuth, async (req, res, next) => {
  try {
    const rows = await query(
      'SELECT * FROM bookings WHERE user_id = ? OR (LOWER(TRIM(user_email)) = LOWER(TRIM(?)) AND ? != "") ORDER BY date DESC, start_time DESC',
      [req.user.uid, req.user.email || '', req.user.email || '']
    );
    res.json(rows.map(mapBooking));
  } catch (err) {
    next(err);
  }
});

router.get('/coach', requireAuth, requireRole('coach', 'admin'), async (req, res, next) => {
  try {
    const coachId = req.query.coachId || req.user.uid;
    const rows = await query(
      'SELECT * FROM bookings WHERE coach_id = ? OR (LOWER(TRIM(coach_name)) = LOWER(TRIM(?)) AND ? != "") ORDER BY date DESC, start_time DESC',
      [coachId, req.user.display_name || '', req.user.display_name || '']
    );
    res.json(rows.map(mapBooking));
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const b = req.body || {};
    const {
      coachId,
      coachName,
      date,
      startTime,
      endTime,
      courtType = 'basecamp',
      courtId,
      courtName,
      packageDocId,
    } = b;

    if (!date || !startTime || !endTime) {
      return res.status(400).json({ error: 'Tanggal dan jam latihan wajib diisi.' });
    }

    // Validasi aturan H-5 Jam untuk member/non-admin
    if (req.user.role !== 'admin') {
      const sessionStart = new Date(`${date}T${startTime}:00`);
      if (!Number.isNaN(sessionStart.getTime())) {
        const diffHours = (sessionStart.getTime() - Date.now()) / (3600 * 1000);
        if (diffHours < 5) {
          return res.status(400).json({
            error: 'Pemesanan jadwal latihan minimal dilakukan H-5 jam sebelum sesi dimulai.',
          });
        }
      }
    }

    const reqCourtType = courtType || (courtId === 'out_basecamp' ? 'out_basecamp' : 'basecamp');
    const reqLocationId = resolveLocationId({
      courtType: reqCourtType,
      courtId,
      courtLocationId: b.courtLocationId,
    });
    const isJuniorReq = isJuniorGroupBooking(b);

    const bookingId = await withTransaction(async (conn) => {
      // 0. Validasi Jadwal Resmi Admin Volta untuk Lapangan Basecamp
      if (reqCourtType === 'basecamp' && courtId) {
        const [settingRows] = await conn.execute(
          "SELECT config_json FROM club_settings WHERE setting_key = 'basecamp_schedule' LIMIT 1"
        );
        const scheduleConfig = settingRows.length > 0
          ? parseJsonSafe(settingRows[0].config_json, BASECAMP_SCHEDULE_CONFIG)
          : BASECAMP_SCHEDULE_CONFIG;

        const scheduleCheck = getBasecampScheduleForDate(courtId, date, scheduleConfig);
        if (!scheduleCheck.isOpen) {
          const err = new Error(
            scheduleCheck.closedReason ||
            `Lapangan "${courtName}" tidak beroperasi pada hari tersebut sesuai jadwal resmi admin Volta.`
          );
          err.status = 400;
          throw err;
        }
        if (!scheduleCheck.slots.includes(startTime)) {
          const err = new Error(
            `Jam ${startTime} di luar jadwal operasional resmi Admin Volta untuk lapangan "${courtName || scheduleCheck.locName}". Silakan pilih jam latihan yang disediakan admin.`
          );
          err.status = 400;
          throw err;
        }
      }

      // 1. Cek Ketersediaan Pelatih, Bentrok Jam, & Jeda Perjalanan 1 Jam Out Basecamp
      if (coachId && coachId !== 'auto_by_admin') {
        const [schedRows] = await conn.execute(
          'SELECT * FROM coach_schedules WHERE coach_id = ?',
          [coachId]
        );
        if (schedRows.length > 0) {
          const reqDay = new Date(`${date}T12:00:00`).getDay();
          const hasMatchingSlot = schedRows.some(
            (s) => Number(s.day_of_week) === reqDay && Boolean(s.is_available) && s.start_time <= startTime && s.end_time >= endTime
          );
          if (!hasMatchingSlot) {
            const err = new Error(
              `Pelatih ${coachName || ''} sedang tidak tersedia pada hari/jam ${startTime} - ${endTime} sesuai jadwal ketersediaannya.`
            );
            err.status = 400;
            throw err;
          }
        }

        const [coachRows] = await conn.execute(
          "SELECT * FROM bookings WHERE coach_id = ? AND date = ? AND status = 'confirmed' FOR UPDATE",
          [coachId, date]
        );

        const coachConflict = coachRows.find((row) => {
          if (!isTimeOverlap(startTime, endTime, row.start_time, row.end_time)) return false;
          // Peserta Junior Class Group di tanggal/jam/lapangan yang sama bergabung dalam 1 sesi kelas
          if (isJuniorReq && isJuniorGroupBooking(row) && row.start_time === startTime) return false;
          return true;
        });
        if (coachConflict) {
          const err = new Error(
            `Pelatih ${coachName || ''} sudah memiliki sesi latihan pada jam ${startTime} - ${endTime}. Silakan pilih jam lain.`
          );
          err.status = 409;
          throw err;
        }

        const travelConflict = coachRows.find((row) => {
          if (isJuniorReq && isJuniorGroupBooking(row) && row.start_time === startTime) return false;

          const bCourtType = row.court_type || (row.court_id === 'out_basecamp' ? 'out_basecamp' : 'basecamp');
          const bLocationId = resolveLocationId({
            courtType: bCourtType,
            courtId: row.court_id,
            courtLocationId: row.court_location_id,
          });
          const gap = getMinutesGap(startTime, endTime, row.start_time, row.end_time);

          const isSameOutVenue =
            reqCourtType === 'out_basecamp' &&
            bCourtType === 'out_basecamp' &&
            (row.court_name || '').trim().toLowerCase() === (courtName || '').trim().toLowerCase();

          // Out Basecamp atau perpindahan lokasi basecamp wajib memiliki jeda perjalanan minimal 60 menit (1 jam)
          if (reqCourtType === 'out_basecamp' || bCourtType === 'out_basecamp') {
            if (!isSameOutVenue && gap < 60) return true;
            return false;
          }
          if (bLocationId !== reqLocationId && gap < 60) {
            return true;
          }
          // Jika sesi bersebelahan di basecamp berbeda lapangan
          if (gap === 0 && row.court_id && courtId && row.court_id !== courtId) {
            return true;
          }
          return false;
        });

        if (travelConflict) {
          const isOutInvolved =
            reqCourtType === 'out_basecamp' ||
            (travelConflict.court_type || '') === 'out_basecamp' ||
            travelConflict.court_id === 'out_basecamp';
          const err = new Error(
            isOutInvolved
              ? `Pelatih ${coachName || ''} membutuhkan jeda perjalanan minimal 1 jam sebelum/sesudah sesi Out Basecamp (${travelConflict.court_name || 'Lokasi Member'} pukul ${travelConflict.start_time} - ${travelConflict.end_time}).`
              : `Pelatih ${coachName || ''} memiliki sesi di "${travelConflict.court_name || 'lapangan/lokasi lain'}" pada jam ${travelConflict.start_time} - ${travelConflict.end_time}. Diperlukan jeda/kesesuaian lokasi.`
          );
          err.status = 409;
          throw err;
        }
      }

      // 2. Cek kapasitas Junior Class (max 13 peserta) dan kapasitas lapangan & lokasi Basecamp (Kosek 4, Karya 2, Emerald 2)
      if (isJuniorReq) {
        const [juniorRows] = await conn.execute(
          `SELECT id FROM bookings
           WHERE date = ? AND status = 'confirmed' AND start_time = ?
             AND (LOWER(COALESCE(package_id, '')) LIKE '%junior%' OR LOWER(COALESCE(package_name, '')) LIKE '%junior%')
           FOR UPDATE`,
          [date, startTime]
        );
        if (juniorRows.length >= 13) {
          const err = new Error(
            `Kuota Junior Class Group pada ${date} pukul ${startTime} sudah penuh (maksimal 13 peserta).`
          );
          err.status = 409;
          throw err;
        }
      }

      if (reqCourtType === 'basecamp' && courtId) {
        const [courtRows] = await conn.execute(
          "SELECT * FROM bookings WHERE court_id = ? AND date = ? AND status = 'confirmed' FOR UPDATE",
          [courtId, date]
        );
        const overlappingCourt = courtRows.filter(
          (row) => isTimeOverlap(startTime, endTime, row.start_time, row.end_time) && !(isJuniorReq && isJuniorGroupBooking(row))
        );
        if (overlappingCourt.length >= 2) {
          const err = new Error(
            `Lapangan "${courtName}" sudah mencapai kapasitas maksimal (2 sesi latihan bersamaan) pada jam ${startTime} - ${endTime}. Silakan pilih lapangan lain atau jam lain.`
          );
          err.status = 409;
          throw err;
        }

        const locCap = BASECAMP_LOCATION_CAP[reqLocationId];
        if (locCap) {
          const [locRows] = await conn.execute(
            "SELECT * FROM bookings WHERE date = ? AND status = 'confirmed' AND court_type = 'basecamp' FOR UPDATE",
            [date]
          );
          const sameLocOverlaps = locRows.filter((row) => {
            const rLoc = resolveLocationId({
              courtType: row.court_type,
              courtId: row.court_id,
              courtLocationId: row.court_location_id,
            });
            return rLoc === reqLocationId && isTimeOverlap(startTime, endTime, row.start_time, row.end_time);
          });
          // Hitung grup junior yang sama sebagai 1 slot sesi
          const juniorGroupSlots = new Set();
          let effectiveCount = 0;
          for (const row of sameLocOverlaps) {
            if (isJuniorGroupBooking(row)) {
              const key = `jr_${row.start_time}`;
              if (!juniorGroupSlots.has(key)) {
                juniorGroupSlots.add(key);
                effectiveCount += 1;
              }
            } else {
              effectiveCount += 1;
            }
          }
          const alreadyHasSameJuniorGroup = isJuniorReq && juniorGroupSlots.has(`jr_${startTime}`);
          if (!alreadyHasSameJuniorGroup && effectiveCount >= locCap) {
            const err = new Error(
              `Kapasitas sesi di lokasi Basecamp tersebut sudah penuh (maksimal ${locCap} sesi/coach bersamaan) pada jam ${startTime} - ${endTime}.`
            );
            err.status = 409;
            throw err;
          }
        }
      }

      // 3. Jika booking menggunakan paket aktif, kurangi kuota secara atomik di dalam transaksi yang sama
      if (packageDocId && b.deductPackageSession !== false) {
        const [pkgRows] = await conn.execute(
          'SELECT * FROM member_packages WHERE id = ? FOR UPDATE',
          [packageDocId]
        );
        if (pkgRows.length > 0) {
          const pkg = pkgRows[0];
          const currentRem = Number(pkg.remaining_sessions ?? pkg.session_count ?? 1);
          if (currentRem <= 0 || pkg.status !== 'active') {
            const err = new Error('Kuota sesi pada paket ini sudah habis atau belum aktif.');
            err.status = 400;
            throw err;
          }
          const newRem = Math.max(0, Math.round((currentRem - 1) * 10) / 10);
          await conn.execute(
            'UPDATE member_packages SET remaining_sessions = ?, used_sessions = used_sessions + 1, status = ? WHERE id = ?',
            [newRem, newRem <= 0 ? 'completed' : 'active', packageDocId]
          );
        }
      }

      const id = crypto.randomUUID();
      const userId = req.user.role === 'admin' && b.userId ? b.userId : req.user.uid;

      await conn.execute(
        `INSERT INTO bookings (
          id, user_id, user_name, user_email, user_phone,
          package_doc_id, package_id, package_name,
          coach_id, coach_name, coach_email, coach_phone, coach_photo, coach_specialty,
          date, start_time, end_time, notes, training_level,
          court_type, court_id, court_location_id, court_name, court_location, court_address,
          environment, is_indoor, rain_policy, session_deduction, out_basecamp_description,
          court_status, status, payment_status, payment_method, payment_bank, paid_amount, paid_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1.0, ?, 'assigned', 'confirmed', ?, ?, ?, ?, ?)`,
        [
          id,
          userId,
          b.userName || req.user.display_name || '',
          b.userEmail || req.user.email || '',
          b.userPhone || req.user.phone || '',
          packageDocId || null,
          b.packageId || null,
          b.packageName || '',
          coachId || 'auto_by_admin',
          coachName || '',
          b.coachEmail || '',
          b.coachPhone || '',
          b.coachPhoto || null,
          b.coachSpecialty || '',
          date,
          startTime,
          endTime,
          b.notes || '',
          b.trainingLevel || '',
          reqCourtType,
          courtId || '',
          reqLocationId,
          courtName || '',
          b.courtLocation || '',
          b.courtAddress || '',
          b.environment || 'outdoor',
          b.isIndoor ? 1 : 0,
          b.rainPolicy || '',
          b.outBasecampDescription || '',
          b.paymentStatus || 'paid',
          b.paymentMethod || 'va_bank',
          b.paymentBank || 'BCA',
          Number(b.paidAmount) || 0,
          toMysqlDatetime(b.paidAt) || new Date(),
        ]
      );

      // Notifikasi ke Admin & Pelatih ketika booking terkonfirmasi
      if (coachId && coachId !== 'auto_by_admin') {
        await conn.execute(
          `INSERT INTO notifications (id, type, title, message, booking_id, coach_id, coach_name, target_role, user_id, is_read, metadata_json)
           VALUES (?, 'NEW_BOOKING_COACH', ?, ?, ?, ?, ?, 'coach', ?, 0, ?)`,
          [
            crypto.randomUUID(),
            'Jadwal Melatih Baru',
            `${b.userName || req.user.display_name || 'Member'} menjadwalkan sesi pada ${date} (${startTime} - ${endTime}) di ${courtName || 'Lapangan Volta'}.`,
            id,
            coachId,
            coachName || '',
            coachId,
            JSON.stringify({ link: '/dashboard/coach-sessions' }),
          ]
        );
      }

      return id;
    });

    res.status(201).json({ id: bookingId });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/assign-court', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { courtId, courtName, date, startTime, endTime } = req.body || {};
    await withTransaction(async (conn) => {
      const [courtRows] = await conn.execute(
        "SELECT * FROM bookings WHERE court_id = ? AND date = ? AND status = 'confirmed' AND id != ? FOR UPDATE",
        [courtId, date, req.params.id]
      );
      const overlapping = courtRows.filter((row) =>
        isTimeOverlap(startTime, endTime, row.start_time, row.end_time)
      );
      if (overlapping.length >= 2) {
        const err = new Error(
          `Lapangan "${courtName}" sudah mencapai batas maksimal 2 sesi latihan pada jam ${startTime} - ${endTime}. Silakan pilih lapangan lain.`
        );
        err.status = 409;
        throw err;
      }

      await conn.execute(
        "UPDATE bookings SET court_id = ?, court_name = ?, court_status = 'assigned', assigned_by = ?, assigned_at = NOW() WHERE id = ?",
        [courtId, courtName, req.user.uid, req.params.id]
      );
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/assign-coach', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { coachId, coachName, coachEmail = '', coachPhone = '' } = req.body || {};

    await withTransaction(async (conn) => {
      const [rows] = await conn.execute('SELECT * FROM bookings WHERE id = ? FOR UPDATE', [req.params.id]);
      if (rows.length === 0) {
        const err = new Error('Booking tidak ditemukan.');
        err.status = 404;
        throw err;
      }
      const targetBooking = rows[0];

      if (coachId && coachId !== 'auto_by_admin') {
        const [coachRows] = await conn.execute(
          "SELECT * FROM bookings WHERE coach_id = ? AND date = ? AND status = 'confirmed' AND id != ? FOR UPDATE",
          [coachId, targetBooking.date, req.params.id]
        );
        const tCourtType = targetBooking.court_type || (targetBooking.court_id === 'out_basecamp' ? 'out_basecamp' : 'basecamp');
        const tLocId = resolveLocationId({
          courtType: tCourtType,
          courtId: targetBooking.court_id,
          courtLocationId: targetBooking.court_location_id,
        });

        const conflict = coachRows.find((row) => {
          const gap = getMinutesGap(targetBooking.start_time, targetBooking.end_time, row.start_time, row.end_time);
          if (gap === 0) return true;
          const bCourtType = row.court_type || (row.court_id === 'out_basecamp' ? 'out_basecamp' : 'basecamp');
          const bLocId = resolveLocationId({
            courtType: bCourtType,
            courtId: row.court_id,
            courtLocationId: row.court_location_id,
          });
          if ((tCourtType === 'out_basecamp' || bCourtType === 'out_basecamp' || bLocId !== tLocId) && gap < 60) {
            return true;
          }
          return false;
        });

        if (conflict) {
          const err = new Error(
            `Pelatih ${coachName || ''} tidak dapat ditugaskan karena memiliki jadwal pada jam ${conflict.start_time} - ${conflict.end_time} (termasuk aturan jeda perjalanan 1 jam Out Basecamp/antar lokasi).`
          );
          err.status = 409;
          throw err;
        }
      }

      await conn.execute(
        `UPDATE bookings
         SET coach_id = ?, coach_name = ?, coach_email = ?, coach_phone = ?, assigned_coach_by_admin = ?, assigned_coach_at = NOW()
         WHERE id = ?`,
        [coachId, coachName, coachEmail, coachPhone, req.user.uid, req.params.id]
      );

      if (coachId && coachId !== 'auto_by_admin') {
        await conn.execute(
          `INSERT INTO notifications (id, type, title, message, booking_id, coach_id, coach_name, target_role, user_id, is_read, metadata_json)
           VALUES (?, 'COACH_ASSIGNED', ?, ?, ?, ?, ?, 'coach', ?, 0, ?)`,
          [
            crypto.randomUUID(),
            'Penugasan Sesi Latihan Baru',
            `Admin menugaskan Anda untuk melatih ${targetBooking.user_name || 'Member'} pada ${targetBooking.date} pukul ${targetBooking.start_time} - ${targetBooking.end_time}.`,
            req.params.id,
            coachId,
            coachName || '',
            coachId,
            JSON.stringify({ link: '/dashboard/coach-sessions' }),
          ]
        );
      }
    });

    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/cancel', requireAuth, async (req, res, next) => {
  try {
    const { reason = '' } = req.body || {};
    await withTransaction(async (conn) => {
      const [rows] = await conn.execute('SELECT * FROM bookings WHERE id = ? FOR UPDATE', [req.params.id]);
      if (rows.length === 0) {
        const err = new Error('Booking tidak ditemukan.');
        err.status = 404;
        throw err;
      }
      const booking = rows[0];
      if (req.user.role !== 'admin' && booking.user_id !== req.user.uid) {
        const err = new Error('Anda tidak memiliki izin membatalkan booking ini.');
        err.status = 403;
        throw err;
      }
      if (booking.status === 'cancelled') return;

      // Aturan Pembatalan Mandiri H-24 Jam sebelum sesi dimulai
      if (req.user.role !== 'admin') {
        const sessionStart = new Date(`${booking.date}T${booking.start_time}:00`);
        if (!Number.isNaN(sessionStart.getTime())) {
          const diffHours = (sessionStart.getTime() - Date.now()) / (3600 * 1000);
          if (diffHours < 24) {
            const err = new Error(
              'Pembatalan mandiri hanya dapat dilakukan maksimal H-24 jam sebelum jadwal dimulai. Hubungi Admin jika mendadak berhalangan.'
            );
            err.status = 400;
            throw err;
          }
        }
      }

      await conn.execute(
        "UPDATE bookings SET status = 'cancelled', cancelled_by = ?, cancelled_at = NOW(), cancel_reason = ? WHERE id = ?",
        [req.user.uid, reason || 'Dibatalkan', req.params.id]
      );

      // Kembalikan kuota sesi jika booking terkait dengan paket aktif
      if (booking.package_doc_id && booking.status === 'confirmed') {
        const [pkgRows] = await conn.execute(
          'SELECT * FROM member_packages WHERE id = ? FOR UPDATE',
          [booking.package_doc_id]
        );
        if (pkgRows.length > 0) {
          const pkg = pkgRows[0];
          const deduction = Number(booking.session_deduction || 1);
          const restored = Math.min(
            Number(pkg.session_count || 1),
            Math.round((Number(pkg.remaining_sessions || 0) + deduction) * 10) / 10
          );
          const nextUsed = Math.max(0, Math.round((Number(pkg.used_sessions || 0) - deduction) * 10) / 10);
          await conn.execute(
            "UPDATE member_packages SET remaining_sessions = ?, used_sessions = ?, status = 'active' WHERE id = ?",
            [restored, nextUsed, booking.package_doc_id]
          );
        }
      }

      if (booking.coach_id && booking.coach_id !== 'auto_by_admin') {
        await conn.execute(
          `INSERT INTO notifications (id, type, title, message, booking_id, coach_id, coach_name, target_role, user_id, is_read, metadata_json)
           VALUES (?, 'BOOKING_CANCELLED', ?, ?, ?, ?, ?, 'coach', ?, 0, ?)`,
          [
            crypto.randomUUID(),
            'Sesi Latihan Dibatalkan',
            `Sesi bersama ${booking.user_name || 'Member'} pada ${booking.date} pukul ${booking.start_time} telah dibatalkan. Slot jadwal Anda kini kosong kembali.`,
            booking.id,
            booking.coach_id,
            booking.coach_name || '',
            booking.coach_id,
            JSON.stringify({ link: '/dashboard/coach-sessions' }),
          ]
        );
      }
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/member-confirm', requireAuth, async (req, res, next) => {
  try {
    await withTransaction(async (conn) => {
      const [rows] = await conn.execute('SELECT * FROM bookings WHERE id = ? FOR UPDATE', [req.params.id]);
      if (rows.length === 0) {
        const err = new Error('Booking tidak ditemukan.');
        err.status = 404;
        throw err;
      }
      const booking = rows[0];
      if (req.user.role !== 'admin' && booking.user_id !== req.user.uid) {
        const err = new Error('Akses ditolak.');
        err.status = 403;
        throw err;
      }
      if (booking.status === 'cancelled') {
        const err = new Error('Sesi yang sudah dibatalkan tidak dapat dikonfirmasi.');
        err.status = 400;
        throw err;
      }

      await conn.execute(
        'UPDATE bookings SET member_confirmed_at = COALESCE(member_confirmed_at, NOW()) WHERE id = ?',
        [req.params.id]
      );

      await conn.execute(
        `INSERT INTO notifications (id, type, title, message, booking_id, target_role, is_read, metadata_json)
         VALUES (?, 'MEMBER_SESSION_CONFIRMED', ?, ?, ?, 'admin', 0, ?)`,
        [
          crypto.randomUUID(),
          'Member Konfirmasi Sesi Berakhir',
          `${booking.user_name || req.user.display_name || 'Member'} mengonfirmasi selesainya sesi latihan pada ${booking.date} (${booking.start_time} - ${booking.end_time}).`,
          booking.id,
          JSON.stringify({ link: '/dashboard/all-bookings' }),
        ]
      );
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

const RAIN_CONDITIONS = {
  full: { deduction: 1.0, label: 'Latihan > 30 - 60 Menit / Selesai Penuh (Paket Terpakai)' },
  half_rain: { deduction: 0.0, label: 'Hujan 15 - 30 Menit (Bayar 1/2 Harga via Admin)' },
  free_rain: { deduction: 0.0, label: 'Hujan < 15 Menit (Free Reschedule)' },
};

router.post('/:id/report-completed', requireAuth, requireRole('coach', 'admin'), async (req, res, next) => {
  try {
    const { coachNotes = '', coachName, bookingData = {}, rainCondition = 'full' } = req.body || {};
    const cond = RAIN_CONDITIONS[rainCondition] || RAIN_CONDITIONS.full;
    const chosenKey = RAIN_CONDITIONS[rainCondition] ? rainCondition : 'full';

    await withTransaction(async (conn) => {
      const [rows] = await conn.execute('SELECT * FROM bookings WHERE id = ? FOR UPDATE', [req.params.id]);
      if (rows.length === 0) {
        const err = new Error('Booking tidak ditemukan.');
        err.status = 404;
        throw err;
      }
      const booking = rows[0];

      await conn.execute(
        `UPDATE bookings
         SET status = 'completed_by_coach', completed_at = NOW(), completed_by_coach = ?, coach_notes = ?, rain_condition = ?, session_deduction = ?, coach_ready = 1
         WHERE id = ?`,
        [req.user.uid, coachNotes || '', chosenKey, cond.deduction, req.params.id]
      );

      const notifId = crypto.randomUUID();
      const cName = coachName || req.user.display_name || booking.coach_name || 'Pelatih';
      const bDate = bookingData.date || booking.date || 'Hari ini';
      const bStart = bookingData.startTime || booking.start_time || '';
      const bEnd = bookingData.endTime || booking.end_time || '';
      const bMember = bookingData.userName || booking.user_name || 'Member';
      const metadata = {
        date: bDate,
        startTime: bStart,
        endTime: bEnd,
        userName: bMember,
        courtName: bookingData.courtName || booking.court_name || 'Lapangan Volta',
        rainCondition: chosenKey,
        sessionDeduction: cond.deduction,
        link: '/dashboard/all-bookings',
      };

      const adminReportMsg =
        chosenKey === 'half_rain'
          ? `Coach ${cName} melaporkan hujan 15–30 menit pada sesi ${bMember} (${bDate} ${bStart}-${bEnd}). Member menyelesaikan pembayaran 1/2 harga paket per hari secara manual melalui Admin sebelum Admin memverifikasi agar kuota sesi tetap utuh.`
          : chosenKey === 'free_rain'
            ? `Coach ${cName} melaporkan hujan < 15 menit pada sesi ${bMember} (${bDate} ${bStart}-${bEnd}). Mohon verifikasi Admin untuk mengembalikan kuota sesi (Free Reschedule).`
            : `Coach ${cName} melaporkan sesi ${bMember} (${bDate} ${bStart}-${bEnd}) selesai / > 30–60 menit (paket hari ini terpakai penuh). Mohon verifikasi akhir Admin.`;

      await conn.execute(
        `INSERT INTO notifications (id, type, title, message, booking_id, coach_id, coach_name, target_role, is_read, metadata_json)
         VALUES (?, 'COACH_SESSION_COMPLETED', ?, ?, ?, ?, ?, 'admin', 0, ?)`,
        [
          notifId,
          'Pelatih Melaporkan Kondisi Sesi Latihan',
          adminReportMsg,
          req.params.id,
          req.user.uid,
          cName,
          JSON.stringify(metadata),
        ]
      );

      if (booking.user_id) {
        const memberReportMsg =
          chosenKey === 'half_rain'
            ? `Coach ${cName} melaporkan sesi Anda (${bDate} ${bStart}-${bEnd}) terkendala hujan di menit 15–30. Silakan selesaikan pembayaran 1/2 harga paket per hari melalui Admin agar kuota sesi paket Anda tetap utuh setelah diverifikasi.`
            : chosenKey === 'free_rain'
              ? `Coach ${cName} melaporkan sesi Anda (${bDate} ${bStart}-${bEnd}) hujan < 15 menit (Free Reschedule). Setelah diverifikasi Admin, kuota sesi otomatis dikembalikan agar Anda dapat menjadwalkan ulang.`
              : `Coach ${cName} telah melaporkan sesi latihan Anda (${bDate} ${bStart}-${bEnd}) sebagai "${cond.label}".`;

        await conn.execute(
          `INSERT INTO notifications (id, type, title, message, booking_id, coach_id, coach_name, target_role, user_id, is_read, metadata_json)
           VALUES (?, 'SESSION_REPORTED_BY_COACH', ?, ?, ?, ?, ?, 'member', ?, 0, ?)`,
          [
            crypto.randomUUID(),
            'Laporan Sesi Pelatih Diterima',
            memberReportMsg,
            req.params.id,
            req.user.uid,
            cName,
            booking.user_id,
            JSON.stringify({ link: '/dashboard/my-bookings' }),
          ]
        );
      }
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/confirm-completed', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { rainCondition, adminNotes = '' } = req.body || {};

    const verifyResult = await withTransaction(async (conn) => {
      const [rows] = await conn.execute('SELECT * FROM bookings WHERE id = ? FOR UPDATE', [req.params.id]);
      if (rows.length === 0) {
        const err = new Error('Booking tidak ditemukan.');
        err.status = 404;
        throw err;
      }
      const booking = rows[0];
      if (booking.status === 'completed') {
        const err = new Error('Sesi ini sudah diverifikasi selesai sebelumnya.');
        err.status = 400;
        throw err;
      }

      const finalKey = RAIN_CONDITIONS[rainCondition]
        ? rainCondition
        : RAIN_CONDITIONS[booking.rain_condition]
          ? booking.rain_condition
          : 'full';
      const cond = RAIN_CONDITIONS[finalKey];

      let quotaRestored = 0;
      let halfSessionAmount = 0;
      let nextRemaining = null;
      let pkgName = booking.package_name || 'Paket Latihan';
      let totalSessions = 1;

      if (booking.package_doc_id) {
        const [pkgRows] = await conn.execute(
          'SELECT * FROM member_packages WHERE id = ? FOR UPDATE',
          [booking.package_doc_id]
        );
        if (pkgRows.length > 0) {
          const pkg = pkgRows[0];
          pkgName = pkg.package_name || pkgName;
          totalSessions = Number(pkg.session_count || 1);
          const currentRem = Number(pkg.remaining_sessions ?? 0);
          const currentUsed = Number(pkg.used_sessions ?? 0);
          const perSessionPrice = Math.round(
            Number(pkg.package_price || booking.paid_amount || 0) / Math.max(1, totalSessions)
          );

          if (finalKey === 'free_rain' || finalKey === 'half_rain') {
            // Hujan < 15 menit (Free Reschedule) -> sistem otomatis mengembalikan 1 kuota sesi yang dipakai hari itu.
            // Hujan 15-30 menit -> member bayar 1/2 harga paket per hari via Admin lalu Admin verifikasi agar kuota 1 sesi kembali utuh.
            quotaRestored = 1.0;
            if (finalKey === 'half_rain' && perSessionPrice > 0) {
              halfSessionAmount = Math.round(perSessionPrice * 0.5);
            }
            const newRem = Math.min(totalSessions, Math.round((currentRem + 1.0) * 10) / 10);
            const newUsed = Math.max(0, Math.round((currentUsed - 1.0) * 10) / 10);
            nextRemaining = newRem;
            await conn.execute(
              "UPDATE member_packages SET remaining_sessions = ?, used_sessions = ?, status = 'active' WHERE id = ?",
              [newRem, newUsed, pkg.id]
            );
          } else {
            // Hujan > 30 - 60 menit / Selesai penuh -> paket hari ini hangus / terpakai penuh (1.0 sesi).
            nextRemaining = currentRem;
          }

          // Otomatis kirim notifikasi jika sisa kuota <= 1 dan masih > 0
          if (nextRemaining !== null && nextRemaining > 0 && nextRemaining <= 1 && booking.user_id) {
            await conn.execute(
              `INSERT INTO notifications (id, type, title, message, target_role, user_id, is_read, metadata_json)
               VALUES (?, 'PACKAGE_EXPIRING', ?, ?, 'member', ?, 0, ?)`,
              [
                crypto.randomUUID(),
                '⚠️ Kuota Sesi Hampir Habis',
                `Sisa kuota paket "${pkgName}" Anda kini tersisa ${nextRemaining} dari ${totalSessions} sesi. Segera perpanjang paket di Rate Card agar jadwal tidak terhenti.`,
                booking.user_id,
                JSON.stringify({ packageId: pkg.id, remainingSessions: nextRemaining, link: '/dashboard/rate-card' }),
              ]
            );
          }
        }
      } else if (finalKey === 'half_rain' && Number(booking.paid_amount || 0) > 0) {
        halfSessionAmount = Math.round(Number(booking.paid_amount) * 0.5);
      }

      const noteAppend = adminNotes ? `${booking.coach_notes ? `${booking.coach_notes} | ` : ''}[Admin]: ${adminNotes}` : booking.coach_notes;
      await conn.execute(
        `UPDATE bookings
         SET status = 'completed', rain_condition = ?, session_deduction = ?, saldo_refunded = 0, coach_notes = ?, verified_at = NOW(), verified_by_admin = ?
         WHERE id = ?`,
        [finalKey, cond.deduction, noteAppend || '', req.user.uid, req.params.id]
      );

      if (booking.user_id) {
        let memberMsg = `Sesi latihan pada ${booking.date} (${booking.start_time} - ${booking.end_time}) telah diverifikasi Admin dengan status "${cond.label}".`;
        if (finalKey === 'free_rain' && quotaRestored > 0) {
          memberMsg += ` Kuota ${quotaRestored} sesi telah dikembalikan otomatis. Silakan buat jadwal ulang (Free Reschedule) di menu Pesan Sesi Latihan.`;
        } else if (finalKey === 'half_rain' && quotaRestored > 0) {
          memberMsg += ` Pembayaran 1/2 harga paket per hari${halfSessionAmount > 0 ? ` (Rp ${halfSessionAmount.toLocaleString('id-ID')})` : ''} melalui Admin telah terverifikasi, sehingga kuota ${quotaRestored} sesi Anda dikembalikan utuh dan siap dijadwalkan ulang.`;
        } else {
          memberMsg += ' Paket 1 sesi hari ini terhitung terpakai penuh.';
        }
        await conn.execute(
          `INSERT INTO notifications (id, type, title, message, booking_id, target_role, user_id, is_read, metadata_json)
           VALUES (?, 'SESSION_VERIFIED_ADMIN', ?, ?, ?, 'member', ?, 0, ?)`,
          [
            crypto.randomUUID(),
            'Sesi Latihan Diverifikasi Admin',
            memberMsg,
            booking.id,
            booking.user_id,
            JSON.stringify({ link: quotaRestored > 0 ? '/dashboard/booking' : '/dashboard/my-bookings' }),
          ]
        );
      }

      return {
        success: true,
        rainCondition: finalKey,
        sessionDeduction: cond.deduction,
        quotaRestored,
        halfSessionAmount,
      };
    });

    res.json(verifyResult);
  } catch (err) {
    next(err);
  }
});

export default router;
