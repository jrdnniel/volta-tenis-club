import { DUES_STATUS, BOOKING_STATUS, VERIFICATION_STATUS } from '../../utils/constants';

const statusConfig = {
  // Dues
  [DUES_STATUS.PAID]: {
    label: 'Lunas',
    color: 'bg-[#EEF4F0] text-[#163D2B] border border-[#163D2B]/20',
  },
  [DUES_STATUS.UNPAID]: {
    label: 'Belum bayar',
    color: 'bg-[#FEF2F2] text-[#B91C1C] border border-[#DC2626]/20',
  },
  [DUES_STATUS.PARTIAL]: {
    label: 'Sebagian',
    color: 'bg-[#FFFBEB] text-[#92400E] border border-[#D97706]/25',
  },
  // Booking / Sesi Latihan
  [BOOKING_STATUS.CONFIRMED]: {
    label: 'Belum selesai',
    color: 'bg-[#FFFBEB] text-[#92400E] border border-[#D97706]/25',
  },
  [BOOKING_STATUS.COMPLETED_BY_COACH]: {
    label: 'Selesai (konfirmasi coach)',
    color: 'bg-[#F0F7FF] text-[#075985] border border-[#0369A1]/20',
  },
  [BOOKING_STATUS.COMPLETED]: {
    label: 'Selesai',
    color: 'bg-[#EEF4F0] text-[#163D2B] border border-[#163D2B]/20',
  },
  [BOOKING_STATUS.CANCELLED]: {
    label: 'Dibatalkan',
    color: 'bg-[#FEF2F2] text-[#B91C1C] border border-[#DC2626]/20',
  },
  reported_rain: {
    label: 'Dilaporkan hujan',
    color: 'bg-[#F0F7FF] text-[#075985] border border-[#0369A1]/20',
  },
  half_rain: {
    label: 'Hujan 15–30 menit',
    color: 'bg-[#FFFBEB] text-[#92400E] border border-[#D97706]/25',
  },
  free_rain: {
    label: 'Free reschedule (hujan)',
    color: 'bg-[#F4F2EC] text-[#3D423D] border border-[rgba(24,26,24,0.14)]',
  },
  // Verification & Payment
  [VERIFICATION_STATUS.PENDING]: {
    label: 'Menunggu',
    color: 'bg-[#FFFBEB] text-[#92400E] border border-[#D97706]/25',
  },
  [VERIFICATION_STATUS.VERIFIED]: {
    label: 'Terverifikasi',
    color: 'bg-[#EEF4F0] text-[#163D2B] border border-[#163D2B]/20',
  },
  [VERIFICATION_STATUS.REJECTED]: {
    label: 'Ditolak',
    color: 'bg-[#FEF2F2] text-[#B91C1C] border border-[#DC2626]/20',
  },
  pending_confirmation: {
    label: 'Menunggu verifikasi',
    color: 'bg-[#FFFBEB] text-[#92400E] border border-[#D97706]/25',
  },
  'Menunggu Verifikasi': {
    label: 'Menunggu verifikasi',
    color: 'bg-[#FFFBEB] text-[#92400E] border border-[#D97706]/25',
  },
  'Pembayaran Berhasil': {
    label: 'Pembayaran berhasil',
    color: 'bg-[#EEF4F0] text-[#163D2B] border border-[#163D2B]/20',
  },
  'Tidak Valid': {
    label: 'Tidak valid',
    color: 'bg-[#FEF2F2] text-[#B91C1C] border border-[#DC2626]/20',
  },
};

const StatusChip = ({ status, className = '' }) => {
  const config = statusConfig[status] || {
    label: status,
    color: 'bg-[#F0EEE8] text-[#525652] border border-[rgba(24,26,24,0.1)]',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium ${config.color} ${className}`}
    >
      {config.label}
    </span>
  );
};

export default StatusChip;
