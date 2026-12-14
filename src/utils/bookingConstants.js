// Konstanta & helper murni untuk halaman BookingPage

export const VA_BANKS = [
  {
    id: 'BCA',
    name: 'BCA Virtual Account',
    shortName: 'BCA',
    prefix: '8277',
    badgeBg: 'bg-blue-50 text-blue-700 border-blue-200',
    accentColor: '#0060AF',
    mBankingSteps: [
      'Buka aplikasi BCA Mobile / myBCA, lalu pilih menu m-Transfer.',
      'Pilih opsi BCA Virtual Account.',
      'Masukkan nomor Virtual Account yang tertera di atas.',
      'Pastikan nama tujuan transfer adalah VOLTA TENIS dan nominal pembayaran sesuai.',
      'Masukkan PIN m-BCA Anda untuk menyelesaikan pembayaran.',
    ],
    atmSteps: [
      'Masukkan kartu ATM BCA dan PIN Anda.',
      'Pilih Transaksi Lainnya > Transfer > Ke Rek BCA Virtual Account.',
      'Ketik nomor Virtual Account, periksa rincian tagihan, lalu pilih Ya / Benar.',
    ],
  },
  {
    id: 'Mandiri',
    name: 'Mandiri Virtual Account',
    shortName: 'Mandiri',
    prefix: '8870',
    badgeBg: 'bg-amber-50 text-amber-900 border-amber-200',
    accentColor: '#003366',
    mBankingSteps: [
      "Buka aplikasi Livin' by Mandiri, lalu pilih menu Bayar / Transfer.",
      'Pilih Pembayaran Baru > Multipayment / Virtual Account.',
      'Masukkan kode penyedia jasa Volta Tenis dan nomor VA di atas.',
      "Konfirmasi detail tagihan, lalu masukkan PIN Livin' Anda.",
    ],
    atmSteps: [
      'Masukkan kartu ATM Mandiri dan PIN Anda.',
      'Pilih menu Bayar / Beli > Multipayment.',
      'Masukkan nomor Virtual Account di atas, periksa nama & nominal, lalu selesaikan transaksi.',
    ],
  },
  {
    id: 'BNI',
    name: 'BNI Virtual Account',
    shortName: 'BNI',
    prefix: '9881',
    badgeBg: 'bg-teal-50 text-teal-800 border-teal-200',
    accentColor: '#006666',
    mBankingSteps: [
      'Buka aplikasi BNI Mobile Banking, pilih menu Transfer.',
      'Pilih opsi Virtual Account Billing.',
      'Masukkan nomor Virtual Account yang tertera di atas.',
      'Periksa informasi tagihan pada layar konfirmasi, lalu masukkan Password Transaksi.',
    ],
    atmSteps: [
      'Masukkan kartu ATM BNI dan PIN Anda.',
      'Pilih Menu Lainnya > Transfer > Virtual Account Billing.',
      'Masukkan nomor VA di atas, lalu konfirmasi pembayaran.',
    ],
  },
  {
    id: 'BRI',
    name: 'BRI Virtual Account (BRIVA)',
    shortName: 'BRI (BRIVA)',
    prefix: '1280',
    badgeBg: 'bg-sky-50 text-sky-800 border-sky-200',
    accentColor: '#00529C',
    mBankingSteps: [
      'Buka aplikasi BRImo, pilih menu Pembayaran / BRIVA.',
      'Pilih Pembayaran Baru, lalu masukkan nomor Virtual Account di atas.',
      'Konfirmasi rincian tagihan paket Volta Tenis Club.',
      'Masukkan PIN BRImo Anda untuk memverifikasi pembayaran.',
    ],
    atmSteps: [
      'Masukkan kartu ATM BRI dan PIN Anda.',
      'Pilih menu Transaksi Lain > Pembayaran > Lainnya > BRIVA.',
      'Masukkan nomor BRIVA, cek nominal pembayaran, lalu tekan Ya.',
    ],
  },
].filter((bank) => bank.id === 'BCA');

export const OUT_BASECAMP_COURT_OPTIONS = [
  'Sempurna Tennis Center (STC)',
  'The Racket Club',
  'Kin Urban Ground Tennis Kemuning',
  'The Khourt (CBD Polonia)',
  'Redcourt Tennis Clay Court',
  'Bumi Asri Tennis Court',
  'MR Court Tennis (MR Tennis Club)',
  'Terminal Sport Center (Terminal Futsal)',
  'Tennis and Padel Plush Premier Medan',
  'Lapangan Tenis Lanud Soewondo',
  'Lapangan Tennis Telkom Jl. Monginsidi',
  'Lapangan Tenis USU',
  'Lapangan Tenis Stadion Kebun Bunga',
  'Lapangan Tenis Jasdam I/BB',
  'Lapangan Tenis Pelindo (Krakatau Ujung)',
  'Lapangan Tenis Polda Sumut',
  'Lapangan Tenis Pertamina',
  'Lapangan Tenis Bea Cukai Medan',
  'Lapangan Tenis Bank Indonesia Sumut',
];

export const AUTO_ADMIN_COACH = {
  id: 'auto_by_admin',
  uid: 'auto_by_admin',
  displayName: 'Ditentukan oleh Admin Volta',
  specialty: 'Rekomendasi Pelatih Terbaik Klub',
  bio: 'Pilihan tepat untuk member baru atau paket 1 sesi yang belum mengetahui pelatih yang cocok. Manajemen Volta akan memilihkan pelatih berlisensi paling sesuai untuk Anda.',
  photoURL: null,
  isAutoAdmin: true,
};

export const HEAD_COACH_ABDI_DEFAULT = {
  id: 'coach_abdi_head',
  uid: 'coach_abdi_head',
  name: 'Coach Abdi',
  displayName: 'Coach Abdi (Head Coach)',
  role: 'head_coach',
  title: 'Head Coach at Volta Tennis Club',
  photoUrl: '/images/ratecard-headcoach.jpg',
  specialization: 'Profesional & Prestasi (PON, POPWIL, Tunggal & Ganda Putra)',
  isHeadCoach: true,
};

export const DEFAULT_KOSEK_COURT = {
  id: 'kosek_1',
  name: 'Lapangan Kosek - Court 1',
  location: 'Kosek Polonia',
  environment: 'outdoor',
  isIndoor: false,
};

export const isSlotWithinBookingWindow = (bookingDate, slot, now) => {
  const slotStartDate = new Date(`${bookingDate}T${slot}:00`);
  return (
    !Number.isNaN(slotStartDate.getTime()) &&
    slotStartDate.getTime() - now >= 5 * 60 * 60 * 1000
  );
};

export const generateVaNumberForBank = (bankId, userId) => {
  const bank = VA_BANKS.find((b) => b.id === bankId) || VA_BANKS[0];
  const cleanUid = (userId || 'user123').replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase();
  let numericHash = 0;
  for (let i = 0; i < cleanUid.length; i++) {
    numericHash = (numericHash * 31 + cleanUid.charCodeAt(i)) % 1000000;
  }
  const userPart = String(numericHash).padStart(6, '0');
  return `${bank.prefix}88${userPart}99`;
};
