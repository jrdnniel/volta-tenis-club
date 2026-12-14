import express from 'express';
import crypto from 'crypto';
import { query, withTransaction } from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { mapBooking, parseJsonSafe, toMysqlDatetime } from '../utils/mappers.js';
import { BASECAMP_SCHEDULE_CONFIG, getBasecampScheduleForDate } from '../utils/defaultData.js';
import { isMemberCancellationAllowed, parseWibDateTime } from '../../../shared/bookingTime.js';
import {
  canFitCourtCapacity,
  canUseCourtAtVenue,
  getCoachAssignmentSlots,
  isCanonicalHeadCoachName,
  isCoachAllowedForPackage,
  isCoachAssignedToSchedule,
  isCoachConfiguredForSchedule,
  isHeadCoachPackage,
  isJuniorGroupBooking,
} from '../utils/bookingPolicies.js';
import { applyPaginationHeaders, parsePagination } from '../utils/pagination.js';
import {
  BASECAMP_LOCATION_CAP,
  RAIN_CONDITIONS,
  getMinutesGap,
  isTimeOverlap,
  mapBookingAvailability,
  resolveLocationId,
  restorePackageSession,
} from '../services/bookingDomain.js';

const router = express.Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { date, status, coachId, userId, scope } = req.query;

    if (req.user.role === 'admin' || scope === 'all') {
      if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Akses ditolak.' });
      }
      const paging = parsePagination(req.query);
      if (paging.enabled) {
        const [countRows, rows] = await Promise.all([
          query('SELECT COUNT(*) AS total FROM bookings'),
          query('SELECT * FROM bookings ORDER BY date DESC, start_time DESC LIMIT ? OFFSET ?', [
            paging.limit,
            paging.offset,
          ]),
        ]);
        applyPaginationHeaders(res, { ...paging, total: Number(countRows[0]?.total || 0) });
        return res.json(rows.map(mapBooking));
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
      return res.json(rows.map(mapBookingAvailability));
    }

    if (coachId) {
      if (req.user.role !== 'coach' || coachId !== req.user.uid) {
        return res.status(403).json({ error: 'Akses ditolak.' });
      }
      const rows = await query(
        'SELECT * FROM bookings WHERE coach_id = ? ORDER BY date DESC, start_time DESC',
        [req.user.uid]
      );
      return res.json(rows.map(mapBooking));
    }

    if (userId && userId !== req.user.uid) {
      return res.status(403).json({ error: 'Anda hanya dapat melihat booking milik sendiri.' });
    }
    const targetUid = req.user.uid;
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
    const coachId = req.user.role === 'admin' ? req.query.coachId || req.user.uid : req.user.uid;
    const rows = await query(
      `SELECT * FROM bookings
       WHERE coach_id = ? OR (coach_id IS NULL AND LOWER(TRIM(coach_name)) = LOWER(TRIM(?)) AND ? != "")
       ORDER BY date DESC, start_time DESC`,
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
    let {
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

    const hasRequestedTime = Boolean(date && startTime && endTime);
    const canUsePublishedSessionTime =
      req.user.role !== 'admin' && Boolean(b.juniorGroupSessionId);
    if (!hasRequestedTime && !canUsePublishedSessionTime) {
      return res.status(400).json({ error: 'Tanggal dan jam latihan wajib diisi.' });
    }
    const startDateTime = hasRequestedTime ? parseWibDateTime(date, startTime) : null;
    const endDateTime = hasRequestedTime ? parseWibDateTime(date, endTime) : null;
    if (
      hasRequestedTime &&
      (!startDateTime || !endDateTime || endDateTime <= startDateTime)
    ) {
      return res.status(400).json({ error: 'Tanggal atau rentang waktu booking tidak valid.' });
    }

    const userId = req.user.role === 'admin' && b.userId ? b.userId : req.user.uid;
    if (req.user.role !== 'admin' && !packageDocId) {
      return res.status(400).json({ error: 'Pemesanan sesi wajib menggunakan paket aktif.' });
    }

    // Validasi aturan H-5 Jam untuk member/non-admin
    if (req.user.role !== 'admin') {
      const diffHours = startDateTime
        ? (startDateTime.getTime() - Date.now()) / (3600 * 1000)
        : null;
      if (diffHours !== null && diffHours < 5) {
        return res.status(400).json({
          error: 'Pemesanan jadwal latihan minimal dilakukan H-5 jam sebelum sesi dimulai.',
        });
      }
    }

    let juniorGroupSessionId = null;
    let juniorGroupVenue = null;
    let reqCourtType = courtType || (courtId === 'out_basecamp' ? 'out_basecamp' : 'basecamp');
    let reqLocationId = resolveLocationId({
      courtType: reqCourtType,
      courtId,
      courtLocationId: b.courtLocationId,
    });
    const bookingId = await withTransaction(async (conn) => {
      const [userRows] = await conn.execute(
        'SELECT uid, display_name, email, phone, is_active FROM users WHERE uid = ? LIMIT 1',
        [userId]
      );
      if (userRows.length === 0 || !userRows[0].is_active) {
        const err = new Error('Akun anggota booking tidak ditemukan atau tidak aktif.');
        err.status = 400;
        throw err;
      }

      let bookingPackage = null;
      if (packageDocId) {
        const [packageRows] = await conn.execute(
          'SELECT * FROM member_packages WHERE id = ? FOR UPDATE',
          [packageDocId]
        );
        if (packageRows.length === 0 || packageRows[0].user_id !== userId) {
          const err = new Error('Paket tidak ditemukan atau bukan milik anggota booking.');
          err.status = 403;
          throw err;
        }
        bookingPackage = packageRows[0];
        if (bookingPackage.status !== 'active' || Number(bookingPackage.remaining_sessions) <= 0) {
          const err = new Error('Paket belum aktif atau kuota sesinya sudah habis.');
          err.status = 400;
          throw err;
        }
      }
      const isJuniorReq = bookingPackage
        ? isJuniorGroupBooking({
            packageId: bookingPackage.package_id,
            packageName: bookingPackage.package_name,
            packageCategory: bookingPackage.package_category,
            packageType: bookingPackage.package_type,
          })
        : isJuniorGroupBooking(b);

      if (isJuniorReq && req.user.role !== 'admin') {
        if (!b.juniorGroupSessionId) {
          const err = new Error('Pendaftaran Junior Group harus memilih jadwal yang telah diterbitkan Admin.');
          err.status = 400;
          throw err;
        }

        const [sessionRows] = await conn.execute(
          "SELECT * FROM junior_group_sessions WHERE id = ? AND status = 'open' LIMIT 1 FOR UPDATE",
          [b.juniorGroupSessionId]
        );
        if (sessionRows.length === 0) {
          const err = new Error('Jadwal kelas tidak tersedia atau sudah ditutup oleh Admin.');
          err.status = 409;
          throw err;
        }

        const session = sessionRows[0];
        const sessionStart = parseWibDateTime(session.session_date, session.start_time);
        const sessionEnd = parseWibDateTime(session.session_date, session.end_time);
        if (!sessionStart || !sessionEnd || sessionEnd <= sessionStart) {
          const err = new Error('Jadwal kelas yang dipilih tidak valid.');
          err.status = 400;
          throw err;
        }
        if ((sessionStart.getTime() - Date.now()) / (3600 * 1000) < 5) {
          const err = new Error('Pemesanan kelas harus dilakukan minimal 5 jam sebelum sesi dimulai.');
          err.status = 400;
          throw err;
        }

        const [reservationRows] = await conn.execute(
          "SELECT id FROM bookings WHERE junior_group_session_id = ? AND status = 'confirmed' FOR UPDATE",
          [session.id]
        );
        if (reservationRows.length >= Number(session.capacity)) {
          const err = new Error('Kuota kelas Junior Group sudah penuh. Silakan pilih jadwal kelas lain.');
          err.status = 409;
          throw err;
        }

        juniorGroupSessionId = session.id;
        date = session.session_date;
        startTime = session.start_time;
        endTime = session.end_time;
        coachId = session.coach_id;
        coachName = session.coach_name;
        courtType = 'basecamp';
        courtId = '';
        courtName = session.venue_name;
        juniorGroupVenue = session.venue_name;
        reqCourtType = 'basecamp';
        reqLocationId = 'junior_group';
      }

      if (!date || !startTime || !endTime) {
        const err = new Error('Tanggal dan jam latihan wajib diisi.');
        err.status = 400;
        throw err;
      }

      if (bookingPackage) {
        const allowedTypes = parseJsonSafe(bookingPackage.allowed_court_types_json, []);
        if (
          Array.isArray(allowedTypes) &&
          !allowedTypes.includes('member_court') &&
          !allowedTypes.includes(reqCourtType)
        ) {
          const err = new Error('Jenis lapangan ini tidak termasuk dalam ketentuan paket.');
          err.status = 400;
          throw err;
        }
      }
      if (req.user.role !== 'admin' && isHeadCoachPackage(bookingPackage || b)) {
        const [headCoachRows] = await conn.execute(
          `SELECT uid, display_name FROM users
           WHERE role = 'coach' AND is_active = 1
             AND LOWER(display_name) LIKE '%abdi%'`
        );
        const canonicalHeadCoaches = headCoachRows.filter((coach) =>
          isCanonicalHeadCoachName(coach.display_name)
        );
        if (canonicalHeadCoaches.length !== 1) {
          const err = new Error('Akun aktif Coach Abdi belum disiapkan dengan nama profil yang sesuai. Hubungi Admin Volta.');
          err.status = 400;
          throw err;
        }
        if (coachId !== canonicalHeadCoaches[0].uid) {
          const err = new Error('Paket Head Coach hanya dapat dijadwalkan bersama Coach Abdi.');
          err.status = 400;
          throw err;
        }
      }

      if (reqCourtType === 'basecamp' && courtId) {
        const [courtRows] = await conn.execute(
          'SELECT id FROM courts WHERE id = ? AND is_active = 1 LIMIT 1 FOR UPDATE',
          [courtId]
        );
        if (courtRows.length === 0) {
          const err = new Error('Lapangan tidak tersedia atau sudah dinonaktifkan.');
          err.status = 400;
          throw err;
        }
      }
      let coachProfile = null;
      if (coachId && coachId !== 'auto_by_admin') {
        const [coachRows] = await conn.execute(
          "SELECT uid, display_name, email, phone, photo_url, specialty FROM users WHERE uid = ? AND role = 'coach' AND is_active = 1 LIMIT 1 FOR UPDATE",
          [coachId]
        );
        if (coachRows.length === 0) {
          const err = new Error('Pelatih tidak ditemukan atau tidak aktif.');
          err.status = 400;
          throw err;
        }
        coachProfile = coachRows[0];
        // Identitas coach selalu diambil dari database, bukan dari input klien.
        coachName = coachProfile.display_name || '';
        if (
          req.user.role !== 'admin' &&
          !isCoachAllowedForPackage(bookingPackage || b, coachProfile.display_name)
        ) {
          const err = new Error('Coach Abdi hanya dapat dipilih untuk paket Head Coach Abdi.');
          err.status = 400;
          throw err;
        }
      }

      // 0. Validasi Jadwal Resmi & Daftar Coach Admin Volta (Operasional Basecamp & Lapangan)
      const [settingRows] = await conn.execute(
        "SELECT config_json FROM club_settings WHERE setting_key = 'basecamp_schedule' LIMIT 1"
      );
      const scheduleConfig = settingRows.length > 0
        ? parseJsonSafe(settingRows[0].config_json, BASECAMP_SCHEDULE_CONFIG)
        : BASECAMP_SCHEDULE_CONFIG;
      const coachIdentity = {
        uid: coachId,
        displayName: coachProfile?.display_name || '',
      };

      if (reqCourtType === 'basecamp' && courtId) {
        const scheduleCheck = getBasecampScheduleForDate(courtId, date, scheduleConfig);
        if (!scheduleCheck.isOpen) {
          const err = new Error(
            scheduleCheck.closedReason ||
            `Lapangan "${courtName}" tidak beroperasi pada hari tersebut sesuai jadwal resmi admin Volta.`
          );
          err.status = 400;
          throw err;
        }
        if (coachId && coachId !== 'auto_by_admin') {
          if (!isCoachAssignedToSchedule(scheduleCheck, coachIdentity)) {
            const err = new Error(
              `Pelatih ${coachName || ''} belum disediakan atau tidak dijadwalkan bertugas di ${scheduleCheck.locName} pada hari ${scheduleCheck.dayName}.`
            );
            err.status = 400;
            throw err;
          }
          const coachAssignedSlots = getCoachAssignmentSlots(scheduleCheck, coachIdentity);
          const allowedSlotsForCoach =
            Array.isArray(coachAssignedSlots) && coachAssignedSlots.length > 0
              ? coachAssignedSlots
              : scheduleCheck.slots;
          if (!allowedSlotsForCoach.includes(startTime)) {
            const err = new Error(
              `Jam ${startTime} di luar jadwal yang disediakan Admin untuk ${coachName || 'pelatih'} di "${courtName || scheduleCheck.locName}" pada hari ${scheduleCheck.dayName}.`
            );
            err.status = 400;
            throw err;
          }
        } else if (!scheduleCheck.slots.includes(startTime)) {
          const err = new Error(
            `Jam ${startTime} di luar jadwal operasional resmi Admin Volta untuk lapangan "${courtName || scheduleCheck.locName}". Silakan pilih jam latihan yang disediakan admin.`
          );
          err.status = 400;
          throw err;
        }
      } else if (!juniorGroupSessionId && coachId && coachId !== 'auto_by_admin') {
        // Untuk Out Basecamp / Pilihan Member: hanya boleh memilih Coach yang telah dimasukkan Admin di Operasional Basecamp
        if (!isCoachConfiguredForSchedule(scheduleConfig, coachIdentity)) {
          const err = new Error(
            `Pelatih ${coachName || ''} belum disediakan oleh Admin pada Operasional Basecamp & Lapangan sehingga tidak tersedia untuk dipesan.`
          );
          err.status = 400;
          throw err;
        }
      }

      // 1. Cek Ketersediaan Pelatih, Bentrok Jam, & Jeda Perjalanan 1 Jam Out Basecamp
      if (coachId && coachId !== 'auto_by_admin') {
        if (reqCourtType !== 'basecamp') {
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
        }

        const [coachRows] = await conn.execute(
          "SELECT * FROM bookings WHERE coach_id = ? AND date = ? AND status = 'confirmed' FOR UPDATE",
          [coachId, date]
        );

        const coachConflict = coachRows.find((row) => {
          if (!isTimeOverlap(startTime, endTime, row.start_time, row.end_time)) return false;
          if (
            isJuniorReq &&
            isJuniorGroupBooking(row) &&
            (juniorGroupSessionId
              ? row.junior_group_session_id === juniorGroupSessionId
              : row.start_time === startTime)
          ) return false;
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
          if (
            isJuniorReq &&
            isJuniorGroupBooking(row) &&
            (juniorGroupSessionId
              ? row.junior_group_session_id === juniorGroupSessionId
              : row.start_time === startTime)
          ) return false;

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
      if (isJuniorReq && !juniorGroupSessionId) {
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
        if (!canFitCourtCapacity(overlappingCourt, bookingPackage || b)) {
          const err = new Error(
            `Lapangan "${courtName}" sudah tidak memiliki kapasitas untuk paket ini pada jam ${startTime} - ${endTime}. Silakan pilih lapangan atau jam lain.`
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

      if ((reqCourtType === 'out_basecamp' || reqCourtType === 'member_court') && courtName) {
        const [courtRows] = await conn.execute(
          `SELECT * FROM bookings
           WHERE date = ? AND status = 'confirmed'
             AND (court_type IN ('out_basecamp', 'member_court') OR court_id IN ('out_basecamp', 'member_court'))
             AND LOWER(TRIM(COALESCE(court_name, ''))) = LOWER(TRIM(?))
             AND start_time < ? AND end_time > ?
           FOR UPDATE`,
          [date, courtName, endTime, startTime]
        );
        const overlappingCourt = courtRows.filter(
          (row) => !(isJuniorReq && isJuniorGroupBooking(row))
        );
        const requestedPackage = bookingPackage || b;
        if (!canUseCourtAtVenue(overlappingCourt, requestedPackage)) {
          const err = new Error(
            `Lokasi "${courtName}" sudah tidak memiliki kapasitas untuk paket ini pada jam ${startTime} - ${endTime}. Silakan pilih lokasi atau jam lain.`
          );
          err.status = 409;
          throw err;
        }
      }

      // 3. Jika booking menggunakan paket aktif, kurangi kuota secara atomik di dalam transaksi yang sama
      if (bookingPackage) {
        const newRem = Math.max(0, Math.round((Number(bookingPackage.remaining_sessions) - 1) * 10) / 10);
        await conn.execute(
          'UPDATE member_packages SET remaining_sessions = ?, used_sessions = used_sessions + 1, status = ? WHERE id = ?',
          [newRem, newRem <= 0 ? 'completed' : 'active', packageDocId]
        );
      }

      const id = crypto.randomUUID();
      const member = userRows[0];

      await conn.execute(
        `INSERT INTO bookings (
          id, user_id, user_name, user_email, user_phone,
          package_doc_id, package_id, package_name,
          coach_id, coach_name, coach_email, coach_phone, coach_photo, coach_specialty,
          date, start_time, end_time, notes, training_level,
          court_type, court_id, court_location_id, court_name, court_location, court_address,
          junior_group_session_id,
          environment, is_indoor, rain_policy, session_deduction, out_basecamp_description,
          court_status, status, payment_status, payment_method, payment_bank, paid_amount, paid_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1.0, ?, 'assigned', 'confirmed', ?, ?, ?, ?, ?)`,
        [
          id,
          userId,
          req.user.role === 'admin' ? b.userName || member.display_name : member.display_name,
          req.user.role === 'admin' ? b.userEmail || member.email : member.email,
          req.user.role === 'admin' ? b.userPhone || member.phone : member.phone,
          packageDocId || null,
          bookingPackage?.package_id || (req.user.role === 'admin' ? b.packageId || null : null),
          bookingPackage?.package_name || (req.user.role === 'admin' ? b.packageName || '' : ''),
          coachId || 'auto_by_admin',
          coachName || '',
          coachProfile?.email || '',
          coachProfile?.phone || '',
          coachProfile?.photo_url || null,
          coachProfile?.specialty || '',
          date,
          startTime,
          endTime,
          b.notes || '',
          b.trainingLevel || '',
          reqCourtType,
          courtId || '',
          reqLocationId,
          courtName || '',
          juniorGroupVenue || b.courtLocation || '',
          juniorGroupVenue || b.courtAddress || '',
          juniorGroupSessionId,
          b.environment || 'outdoor',
          b.isIndoor ? 1 : 0,
          b.rainPolicy || '',
          b.outBasecampDescription || '',
          req.user.role === 'admin'
            ? b.paymentStatus || bookingPackage?.payment_status || 'paid'
            : bookingPackage?.payment_status || 'paid',
          req.user.role === 'admin'
            ? b.paymentMethod || bookingPackage?.payment_method || 'va_bank'
            : bookingPackage?.payment_method || 'va_bank',
          req.user.role === 'admin'
            ? b.paymentBank || bookingPackage?.payment_bank || 'BCA'
            : bookingPackage?.payment_bank || 'BCA',
          req.user.role === 'admin'
            ? Number(b.paidAmount) || Number(bookingPackage?.paid_amount || bookingPackage?.package_price || 0)
            : Number(bookingPackage?.paid_amount || bookingPackage?.package_price || 0),
          req.user.role === 'admin'
            ? toMysqlDatetime(b.paidAt) || bookingPackage?.paid_at || new Date()
            : bookingPackage?.paid_at || new Date(),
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
            `${userRows[0].display_name || 'Member'} menjadwalkan sesi pada ${date} (${startTime} - ${endTime}) di ${courtName || 'Lapangan Volta'}.`,
            id,
            coachId,
            coachName || '',
            coachId,
            JSON.stringify({ link: '/dashboard/coach-sessions' }),
          ]
        );
      }

      await conn.execute(
        `INSERT INTO notifications (id, type, title, message, booking_id, target_role, is_read, metadata_json)
         VALUES (?, 'booking_new', ?, ?, ?, 'admin', 0, ?)`,
        [
          crypto.randomUUID(),
          'Jadwal Sesi Latihan Baru Terkonfirmasi',
          `${member.display_name || 'Member'} menjadwalkan sesi bersama Coach ${coachName || 'belum ditentukan'} di ${courtName || 'Lapangan Volta'} pada ${date} pukul ${startTime} - ${endTime}.`,
          id,
          JSON.stringify({ link: '/dashboard/all-bookings' }),
        ]
      );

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
      const [bookingRows] = await conn.execute(
        'SELECT * FROM bookings WHERE id = ? FOR UPDATE',
        [req.params.id]
      );
      if (bookingRows.length === 0) {
        const err = new Error('Booking tidak ditemukan.');
        err.status = 404;
        throw err;
      }
      const targetBooking = bookingRows[0];
      const [courtRows] = await conn.execute(
        "SELECT * FROM bookings WHERE court_id = ? AND date = ? AND status = 'confirmed' AND id != ? FOR UPDATE",
        [courtId, date, req.params.id]
      );
      const overlapping = courtRows.filter((row) =>
        isTimeOverlap(startTime, endTime, row.start_time, row.end_time) &&
        !(
          isJuniorGroupBooking(targetBooking) &&
          isJuniorGroupBooking(row) &&
          (targetBooking.junior_group_session_id
            ? row.junior_group_session_id === targetBooking.junior_group_session_id
            : row.start_time === targetBooking.start_time)
        )
      );
      if (!canFitCourtCapacity(overlapping, targetBooking)) {
        const err = new Error(
          `Lapangan "${courtName}" sudah tidak memiliki kapasitas untuk paket booking ini pada jam ${startTime} - ${endTime}. Silakan pilih lapangan lain.`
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
    const { coachId } = req.body || {};

    await withTransaction(async (conn) => {
      const [rows] = await conn.execute('SELECT * FROM bookings WHERE id = ? FOR UPDATE', [req.params.id]);
      if (rows.length === 0) {
        const err = new Error('Booking tidak ditemukan.');
        err.status = 404;
        throw err;
      }
      const targetBooking = rows[0];

      let resolvedCoachName = '';
      let resolvedCoachEmail = '';
      let resolvedCoachPhone = '';
      let resolvedCoachPhoto = null;
      let resolvedCoachSpecialty = '';

      if (coachId && coachId !== 'auto_by_admin') {
        const [coachProfileRows] = await conn.execute(
          "SELECT uid, display_name, email, phone, photo_url, specialty FROM users WHERE uid = ? AND role = 'coach' AND is_active = 1 LIMIT 1 FOR UPDATE",
          [coachId]
        );
        if (coachProfileRows.length === 0) {
          const err = new Error('Pelatih tidak ditemukan atau tidak aktif.');
          err.status = 400;
          throw err;
        }
        const cp = coachProfileRows[0];
        resolvedCoachName = cp.display_name || '';
        resolvedCoachEmail = cp.email || '';
        resolvedCoachPhone = cp.phone || '';
        resolvedCoachPhoto = cp.photo_url || null;
        resolvedCoachSpecialty = cp.specialty || '';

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
            `Pelatih ${resolvedCoachName || ''} tidak dapat ditugaskan karena memiliki jadwal pada jam ${conflict.start_time} - ${conflict.end_time} (termasuk aturan jeda perjalanan 1 jam Out Basecamp/antar lokasi).`
          );
          err.status = 409;
          throw err;
        }
      }

      await conn.execute(
        `UPDATE bookings
         SET coach_id = ?, coach_name = ?, coach_email = ?, coach_phone = ?, coach_photo = ?, coach_specialty = ?, assigned_coach_by_admin = ?, assigned_coach_at = NOW()
         WHERE id = ?`,
        [
          coachId || 'auto_by_admin',
          resolvedCoachName,
          resolvedCoachEmail,
          resolvedCoachPhone,
          resolvedCoachPhoto,
          resolvedCoachSpecialty,
          req.user.uid,
          req.params.id,
        ]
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
            resolvedCoachName,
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
        if (!isMemberCancellationAllowed(booking.date, booking.start_time)) {
          const err = new Error(
            'Pembatalan mandiri hanya dapat dilakukan minimal 24 jam sebelum sesi dimulai (sebelum batas H-24 jam).'
          );
          err.status = 400;
          throw err;
        }
      }

      await conn.execute(
        "UPDATE bookings SET status = 'cancelled', cancelled_by = ?, cancelled_at = NOW(), cancel_reason = ? WHERE id = ?",
        [req.user.uid, reason || 'Dibatalkan', req.params.id]
      );

      // Kembalikan kuota sesi jika booking terkait dengan paket aktif
      if (booking.package_doc_id && booking.status === 'confirmed') {
        await restorePackageSession(conn, booking);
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
      if (booking.status === 'completed') {
        const err = new Error('Sesi ini sudah dikonfirmasi selesai sebelumnya.');
        err.status = 400;
        throw err;
      }
      if (req.user.role !== 'admin') {
        const sessionStart = parseWibDateTime(booking.date, booking.start_time);
        if (sessionStart && sessionStart.getTime() > Date.now()) {
          const err = new Error('Konfirmasi selesai hanya dapat dilakukan setelah sesi latihan dimulai.');
          err.status = 400;
          throw err;
        }
      }
      if (
        booking.status === 'completed_by_coach' &&
        (booking.rain_condition === 'free_rain' || booking.rain_condition === 'half_rain')
      ) {
        const err = new Error('Sesi dengan laporan kendala hujan sedang menunggu verifikasi manual Admin terlebih dahulu.');
        err.status = 400;
        throw err;
      }

      await conn.execute(
        "UPDATE bookings SET status = 'completed', member_confirmed_at = COALESCE(member_confirmed_at, NOW()), completed_at = COALESCE(completed_at, NOW()) WHERE id = ?",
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

      if (booking.coach_id && booking.coach_id !== 'auto_by_admin') {
        await conn.execute(
          `INSERT INTO notifications (id, type, title, message, booking_id, coach_id, coach_name, target_role, user_id, is_read, metadata_json)
           VALUES (?, 'MEMBER_SESSION_CONFIRMED', ?, ?, ?, ?, ?, 'coach', ?, 0, ?)`,
          [
            crypto.randomUUID(),
            'Member Konfirmasi Sesi Berakhir',
            `${booking.user_name || req.user.display_name || 'Member'} telah mengonfirmasi bahwa sesi latihan pada ${booking.date} (${booking.start_time} - ${booking.end_time}) telah selesai.`,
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

      if (req.user.role !== 'admin' && booking.coach_id !== req.user.uid) {
        const err = new Error('Anda hanya dapat melaporkan sesi yang ditugaskan kepada Anda.');
        err.status = 403;
        throw err;
      }
      if (booking.status !== 'confirmed') {
        const err = new Error('Hanya booking terkonfirmasi yang dapat dilaporkan selesai.');
        err.status = 400;
        throw err;
      }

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
