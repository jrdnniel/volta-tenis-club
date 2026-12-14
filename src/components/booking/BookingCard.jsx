import { useState } from 'react';
import StatusChip from '../common/StatusChip';
import Button from '../common/Button';
import { formatDate } from '../../utils/formatters';
import { BOOKING_STATUS } from '../../utils/constants';
import { isMemberCancellationAllowed, parseWibDateTime } from '../../../shared/bookingTime.js';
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
  const hasRainCondition =
    booking.rainCondition === 'free_rain' || booking.rainCondition === 'half_rain';
  const hasPendingRainReport = isReportedByCoach && hasRainCondition;

  const [now] = useState(() => Date.now());
  const bookingDate = parseWibDateTime(booking.date, booking.startTime);
  const hoursUntilStart = bookingDate
    ? (bookingDate.getTime() - now) / (3600 * 1000)
    : Number.NaN;
  const isFuture = Number.isFinite(hoursUntilStart) && hoursUntilStart > 0;
  const canSelfCancel =
    isConfirmed && isMemberCancellationAllowed(booking.date, booking.startTime, now);
  const canMemberConfirm =
    !booking.memberConfirmedAt &&
    !hasPendingRainReport &&
    (isReportedByCoach || (isConfirmed && hoursUntilStart <= 0));

  return (
    <div
      className={`bg-white rounded-xl border p-5 transition-colors ${
        isConfirmed || isReportedByCoach
          ? 'border-[rgba(24,26,24,0.12)] shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
          : 'border-[rgba(24,26,24,0.07)] opacity-85'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Detail Sesi Latihan */}
        <div className="flex items-start gap-4 flex-1">
          {/* Badge Tanggal */}
          <div className="hidden sm:flex flex-col items-center justify-center w-14 h-14 bg-[#EEF4F0] rounded-xl shrink-0 border border-[#BDD3C5]">
            <span className="text-lg font-mono tabular-nums font-medium text-[#163D2B] leading-none">
              {booking.date?.split('-')[2]}
            </span>
            <span className="text-[11px] font-medium text-[#525652] mt-1">
              {new Date(booking.date).toLocaleDateString('id-ID', { month: 'short' })}
            </span>
          </div>

          <div className="space-y-2 min-w-0 flex-1">
            {/* Header: Nama Pelatih & Status */}
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 font-medium text-[#181A18] text-sm">
                <HiAcademicCap className="w-4 h-4 text-[#163D2B]" />
                <span>Pelatih: {booking.coachName || 'Pelatih Volta'}</span>
              </div>
              {hasPendingRainReport ? (
                <StatusChip status="reported_rain" />
              ) : (
                <>
                  <StatusChip status={booking.status} />
                  {booking.status === BOOKING_STATUS.COMPLETED && hasRainCondition && (
                    <StatusChip status={booking.rainCondition} />
                  )}
                </>
              )}
            </div>

            {/* Jadwal & Waktu */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#666B66]">
              <span className="flex items-center gap-1 font-mono tabular-nums">
                <HiCalendarDays className="w-3.5 h-3.5" />
                {formatDate(booking.date)}
              </span>
              <span className="flex items-center gap-1 font-mono tabular-nums">
                <HiClock className="w-3.5 h-3.5" />
                {booking.startTime} - {booking.endTime}
              </span>
              {showUser && (
                <span className="flex items-center gap-1 text-[#181A18] font-medium">
                  <HiUserCircle className="w-3.5 h-3.5" />
                  Member: {booking.userName}
                </span>
              )}
            </div>

            {/* Informasi Lokasi Lapangan */}
            <div className="pt-0.5 space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap text-xs">
                {booking.courtType === 'member_court' ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-md bg-[#EEF4F0] text-[#163D2B] border border-[#BDD3C5]">
                    <HiMapPin className="w-3 h-3" />
                    Pilihan member
                  </span>
                ) : booking.courtType === 'out_basecamp' ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-md bg-[#F6EDE7] text-[#5C412B] border border-[#E0C8B8]">
                    <HiMapPin className="w-3 h-3" />
                    Out Basecamp
                  </span>
                ) : (
                  <>
                    <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-md bg-[#EEF4F0] text-[#163D2B] border border-[#BDD3C5]">
                      <HiMapPin className="w-3 h-3" />
                      Basecamp
                    </span>
                    {booking.isIndoor ||
                    booking.courtId === 'karya_1' ||
                    (booking.courtName || '').toLowerCase().includes('karya') ? (
                      <span className="inline-flex items-center text-xs font-medium px-2 py-0.5 rounded-md bg-[#EDF3F8] text-[#234A6E] border border-[#C5D8EA]">
                        Indoor
                      </span>
                    ) : (
                      <span className="inline-flex items-center text-xs font-medium px-2 py-0.5 rounded-md bg-[#FDF8EB] text-[#7C5314] border border-[#E5CFA0]">
                        Outdoor
                      </span>
                    )}
                  </>
                )}

                <div className="flex items-center gap-1 text-[#525652]">
                  <span className="text-[#666B66]">Lokasi:</span>
                  <span className="font-medium text-[#181A18]">{booking.courtName || 'Basecamp Volta'}</span>
                </div>

                {(booking.packageName || booking.trainingLevel) && (
                  <span className="text-xs bg-[#F4F2EC] text-[#525652] border border-[rgba(24,26,24,0.09)] px-2 py-0.5 rounded-md font-medium">
                    {booking.packageName || `Paket: ${booking.trainingLevel}`}
                  </span>
                )}
                {booking.paymentStatus === 'paid' && (
                  <span className="text-xs font-mono tabular-nums bg-[#EDF3F8] text-[#234A6E] border border-[#C5D8EA] px-2 py-0.5 rounded-md font-medium">
                    VA {booking.paymentBank ? booking.paymentBank.toUpperCase() : ''} · Lunas
                  </span>
                )}
              </div>

              {(booking.courtType === 'out_basecamp' || booking.courtType === 'member_court') &&
                (booking.courtAddress || booking.outBasecampDescription) && (
                <div
                  className={`text-xs border rounded-lg p-2.5 ${
                    booking.courtType === 'member_court'
                      ? 'bg-[#F2F7F4] border-[#BDD3C5] text-[#181A18]'
                      : 'bg-[#F6EDE7] border-[#E0C8B8] text-[#493322]'
                  }`}
                >
                  {booking.courtAddress && (
                    <p className="font-medium">
                      <strong>Alamat:</strong> {booking.courtAddress}
                    </p>
                  )}
                  {booking.outBasecampDescription && (
                    <p className="mt-0.5 text-[#525652]">
                      <strong>Deskripsi:</strong> &ldquo;{booking.outBasecampDescription}&rdquo;
                    </p>
                  )}
                </div>
              )}

              {booking.courtType === 'basecamp' &&
                !booking.isIndoor &&
                booking.courtId !== 'karya_1' &&
                !(booking.courtName || '').toLowerCase().includes('karya') && (
                  <p className="text-xs text-[#7C5314] bg-[#FDF8EB] px-2.5 py-1.5 rounded-lg border border-[#E5CFA0] flex items-start gap-1.5 leading-relaxed">
                    <HiInformationCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>
                      <strong>Aturan hujan outdoor:</strong> &lt;15 mnt reschedule gratis (kuota kembali otomatis), 15–30 mnt bayar 1/2 harga paket per hari via Admin (kuota tetap utuh), &gt;30–60 mnt kuota terpakai penuh.
                    </span>
                  </p>
                )}
            </div>

            {booking.notes && (
              <p className="text-xs text-[#666B66]">
                Catatan: &ldquo;{booking.notes}&rdquo;
              </p>
            )}

            {booking.coachNotes && (
              <div className="p-2.5 rounded-lg bg-[#EEF4F0] border border-[#BDD3C5] text-xs text-[#181A18] mt-1">
                <span className="font-medium text-[#163D2B] block">
                  Evaluasi dari Coach {booking.coachName || 'Pelatih'}:
                </span>
                <p className="mt-0.5 leading-relaxed">{booking.coachNotes}</p>
              </div>
            )}

            {(booking.rainCondition === 'half_rain' || booking.rainCondition === 'free_rain') && (
              <div className="p-2.5 rounded-lg bg-[#EDF3F8] border border-[#C5D8EA] text-xs text-[#234A6E] mt-1">
                <p className="font-medium">
                  {booking.rainCondition === 'half_rain'
                    ? 'Kebijakan Hujan (15–30 Menit): Bayar 1/2 Harga Paket per Hari via Admin (Kuota Tetap Utuh)'
                    : 'Kebijakan Hujan (< 15 Menit): Free Reschedule (Kuota Dikembalikan Otomatis)'}
                </p>
              </div>
            )}

            {booking.memberConfirmedAt && (
              <p className="text-xs text-[#163D2B] font-medium inline-flex items-center gap-1 mt-1">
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
            <div className="p-2.5 rounded-lg bg-[#EEF4F0] border border-[#BDD3C5] text-xs text-right space-y-2 max-w-xs">
              <p className="text-[#181A18] font-medium">
                Konfirmasi bahwa sesi latihan ini telah berakhir?
              </p>
              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfirmEndOpen(false)}
                  className="px-2.5 py-1 rounded border border-[rgba(24,26,24,0.16)] bg-white text-[#525652] font-medium cursor-pointer"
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
            <span className="text-xs text-[#7C5314] bg-[#FDF8EB] border border-[#E5CFA0] px-2.5 py-1 rounded-md font-medium font-mono tabular-nums">
              Pembatalan ditutup (kurang dari 24 jam sebelum sesi)
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export default BookingCard;
