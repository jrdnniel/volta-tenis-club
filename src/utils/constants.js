export const ROLES = {
  ADMIN: 'admin',
  COACH: 'coach',
  MEMBER: 'member',
};

export const BOOKING_STATUS = {
  CONFIRMED: 'confirmed',
  COMPLETED_BY_COACH: 'completed_by_coach',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
  HALF_SESSION: 'half_rain',
  RAIN_RESCHEDULE: 'free_rain',
};

export const RAIN_CONDITIONS = {
  FULL: 'full',
  HALF_RAIN: 'half_rain',
  FREE_RAIN: 'free_rain',
};

export const PAYMENT_STATUS_LABELS = {
  PENDING: 'Menunggu Verifikasi',
  APPROVED: 'Pembayaran Berhasil',
  REJECTED: 'Tidak Valid',
};

export const DUES_STATUS = {
  PAID: 'paid',
  UNPAID: 'unpaid',
  PARTIAL: 'partial',
};

export const PAYMENT_METHODS = {
  TRANSFER: 'transfer',
  CASH: 'cash',
  EWALLET: 'e-wallet',
};

export const VERIFICATION_STATUS = {
  PENDING: 'pending',
  VERIFIED: 'verified',
  REJECTED: 'rejected',
};

export const MEMBERSHIP_TYPES = {
  BASIC: 'basic',
  PREMIUM: 'premium',
  VIP: 'vip',
};

export const TIME_SLOTS = [
  '06:00', '06:30', '07:00', '07:30', '08:00', '08:30',
  '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
  '12:00', '12:30', '13:00', '13:30', '14:00', '14:30',
  '15:00', '15:30', '16:00', '16:30', '17:00', '17:30',
  '18:00', '18:30', '19:00', '19:30', '20:00', '20:30',
  '21:00', '21:30',
];

export const DAYS_OF_WEEK = [
  'Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu',
];

export const COURT_SURFACES = {
  HARD: 'hard',
  CLAY: 'clay',
  GRASS: 'grass',
};
