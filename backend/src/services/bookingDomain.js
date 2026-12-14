import { mapBooking } from '../utils/mappers.js';

export const isTimeOverlap = (start1, end1, start2, end2) => start1 < end2 && start2 < end1;

export const toMinutes = (hhmm = '00:00') => {
  const [h, m] = String(hhmm).split(':').map((n) => parseInt(n, 10) || 0);
  return h * 60 + m;
};

export const getMinutesGap = (start1, end1, start2, end2) => {
  if (isTimeOverlap(start1, end1, start2, end2)) return 0;
  const s1 = toMinutes(start1);
  const e1 = toMinutes(end1);
  const s2 = toMinutes(start2);
  const e2 = toMinutes(end2);
  if (e1 <= s2) return s2 - e1;
  if (e2 <= s1) return s1 - e2;
  return 0;
};

export const BASECAMP_LOCATION_CAP = {
  kosek: 4,
  karya: 2,
  emerald: 2,
};

export const RAIN_CONDITIONS = {
  full: { deduction: 1.0, label: 'Latihan > 30 - 60 Menit / Selesai Penuh (Paket Terpakai)' },
  half_rain: { deduction: 0.0, label: 'Hujan 15 - 30 Menit (Bayar 1/2 Harga via Admin)' },
  free_rain: { deduction: 0.0, label: 'Hujan < 15 Menit (Free Reschedule)' },
};

export const resolveLocationId = ({ courtType, courtId, courtLocationId }) => {
  if (courtType === 'out_basecamp' || courtId === 'out_basecamp') return 'out_basecamp';
  if (courtLocationId) return courtLocationId;
  const cid = String(courtId || '').toLowerCase();
  if (cid.startsWith('kosek')) return 'kosek';
  if (cid.startsWith('karya')) return 'karya';
  if (cid.startsWith('emerald')) return 'emerald';
  return cid || 'basecamp';
};

export const mapBookingAvailability = (row) => {
  const booking = mapBooking(row);
  return {
    id: booking.id,
    date: booking.date,
    startTime: booking.startTime,
    endTime: booking.endTime,
    status: booking.status,
    coachId: booking.coachId,
    coachName: booking.coachName,
    courtType: booking.courtType,
    courtId: booking.courtId,
    courtLocationId: booking.courtLocationId,
    courtName: booking.courtName,
    juniorGroupSessionId: booking.juniorGroupSessionId,
    packageId: booking.packageId,
    packageName: booking.packageName,
  };
};

/**
 * Mengembalikan kuota sesi paket member di dalam transaksi aktif.
 * Paket yang sudah kedaluwarsa atau berstatus selain active/completed tidak diaktifkan ulang.
 */
export const restorePackageSession = async (conn, booking) => {
  if (!booking?.package_doc_id) return;
  const [pkgRows] = await conn.execute(
    'SELECT * FROM member_packages WHERE id = ? FOR UPDATE',
    [booking.package_doc_id]
  );
  if (pkgRows.length === 0) return;

  const pkg = pkgRows[0];
  const deduction = Number(booking.session_deduction || 1);
  const restored = Math.min(
    Number(pkg.session_count || 1),
    Math.round((Number(pkg.remaining_sessions || 0) + deduction) * 10) / 10
  );
  const nextUsed = Math.max(
    0,
    Math.round((Number(pkg.used_sessions || 0) - deduction) * 10) / 10
  );
  const isExpired = pkg.expiry_date && new Date(pkg.expiry_date) <= new Date();
  const canReactivate = !isExpired && (pkg.status === 'active' || pkg.status === 'completed');
  const nextPkgStatus = canReactivate ? 'active' : pkg.status;

  await conn.execute(
    'UPDATE member_packages SET remaining_sessions = ?, used_sessions = ?, status = ? WHERE id = ?',
    [restored, nextUsed, nextPkgStatus, booking.package_doc_id]
  );
};
