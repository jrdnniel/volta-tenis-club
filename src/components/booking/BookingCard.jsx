import { useState } from 'react';
import StatusChip from '../common/StatusChip';
import Button from '../common/Button';
import { formatDate } from '../../utils/formatters';
import { BOOKING_STATUS } from '../../utils/constants';
import {
  HiCalendarDays,
  HiClock,
  HiMapPin,
  HiAcademicCap,
  HiUserCircle,
  HiXMark,
  HiInformationCircle,
  HiCheckBadge,
} from 'react-icons/hi2';

const BookingCard = ({
  booking,
  onCancel,
  onMemberConfirm,
  showUser = false,
  cancelLoading = false,
  confirmLoading = false,
}) => {
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const isConfirmed = booking.status === BOOKING_STATUS.CONFIRMED;
  const isReportedByCoach = booking.status === BOOKING_STATUS.COMPLETED_BY_COACH;

  // Cek apakah jadwal sesi >= H-24 jam ke depan
  const bookingDate = new Date(booking.date + 'T' + booking.startTime);
  const hoursUntilStart = (bookingDate.getTime() - Date.now()) / (3600 * 1000);
  const isFuture = hoursUntilStart > 0;
  const canSelfCancel = isConfirmed && hoursUntilStart >= 24;
  const canMemberConfirm =
    !booking.memberConfirmedAt &&
    (isReportedByCoach || (isConfirmed && hoursUntilStart <= 0));

  const isCourtAssigned = Boolean(
    booking.courtId &&
    booking.courtStatus === 'assigned'
  );

  return (
    <div
      className={`bg-white rounded-2xl border p-5 transition-all duration-200 ${
        isConfirmed || isReportedByCoach
          ? 'border-slate-200 hover:shadow-md'
          : 'border-slate-100 opacity-85'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Detail Sesi Latihan */}
        <div className="flex items-start gap-4 flex-1">
          {/* Badge Tanggal */}
          <div className="hidden sm:flex flex-col items-center justify-center w-14 h-14 bg-emerald-50 rounded-2xl flex-shrink-0 border border-emerald-100">
            <span className="text-lg font-extrabold text-emerald-800 leading-none">
              {booking.date?.split('-')[2]}
            </span>
            <span className="text-[10px] font-bold text-emerald-600 uppercase mt-0.5">
              {new Date(booking.date).toLocaleDateString('id-ID', { month: 'short' })}
            </span>
          </div>

          <div className="space-y-2 min-w-0 flex-1">
            {/* Header: Nama Pelatih & Status */}
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 font-bold text-slate-900 text-sm">
                <HiAcademicCap className="w-4 h-4 text-emerald-700" />
                <span>Pelatih: {booking.coachName || 'Pelatih Volta'}</span>
              </div>
              <StatusChip status={booking.status} />
            </div>

            {/* Jadwal & Waktu */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500">
              <span className="flex items-center gap-1">
                <HiCalendarDays className="w-3.5 h-3.5" />
                {formatDate(booking.date)}
              </span>
              <span className="flex items-center gap-1">
                <HiClock className="w-3.5 h-3.5" />
                {booking.startTime} - {booking.endTime}
              </span>
              {showUser && (
                <span className="flex items-center gap-1 text-slate-700 font-medium">
                  <HiUserCircle className="w-3.5 h-3.5" />
                  Member: {booking.userName}
                </span>
              )}
            </div>

            {/* Informasi Lokasi Lapangan (Basecamp Volta vs Out Basecamp) */}
            <div className="pt-0.5 space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap text-xs">
                {booking.courtType === 'member_court' ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-teal-100 text-teal-800 border border-teal-200">
                    <HiMapPin className="w-3 h-3 text-teal-700" />
                    Pilihan Member
                  </span>
                ) : booking.courtType === 'out_basecamp' ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-purple-100 text-purple-800 border border-purple-200">
                    <HiMapPin className="w-3 h-3 text-purple-700" />
                    Out Basecamp
                  </span>
                ) : (
                  <>
                    <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-200">
                      <HiMapPin className="w-3 h-3 text-emerald-700" />
                      Basecamp
                    </span>
                    {booking.isIndoor ||
                    booking.courtId === 'karya_1' ||
                    (booking.courtName || '').toLowerCase().includes('karya') ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold uppercase px-2 py-0.5 rounded-md bg-blue-100 text-blue-900 border border-blue-200">
                        Indoor
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-bold uppercase px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-200">
                        Outdoor
                      </span>
                    )}
                  </>
                )}

                <div className="flex items-center gap-1 font-semibold text-slate-800">
                  <span className="text-slate-400">Lokasi:</span>
                  <span className="font-bold text-slate-900">{booking.courtName || 'Basecamp Volta'}</span>
                </div>

                {(booking.packageName || booking.trainingLevel) && (
                  <span className="text-xs bg-emerald-50 text-emerald-800 border border-emerald-200/60 px-2 py-0.5 rounded-md font-semibold">
                    {booking.packageName || `Paket: ${booking.trainingLevel}`}
                  </span>
                )}
                {booking.paymentStatus === 'paid' && (
                  <span className="text-xs bg-sky-50 text-sky-800 border border-sky-200/60 px-2 py-0.5 rounded-md font-semibold">
                    VA {booking.paymentBank ? booking.paymentBank.toUpperCase() : ''} • Lunas
                  </span>
                )}
              </div>

              {/* Rincian Alamat & Deskripsi jika Out Basecamp atau Lapangan Pilihan Member */}
              {(booking.courtType === 'out_basecamp' || booking.courtType === 'member_court') && (booking.courtAddress || booking.outBasecampDescription) && (
                <div className={`text-xs ${booking.courtType === 'member_court' ? 'bg-teal-50/70 border-teal-100 text-teal-950' : 'bg-purple-50/70 border-purple-100 text-purple-950'} border rounded-lg p-2.5`}>
                  {booking.courtAddress && (
                    <p className="font-medium">
                      <strong>Alamat:</strong> {booking.courtAddress}
                    </p>
                  )}
                  {booking.outBasecampDescription && (
                    <p className="mt-0.5 text-slate-700/80 italic">
                      <strong>Deskripsi:</strong> &ldquo;{booking.outBasecampDescription}&rdquo;
                    </p>
                  )}
                </div>
              )}

              {/* Info Kebijakan Hujan jika Lapangan Outdoor */}
              {booking.courtType === 'basecamp' &&
                !booking.isIndoor &&
                booking.courtId !== 'karya_1' &&
                !(booking.courtName || '').toLowerCase().includes('karya') && (
                  <p className="text-xs text-amber-900 bg-amber-50/80 px-2.5 py-1.5 rounded-lg border border-amber-200/70 flex items-start gap-1.5 leading-relaxed">
                    <HiInformationCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Aturan Hujan Outdoor:</strong> &lt;15 mnt (reschedule free di web, kuota kembali otomatis), 15-30 mnt (bayar 1/2 harga paket per hari via Admin, kuota tetap utuh), &gt;30-60 mnt (kuota paket per hari hangus).
                    </span>
                  </p>
                )}
            </div>

            {/* Catatan Sesi */}
            {booking.notes && (
              <p className="text-xs text-slate-400 italic">
                Catatan: &ldquo;{booking.notes}&rdquo;
              </p>
            )}

            {/* Evaluasi dari Pelatih jika Sesi telah Selesai */}
            {booking.coachNotes && (
              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200/80 text-xs text-emerald-950 mt-1">
                <span className="font-bold text-xs uppercase tracking-wider text-emerald-800 block">
                  Evaluasi dari Coach {booking.coachName || 'Pelatih'}:
                </span>
                <p className="mt-0.5 leading-relaxed">{booking.coachNotes}</p>
              </div>
            )}

            {/* Info Kebijakan Hujan Outdoor */}
            {(booking.rainCondition === 'half_rain' || booking.rainCondition === 'free_rain') && (
              <div className="p-2.5 rounded-lg bg-sky-50 border border-sky-200 text-xs text-sky-900 space-y-0.5 mt-1">
                <p className="font-bold">
                  {booking.rainCondition === 'half_rain'
                    ? 'Kebijakan Hujan (15–30 Menit): Bayar 1/2 Harga Paket per Hari via Admin (Kuota Paket Tetap Utuh)'
                    : 'Kebijakan Hujan (< 15 Menit): Free Reschedule (Kuota Dikembalikan Otomatis)'}
                </p>
              </div>
            )}

            {booking.memberConfirmedAt && (
              <p className="text-xs text-emerald-700 font-semibold inline-flex items-center gap-1 mt-1">
                <HiCheckBadge className="w-4 h-4" />
                <span>Anda telah mengonfirmasi sesi berakhir</span>
              </p>
            )}
          </div>
        </div>

        {/* Actions Column */}
        <div className="flex flex-col items-end gap-2 shrink-0">
          {canMemberConfirm && onMemberConfirm && !confirmEndOpen && (
            <Button
              variant="primary"
              size="sm"
              icon={HiCheckBadge}
              onClick={() => setConfirmEndOpen(true)}
              loading={confirmLoading}
            >
              Konfirmasi Sesi Berakhir
            </Button>
          )}

          {confirmEndOpen && onMemberConfirm && (
            <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-right space-y-2 max-w-xs">
              <p className="text-emerald-950 font-semibold">
                Konfirmasi bahwa sesi latihan ini telah berakhir?
              </p>
              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfirmEndOpen(false)}
                  className="px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-600 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <Button
                  size="sm"
                  loading={confirmLoading}
                  onClick={async () => {
                    await onMemberConfirm(booking.id);
                    setConfirmEndOpen(false);
                  }}
                >
                  Ya, Konfirmasi Selesai
                </Button>
              </div>
            </div>
          )}

          {/* Tombol Batalkan (H-24 Jam) */}
          {canSelfCancel && onCancel && (
            <Button
              variant="danger"
              size="sm"
              icon={HiXMark}
              onClick={() => onCancel(booking.id)}
              loading={cancelLoading}
            >
              Batalkan Sesi
            </Button>
          )}
          {isConfirmed && isFuture && !canSelfCancel && (
            <span className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-md font-medium">
              Pembatalan mandiri tutup (&lt; H-24 Jam)
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export default BookingCard;
