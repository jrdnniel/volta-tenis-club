import { apiRequest } from '../config/api';

/**
 * Daftar Paket Resmi dari Official Rate Card Volta Tenis Club
 */
export const OFFICIAL_RATE_CARD_PACKAGES = [
  {
    id: 'rc_basecamp_1p_1c_single',
    category: 'basecamp',
    categoryName: 'Coaching Basecamp Volta',
    packageType: 'basecamp',
    allowedCourtTypes: ['basecamp', 'out_basecamp'],
    badge: 'Private 1 on 1',
    name: 'Coaching Basecamp (1 Player 1 Coach - 1 Sesi)',
    price: 285000,
    sessionCount: 1,
    duration: '60 Menit',
    courtNote: 'Basecamp Kosek, Emerald, Karya (Bisa Out Basecamp)',
    courtPolicy: 'Fasilitas di Basecamp Volta sudah termasuk. Bisa juga main di Out Basecamp (biaya lapangan luar ditanggung member).',
    description: 'Pelatihan privat 1-on-1 intensif di Basecamp Volta (atau Out Basecamp sesuai keinginan Anda).',
    features: ['1 Pemain 1 Pelatih', 'Durasi 60 Menit', 'Fasilitas Basecamp Volta Termasuk', 'Bisa Main di Out Basecamp'],
    bgGradient: 'from-[#2A4032] to-[#1C2C22]',
    themeColor: '#2A4032',
  },
  {
    id: 'rc_basecamp_1p_1c_10x',
    category: 'basecamp',
    categoryName: 'Coaching Basecamp Volta',
    packageType: 'basecamp',
    allowedCourtTypes: ['basecamp', 'out_basecamp'],
    badge: 'Paket Hemat 10x',
    name: 'Coaching Basecamp (1 Player 1 Coach - 10 Sesi)',
    price: 2650000,
    sessionCount: 10,
    duration: '10 Sesi @ 60 Menit',
    courtNote: 'Basecamp Kosek, Emerald, Karya (Bisa Out Basecamp)',
    courtPolicy: 'Fasilitas di Basecamp Volta sudah termasuk. Bisa juga main di Out Basecamp (biaya lapangan luar ditanggung member).',
    description: 'Paket 10 sesi privat di Basecamp Volta. Hemat Rp 200.000, masa berlaku 1 tahun.',
    features: ['10 Sesi Privat @ 60 Menit', 'Hemat Rp 200.000', 'Fasilitas Basecamp Volta Termasuk', 'Fleksibel Main di Out Basecamp', 'Masa Berlaku 1 Tahun'],
    popular: true,
    bgGradient: 'from-[#2A4032] to-[#1C2C22]',
    themeColor: '#2A4032',
  },
  {
    id: 'rc_basecamp_2p_1c_single',
    category: 'basecamp',
    categoryName: 'Coaching Basecamp Volta',
    packageType: 'basecamp',
    allowedCourtTypes: ['basecamp', 'out_basecamp'],
    badge: 'Semi-Private 2 Orang',
    name: 'Coaching Basecamp (2 Players 1 Coach - 1 Sesi)',
    price: 350000,
    sessionCount: 1,
    duration: '60 Menit',
    courtNote: 'Basecamp Kosek, Emerald, Karya (Bisa Out Basecamp)',
    courtPolicy: 'Fasilitas di Basecamp Volta sudah termasuk. Bisa juga main di Out Basecamp (biaya lapangan luar ditanggung member).',
    description: 'Sesi latihan semi-privat untuk 2 pemain (teman/pasangan) bersama 1 pelatih di basecamp Volta.',
    features: ['2 Pemain 1 Pelatih', 'Durasi 60 Menit', 'Fasilitas Basecamp Volta Termasuk', 'Drill Taktik & Game Situations'],
    bgGradient: 'from-[#2A4032] to-[#1C2C22]',
    themeColor: '#2A4032',
  },
  {
    id: 'rc_basecamp_2p_1c_10x',
    category: 'basecamp',
    categoryName: 'Coaching Basecamp Volta',
    packageType: 'basecamp',
    allowedCourtTypes: ['basecamp', 'out_basecamp'],
    badge: 'Semi-Private 10x',
    name: 'Coaching Basecamp (2 Players 1 Coach - 10 Sesi)',
    price: 3300000,
    sessionCount: 10,
    duration: '10 Sesi @ 60 Menit',
    courtNote: 'Basecamp Kosek, Emerald, Karya (Bisa Out Basecamp)',
    courtPolicy: 'Fasilitas di Basecamp Volta sudah termasuk. Bisa juga main di Out Basecamp (biaya lapangan luar ditanggung member).',
    description: 'Paket 10 sesi semi-privat 2 pemain di basecamp Volta. Masa berlaku 1 tahun.',
    features: ['10 Sesi @ 60 Menit (2 Pemain)', 'Fasilitas Basecamp Volta Termasuk', 'Fleksibel Main di Out Basecamp', 'Masa Berlaku 1 Tahun'],
    bgGradient: 'from-[#2A4032] to-[#1C2C22]',
    themeColor: '#2A4032',
  },
  {
    id: 'rc_basecamp_3p_2c_single',
    category: 'basecamp',
    categoryName: 'Coaching Basecamp Volta',
    packageType: 'basecamp',
    allowedCourtTypes: ['basecamp', 'out_basecamp'],
    badge: '3 Players 2 Coaches',
    name: 'Coaching Basecamp (3 Players 2 Coaches - 1 Sesi)',
    price: 575000,
    sessionCount: 1,
    duration: '60 Menit',
    courtNote: 'Basecamp Kosek, Emerald, Karya (Bisa Out Basecamp)',
    courtPolicy: 'Fasilitas di Basecamp Volta sudah termasuk. Bisa juga main di Out Basecamp (biaya lapangan luar ditanggung member).',
    description: 'Sesi latihan grup semi-privat 3 pemain didampingi langsung oleh 2 pelatih berlisensi untuk drill intensif dan matchplay.',
    features: ['3 Pemain 2 Pelatih', 'Durasi 60 Menit', 'Fasilitas Basecamp Volta Termasuk', 'Rasio Pelatih & Pemain Optimal (2:3)'],
    bgGradient: 'from-[#2A4032] to-[#1C2C22]',
    themeColor: '#2A4032',
  },
  {
    id: 'rc_basecamp_3p_2c_10x',
    category: 'basecamp',
    categoryName: 'Coaching Basecamp Volta',
    packageType: 'basecamp',
    allowedCourtTypes: ['basecamp', 'out_basecamp'],
    badge: '3 Players 2 Coaches 10x',
    name: 'Coaching Basecamp (3 Players 2 Coaches - 10 Sesi)',
    price: 5550000,
    sessionCount: 10,
    duration: '10 Sesi @ 60 Menit',
    courtNote: 'Basecamp Kosek, Emerald, Karya (Bisa Out Basecamp)',
    courtPolicy: 'Fasilitas di Basecamp Volta sudah termasuk. Bisa juga main di Out Basecamp (biaya lapangan luar ditanggung member).',
    description: 'Paket hemat 10 sesi grup 3 pemain bersama 2 pelatih di Basecamp Volta. Hemat Rp 200.000, masa berlaku 1 tahun.',
    features: ['10 Sesi @ 60 Menit (3 Pemain & 2 Coach)', 'Hemat Rp 200.000', 'Fasilitas Basecamp Volta Termasuk', 'Masa Berlaku 1 Tahun'],
    bgGradient: 'from-[#2A4032] to-[#1C2C22]',
    themeColor: '#2A4032',
  },
  {
    id: 'rc_basecamp_young_coach_single',
    category: 'basecamp',
    categoryName: 'Coaching Basecamp Volta',
    packageType: 'basecamp',
    allowedCourtTypes: ['basecamp', 'out_basecamp'],
    badge: 'Young Coach',
    name: 'Coaching Basecamp with Young Coach (1 Sesi)',
    price: 175000,
    sessionCount: 1,
    duration: '60 Menit',
    courtNote: 'Basecamp Kosek, Emerald, Karya (Bisa Out Basecamp)',
    courtPolicy: 'Fasilitas di Basecamp Volta sudah termasuk. Ramah pemula dan junior.',
    description: 'Sesi latihan bersama young coach berenergi tinggi untuk pemula & junior di Basecamp Volta.',
    features: ['1 Pemain dengan Young Coach', 'Durasi 60 Menit', 'Fasilitas Basecamp Volta Termasuk', 'Fokus Dasar Teknik & Fun Drills'],
    bgGradient: 'from-[#2A4032] to-[#1C2C22]',
    themeColor: '#2A4032',
  },
  {
    id: 'rc_outbasecamp_1p_1c_single',
    category: 'out_basecamp',
    categoryName: 'Coaching Out Basecamp',
    packageType: 'out_basecamp',
    allowedCourtTypes: ['out_basecamp'],
    badge: 'Private Out Basecamp',
    name: 'Coaching Out Basecamp (1 Player 1 Coach - 1 Sesi)',
    price: 250000,
    sessionCount: 1,
    duration: '60 Menit',
    courtNote: 'Khusus Lapangan Pilihan Member (Out Basecamp)',
    courtPolicy: 'Khusus lapangan di luar Basecamp Volta (tidak berlaku di Basecamp). Biaya sewa lapangan ditanggung member.',
    description: 'Pelatihan privat 1-on-1 di lapangan pilihan Anda sendiri di luar Basecamp Volta.',
    features: ['1 Pemain 1 Pelatih', 'Lokasi Pilihan Sendiri (Out Basecamp)', 'Durasi 60 Menit', 'Coach Hadir ke Lapangan Anda', 'Tidak Berlaku di Basecamp Volta'],
    bgGradient: 'from-[#4A2E4B] to-[#301B31]',
    themeColor: '#4A2E4B',
  },
  {
    id: 'rc_outbasecamp_1p_1c_10x',
    category: 'out_basecamp',
    categoryName: 'Coaching Out Basecamp',
    packageType: 'out_basecamp',
    allowedCourtTypes: ['out_basecamp'],
    badge: 'Out Basecamp 10x',
    name: 'Coaching Out Basecamp (1 Player 1 Coach - 10 Sesi)',
    price: 2300000,
    sessionCount: 10,
    duration: '10 Sesi @ 60 Menit',
    courtNote: 'Khusus Lapangan Pilihan Member (Out Basecamp)',
    courtPolicy: 'Khusus lapangan di luar Basecamp Volta (tidak berlaku di Basecamp). Biaya sewa lapangan ditanggung member.',
    description: 'Paket hemat 10 sesi latihan privat di lapangan pilihan Anda. Hemat Rp 200.000, masa berlaku 1 tahun.',
    features: ['10 Sesi Privat @ 60 Menit', 'Hemat Rp 200.000', 'Coach Hadir ke Lapangan Pilihan Anda', 'Masa Berlaku 1 Tahun', 'Tidak Berlaku di Basecamp Volta'],
    popular: true,
    bgGradient: 'from-[#4A2E4B] to-[#301B31]',
    themeColor: '#4A2E4B',
  },
  {
    id: 'rc_outbasecamp_2p_1c_single',
    category: 'out_basecamp',
    categoryName: 'Coaching Out Basecamp',
    packageType: 'out_basecamp',
    allowedCourtTypes: ['out_basecamp'],
    badge: 'Semi-Private Out Basecamp',
    name: 'Coaching Out Basecamp (2 Players 1 Coach - 1 Sesi)',
    price: 300000,
    sessionCount: 1,
    duration: '60 Menit',
    courtNote: 'Khusus Lapangan Pilihan Member (Out Basecamp)',
    courtPolicy: 'Khusus lapangan di luar Basecamp Volta (tidak berlaku di Basecamp). Biaya sewa lapangan ditanggung member.',
    description: 'Sesi latihan semi-privat 2 pemain di lapangan pilihan Anda sendiri di luar basecamp Volta.',
    features: ['2 Pemain 1 Pelatih', 'Durasi 60 Menit', 'Lokasi Pilihan Sendiri', 'Tidak Berlaku di Basecamp Volta'],
    bgGradient: 'from-[#4A2E4B] to-[#301B31]',
    themeColor: '#4A2E4B',
  },
  {
    id: 'rc_outbasecamp_2p_1c_10x',
    category: 'out_basecamp',
    categoryName: 'Coaching Out Basecamp',
    packageType: 'out_basecamp',
    allowedCourtTypes: ['out_basecamp'],
    badge: 'Semi-Private 10x',
    name: 'Coaching Out Basecamp (2 Players 1 Coach - 10 Sesi)',
    price: 2800000,
    sessionCount: 10,
    duration: '10 Sesi @ 60 Menit',
    courtNote: 'Khusus Lapangan Pilihan Member (Out Basecamp)',
    courtPolicy: 'Khusus lapangan di luar Basecamp Volta (tidak berlaku di Basecamp). Biaya sewa lapangan ditanggung member.',
    description: 'Paket 10 sesi semi-privat 2 pemain di lapangan luar basecamp pilihan Anda. Masa berlaku 1 tahun.',
    features: ['10 Sesi @ 60 Menit (2 Pemain)', 'Hemat Rp 200.000', 'Masa Berlaku 1 Tahun', 'Tidak Berlaku di Basecamp Volta'],
    bgGradient: 'from-[#4A2E4B] to-[#301B31]',
    themeColor: '#4A2E4B',
  },
  {
    id: 'rc_outbasecamp_3p_2c_single',
    category: 'out_basecamp',
    categoryName: 'Coaching Out Basecamp',
    packageType: 'out_basecamp',
    allowedCourtTypes: ['out_basecamp'],
    badge: '3 Players 2 Coaches',
    name: 'Coaching Out Basecamp (3 Players 2 Coaches - 1 Sesi)',
    price: 550000,
    sessionCount: 1,
    duration: '60 Menit',
    courtNote: 'Khusus Lapangan Pilihan Member (Out Basecamp)',
    courtPolicy: 'Khusus lapangan di luar Basecamp Volta (tidak berlaku di Basecamp). Biaya sewa lapangan ditanggung member.',
    description: 'Sesi latihan grup 3 pemain didampingi 2 coach resmi di lapangan pilihan Anda sendiri.',
    features: ['3 Pemain 2 Pelatih', 'Durasi 60 Menit', '2 Coach Hadir ke Lapangan Pilihan Anda', 'Tidak Berlaku di Basecamp Volta'],
    bgGradient: 'from-[#4A2E4B] to-[#301B31]',
    themeColor: '#4A2E4B',
  },
  {
    id: 'rc_outbasecamp_3p_2c_10x',
    category: 'out_basecamp',
    categoryName: 'Coaching Out Basecamp',
    packageType: 'out_basecamp',
    allowedCourtTypes: ['out_basecamp'],
    badge: '3 Players 2 Coaches 10x',
    name: 'Coaching Out Basecamp (3 Players 2 Coaches - 10 Sesi)',
    price: 5300000,
    sessionCount: 10,
    duration: '10 Sesi @ 60 Menit',
    courtNote: 'Khusus Lapangan Pilihan Member (Out Basecamp)',
    courtPolicy: 'Khusus lapangan di luar Basecamp Volta (tidak berlaku di Basecamp). Biaya sewa lapangan ditanggung member.',
    description: 'Paket 10 sesi grup 3 pemain bersama 2 pelatih di lapangan pilihan Anda di luar basecamp. Hemat Rp 200.000, masa berlaku 1 tahun.',
    features: ['10 Sesi @ 60 Menit (3 Pemain & 2 Coach)', 'Hemat Rp 200.000', '2 Coach Hadir ke Lapangan Pilihan Anda', 'Masa Berlaku 1 Tahun', 'Tidak Berlaku di Basecamp Volta'],
    bgGradient: 'from-[#4A2E4B] to-[#301B31]',
    themeColor: '#4A2E4B',
  },
  {
    id: 'rc_outbasecamp_young_coach_single',
    category: 'out_basecamp',
    categoryName: 'Coaching Out Basecamp',
    packageType: 'out_basecamp',
    allowedCourtTypes: ['out_basecamp'],
    badge: 'Young Coach Out Base',
    name: 'Coaching Out Basecamp with Young Coach (1 Sesi)',
    price: 175000,
    sessionCount: 1,
    duration: '60 Menit',
    courtNote: 'Khusus Lapangan Pilihan Member (Out Basecamp)',
    courtPolicy: 'Khusus lapangan di luar Basecamp Volta. Biaya sewa lapangan ditanggung member.',
    description: 'Sesi latihan bersama young coach berenergi tinggi untuk pemula & junior di lapangan pilihan Anda.',
    features: ['1 Pemain dengan Young Coach', 'Durasi 60 Menit', 'Lokasi Pilihan Sendiri', 'Fokus Dasar Teknik & Fun Drills', 'Tidak Berlaku di Basecamp Volta'],
    bgGradient: 'from-[#4A2E4B] to-[#301B31]',
    themeColor: '#4A2E4B',
  },
  {
    id: 'rc_outbasecamp_young_coach_10x',
    category: 'out_basecamp',
    categoryName: 'Coaching Out Basecamp',
    packageType: 'out_basecamp',
    allowedCourtTypes: ['out_basecamp'],
    badge: 'Young Coach 10x',
    name: 'Coaching Out Basecamp with Young Coach (10 Sesi)',
    price: 1500000,
    sessionCount: 10,
    duration: '10 Sesi @ 60 Menit',
    courtNote: 'Khusus Lapangan Pilihan Member (Out Basecamp)',
    courtPolicy: 'Khusus lapangan di luar Basecamp Volta. Biaya sewa lapangan ditanggung member.',
    description: 'Paket 10 sesi bersama young coach di lapangan pilihan Anda. Sangat terjangkau untuk pemula.',
    features: ['10 Sesi @ 60 Menit', 'Hemat Rp 250.000', 'Masa Berlaku 1 Tahun', 'Tidak Berlaku di Basecamp Volta'],
    bgGradient: 'from-[#4A2E4B] to-[#301B31]',
    themeColor: '#4A2E4B',
  },
  {
    id: 'rc_junior_group',
    category: 'junior',
    categoryName: 'Junior Class Volta',
    packageType: 'junior_group',
    allowedCourtTypes: ['basecamp', 'out_basecamp'],
    badge: 'Junior Group (Non-Private)',
    name: 'Junior Class with Coach Volta (Non-Private)',
    price: 200000,
    sessionCount: 1,
    duration: '120 Menit (08:00 - 10:00 WIB)',
    targetAge: 'Usia Mulai 5 - 6+ Tahun',
    maxSlots: 13,
    courtNote: 'The Racket Club (TRC) & Basecamp Polonia Kosek',
    coachPolicy: 'Pelatih ditentukan langsung oleh Admin Volta (member tidak dapat memilih pelatih).',
    courtPolicy: 'Kelas kelompok junior di hari Minggu pukul 08:00 - 10:00 pagi di TRC / Basecamp Polonia Kosek. Maksimal 13 anak per sesi. Pelatih ditentukan oleh Admin Volta.',
    description: 'Kelas tenis kelompok bersama coach Volta khusus anak-anak (mulai 5/6 tahun) setiap hari Minggu jam 08:00 - 10:00 pagi di TRC & Basecamp Kosek. Pelatih ditentukan langsung oleh Admin Volta (member tidak memilih pelatih). Kuota maks. 13 anak, fokus motorik, teknik dasar, dan fun drills.',
    features: ['Usia Mulai 5 / 6 Tahun', 'Pelatih Ditentukan oleh Admin Volta (Non-Private)', 'Setiap Hari Minggu (08:00 - 10:00 Pagi)', 'Durasi 120 Menit (2 Jam Penuh)', 'Kuota Maksimal 13 Slot Junior', 'Lokasi: The Racket Club (TRC) & Basecamp Kosek', 'Tarif Rp 200.000 / anak / sesi'],
    bgGradient: 'from-[#0369A1] to-[#0C4A6E]',
    themeColor: '#0369A1',
  },
  {
    id: 'rc_junior_private',
    category: 'junior',
    categoryName: 'Junior Class Volta',
    packageType: 'junior_private',
    allowedCourtTypes: ['basecamp', 'out_basecamp'],
    badge: 'Junior Private 1-on-1',
    name: 'Junior Class with Coach Volta Private (1 on 1)',
    price: 250000,
    sessionCount: 1,
    duration: '60 Menit',
    targetAge: 'Usia Mulai 5 - 6+ Tahun',
    courtNote: 'Bebas Pilih: In Basecamp & Out Basecamp',
    coachPolicy: 'Member bebas memilih pelatih resmi Volta yang diinginkan.',
    courtPolicy: 'Jadwal fleksibel dari Senin sampai Minggu sesuai keinginan member. Bebas memilih pelatih dan lapangan In Basecamp Volta maupun Out Basecamp.',
    description: 'Kelas privat 1-on-1 intensif untuk junior bersama coach Volta. Member bebas memilih pelatih resmi yang diinginkan. Jadwal fleksibel Senin-Minggu dan lapangan bebas dipilih di In Basecamp maupun Out Basecamp.',
    features: ['Usia Mulai 5 / 6 Tahun', 'Bebas Memilih Pelatih Resmi Volta', 'Privat 1 on 1 Intensif (60 Menit)', 'Jadwal Fleksibel: Senin s/d Minggu', 'Bebas Pilih Lapangan (In Basecamp & Out Basecamp)', 'Pendampingan & Kurikulum Biomekanika Anak', 'Tarif Rp 250.000 / anak / sesi'],
    bgGradient: 'from-[#0D9488] to-[#115E59]',
    themeColor: '#0D9488',
  },
  {
    id: 'rc_headcoach_1p_1c_single',
    category: 'head_coach',
    categoryName: 'Head Coach Abdi (Profesional)',
    packageType: 'head_coach_private',
    allowedCourtTypes: ['member_court'],
    badge: 'Head Coach 1-on-1',
    name: 'Head Coach Abdi (1 Person 1 Coach - 1 Sesi)',
    price: 350000,
    sessionCount: 1,
    duration: '60 Menit',
    courtNote: 'Lapangan ditentukan sendiri oleh member',
    courtPolicy: 'Member bebas menentukan lapangan sendiri yang ingin dimainkan (contoh: The Racket Club atau lapangan pilihan Anda). Fee included: bola tenis, raket, dan ballboy.',
    coachPolicy: 'Dilatih langsung oleh Coach Abdi (Head Coach Volta Tennis Club).',
    description: 'Sesi latihan privat 1-on-1 intensif bersama Head Coach Abdi. Member menentukan sendiri lapangan yang ingin dimainkan. Fee sudah termasuk bola tenis, raket, dan ballboy.',
    features: ['1 Pemain bersama Head Coach Abdi', 'Durasi 60 Menit (Fullcourt)', 'Member Menentukan Lapangan Sendiri', 'Termasuk: Bola Tenis, Raket & Ballboy', 'Masa Berlaku 1 Tahun'],
    bgGradient: 'from-[#193229] to-[#0E1F19]',
    themeColor: '#193229',
  },
  {
    id: 'rc_headcoach_1p_1c_10x',
    category: 'head_coach',
    categoryName: 'Head Coach Abdi (Profesional)',
    packageType: 'head_coach_private',
    allowedCourtTypes: ['member_court'],
    badge: 'Head Coach 10 Sesi',
    name: 'Head Coach Abdi (1 Person 1 Coach - 10 Sesi)',
    price: 3250000,
    sessionCount: 10,
    duration: '10 Sesi @ 60 Menit',
    courtNote: 'Lapangan ditentukan sendiri oleh member',
    courtPolicy: 'Member bebas menentukan lapangan sendiri yang ingin dimainkan. Fee included: bola tenis, raket, dan ballboy.',
    coachPolicy: 'Dilatih langsung oleh Coach Abdi (Head Coach Volta Tennis Club).',
    description: 'Paket 10 sesi privat bersama Head Coach Abdi. Hemat Rp 250.000. Member menentukan sendiri lapangan yang ingin dimainkan. Termasuk bola, raket, dan ballboy.',
    features: ['10 Sesi Privat bersama Head Coach Abdi', 'Hemat Rp 250.000', 'Member Menentukan Lapangan Sendiri', 'Termasuk: Bola Tenis, Raket & Ballboy', 'Masa Berlaku 1 Tahun'],
    popular: true,
    bgGradient: 'from-[#193229] to-[#0E1F19]',
    themeColor: '#193229',
  },
  {
    id: 'rc_headcoach_1p_1c_30x',
    category: 'head_coach',
    categoryName: 'Head Coach Abdi (Profesional)',
    packageType: 'head_coach_private',
    allowedCourtTypes: ['member_court'],
    badge: 'Head Coach 30 Sesi',
    name: 'Head Coach Abdi (1 Person 1 Coach - 30 Sesi)',
    price: 9000000,
    sessionCount: 30,
    duration: '30 Sesi @ 60 Menit',
    courtNote: 'Lapangan ditentukan sendiri oleh member',
    courtPolicy: 'Member bebas menentukan lapangan sendiri yang ingin dimainkan. Fee included: bola tenis, raket, dan ballboy.',
    coachPolicy: 'Dilatih langsung oleh Coach Abdi (Head Coach Volta Tennis Club).',
    description: 'Paket komprehensif 30 sesi pembinaan intensif bersama Head Coach Abdi. Hemat Rp 1.500.000, masa berlaku 1 tahun.',
    features: ['30 Sesi Intensif bersama Head Coach Abdi', 'Hemat Rp 1.500.000', 'Member Menentukan Lapangan Sendiri', 'Termasuk: Bola Tenis, Raket & Ballboy', 'Masa Berlaku 1 Tahun'],
    bgGradient: 'from-[#193229] to-[#0E1F19]',
    themeColor: '#193229',
  },
  {
    id: 'rc_headcoach_2p_1c_single',
    category: 'head_coach',
    categoryName: 'Head Coach Abdi (Profesional)',
    packageType: 'head_coach_private',
    allowedCourtTypes: ['member_court'],
    badge: 'Head Coach Semi-Private',
    name: 'Head Coach Abdi (2 Persons 1 Coach - 1 Sesi)',
    price: 400000,
    sessionCount: 1,
    duration: '60 Menit',
    courtNote: 'Lapangan ditentukan sendiri oleh member',
    courtPolicy: 'Member bebas menentukan lapangan sendiri yang ingin dimainkan. Fee included: bola tenis, raket, dan ballboy.',
    coachPolicy: 'Dilatih langsung oleh Coach Abdi (Head Coach Volta Tennis Club).',
    description: 'Sesi latihan semi-privat 2 pemain didampingi langsung oleh Head Coach Abdi. Lapangan ditentukan sendiri oleh member.',
    features: ['2 Pemain bersama Head Coach Abdi', 'Durasi 60 Menit (Fullcourt)', 'Member Menentukan Lapangan Sendiri', 'Termasuk: Bola Tenis, Raket & Ballboy'],
    bgGradient: 'from-[#193229] to-[#0E1F19]',
    themeColor: '#193229',
  },
  {
    id: 'rc_headcoach_2p_1c_10x',
    category: 'head_coach',
    categoryName: 'Head Coach Abdi (Profesional)',
    packageType: 'head_coach_private',
    allowedCourtTypes: ['member_court'],
    badge: 'Head Coach Semi-Private 10x',
    name: 'Head Coach Abdi (2 Persons 1 Coach - 10 Sesi)',
    price: 3750000,
    sessionCount: 10,
    duration: '10 Sesi @ 60 Menit',
    courtNote: 'Lapangan ditentukan sendiri oleh member',
    courtPolicy: 'Member bebas menentukan lapangan sendiri yang ingin dimainkan. Fee included: bola tenis, raket, dan ballboy.',
    coachPolicy: 'Dilatih langsung oleh Coach Abdi (Head Coach Volta Tennis Club).',
    description: 'Paket hemat 10 sesi semi-privat 2 pemain bersama Head Coach Abdi. Hemat Rp 250.000.',
    features: ['10 Sesi Semi-Privat (2 Pemain)', 'Hemat Rp 250.000', 'Member Menentukan Lapangan Sendiri', 'Termasuk: Bola Tenis, Raket & Ballboy', 'Masa Berlaku 1 Tahun'],
    bgGradient: 'from-[#193229] to-[#0E1F19]',
    themeColor: '#193229',
  },
  {
    id: 'rc_headcoach_2p_1c_30x',
    category: 'head_coach',
    categoryName: 'Head Coach Abdi (Profesional)',
    packageType: 'head_coach_private',
    allowedCourtTypes: ['member_court'],
    badge: 'Head Coach Semi-Private 30x',
    name: 'Head Coach Abdi (2 Persons 1 Coach - 30 Sesi)',
    price: 10500000,
    sessionCount: 30,
    duration: '30 Sesi @ 60 Menit',
    courtNote: 'Lapangan ditentukan sendiri oleh member',
    courtPolicy: 'Member bebas menentukan lapangan sendiri yang ingin dimainkan. Fee included: bola tenis, raket, dan ballboy.',
    coachPolicy: 'Dilatih langsung oleh Coach Abdi (Head Coach Volta Tennis Club).',
    description: 'Paket 30 sesi semi-privat 2 pemain bersama Head Coach Abdi. Hemat Rp 1.500.000.',
    features: ['30 Sesi Semi-Privat (2 Pemain)', 'Hemat Rp 1.500.000', 'Member Menentukan Lapangan Sendiri', 'Termasuk: Bola Tenis, Raket & Ballboy', 'Masa Berlaku 1 Tahun'],
    bgGradient: 'from-[#193229] to-[#0E1F19]',
    themeColor: '#193229',
  },
  {
    id: 'rc_headcoach_junior_perf',
    category: 'head_coach',
    categoryName: 'Head Coach Abdi (Profesional)',
    packageType: 'head_coach_perf',
    allowedCourtTypes: ['basecamp'],
    badge: 'Junior Performance Class',
    name: 'Head Coach Abdi - Junior Performance Class (1 Sesi)',
    price: 225000,
    sessionCount: 1,
    duration: '120 Menit (Senin & Jumat 17.00–19.00 WIB)',
    courtNote: 'Khusus In Basecamp (Kosek Polonia)',
    courtPolicy: 'Khusus kelas Junior Performance dilaksanakan di In Basecamp Volta (Kosek Polonia) setiap Senin & Jumat 17.00–19.00 WIB. Sudah termasuk bola, lapangan basecamp, dan asisten pelatih.',
    coachPolicy: 'Dipimpin langsung oleh Head Coach Abdi.',
    description: 'Kelas performa junior usia dini bersama Head Coach Abdi khusus di In Basecamp Kosek Polonia. Sudah termasuk bola, lapangan basecamp, dan asisten pelatih.',
    features: ['Khusus di In Basecamp (Kosek Polonia)', 'Setiap Senin & Jumat 17.00–19.00 WIB', 'Termasuk: Bola, Lapangan Basecamp & Asisten Pelatih', 'Bimbingan Langsung Head Coach Abdi', 'Tarif Rp 225.000 / sesi'],
    bgGradient: 'from-[#193229] to-[#0E1F19]',
    themeColor: '#193229',
  },
  {
    id: 'rc_headcoach_senior_perf',
    category: 'head_coach',
    categoryName: 'Head Coach Abdi (Profesional)',
    packageType: 'head_coach_perf',
    allowedCourtTypes: ['basecamp'],
    badge: 'Senior Performance Class',
    name: 'Head Coach Abdi - Senior Performance Class (1 Sesi)',
    price: 300000,
    sessionCount: 1,
    duration: '120 Menit (Senin & Jumat 17.00–19.00 WIB)',
    courtNote: 'Khusus In Basecamp (Kosek Polonia)',
    courtPolicy: 'Khusus kelas Senior Performance dilaksanakan di In Basecamp Volta (Kosek Polonia) setiap Senin & Jumat 17.00–19.00 WIB. Sudah termasuk bola, lapangan basecamp, dan asisten pelatih.',
    coachPolicy: 'Dipimpin langsung oleh Head Coach Abdi.',
    description: 'Kelas performa senior / atlet bersama Head Coach Abdi khusus di In Basecamp Kosek Polonia untuk persiapan turnamen dan peningkatan taktik match.',
    features: ['Khusus di In Basecamp (Kosek Polonia)', 'Setiap Senin & Jumat 17.00–19.00 WIB', 'Termasuk: Bola, Lapangan Basecamp & Asisten Pelatih', 'Bimbingan Langsung Head Coach Abdi', 'Tarif Rp 300.000 / sesi'],
    bgGradient: 'from-[#193229] to-[#0E1F19]',
    themeColor: '#193229',
  },
];

export const HEAD_COACH_ABDI_PROFILE = {
  name: 'Abdi',
  displayName: 'Coach Abdi',
  title: 'Head Coach at Volta Tennis Club',
  photoUrl: '/images/ratecard-headcoach.jpg',
  bio: 'Head Coach resmi Volta Tennis Club dengan segudang prestasi kejuaraan tenis nasional dan daerah.',
  achievements: [
    'Juara Ganda Putra Selekda PON Sumut',
    'Peringkat #53 Tunggal Putra Indonesia',
    'Eks Peringkat #27 Ganda Putra Indonesia',
    'Emas POPWIL I Sumatera',
    'Emas Turnament Segitiga Emas ID MY TH 2014',
  ],
  courtFlexibility: 'Member bebas menentukan lapangan mana untuk bermain (In Basecamp Volta maupun Out Basecamp / The Racket Club).',
  feeIncluded: ['Tennis Ball', 'Racket', 'Ballboy'],
  validity: '1 Tahun setelah pembelian',
};

export const uploadPaymentProof = async (file) => {
  const formData = new FormData();
  formData.append('proof', file);
  return await apiRequest('/api/member-packages/upload-proof', {
    method: 'POST',
    body: formData,
  });
};

export const purchaseMemberPackage = async (orderData) => {
  const data = await apiRequest('/api/member-packages', {
    method: 'POST',
    body: JSON.stringify(orderData),
  });
  return data.id;
};

export const purchaseMemberPackageDetailed = async (orderData) => {
  return await apiRequest('/api/member-packages', {
    method: 'POST',
    body: JSON.stringify(orderData),
  });
};

export const reuploadPackageProof = async (packageDocId, { proofUrl, notes = '' }) => {
  if (!packageDocId) throw new Error('ID paket tidak valid');
  return await apiRequest(`/api/member-packages/${encodeURIComponent(packageDocId)}/reupload-proof`, {
    method: 'POST',
    body: JSON.stringify({ proofUrl, notes }),
  });
};

export const getMemberPendingPackages = async (userId) => {
  if (!userId) return [];
  try {
    return await apiRequest('/api/member-packages/my?status=pending_admin');
  } catch (error) {
    console.error('Error fetching member pending packages:', error);
    return [];
  }
};

export const getMemberActivePackages = async (userId) => {
  if (!userId) return [];
  try {
    return await apiRequest('/api/member-packages/my?status=active');
  } catch (error) {
    console.error('Error fetching member active packages:', error);
    return [];
  }
};

export const getAllPendingPackageOrders = async () => {
  try {
    return await apiRequest('/api/member-packages?status=pending_admin');
  } catch (error) {
    console.error('Error fetching pending package orders for admin:', error);
    return [];
  }
};

export const getAllPackageOrders = async () => {
  try {
    return await apiRequest('/api/member-packages');
  } catch (error) {
    console.error('Error fetching all package orders for admin:', error);
    return [];
  }
};

export const simulateInstantPackagePayment = async (packageDocId) => {
  if (!packageDocId) throw new Error('ID paket tidak valid');
  await apiRequest(`/api/member-packages/${encodeURIComponent(packageDocId)}/simulate-payment`, {
    method: 'POST',
  });
};

export const confirmPackagePaymentByAdmin = async (packageDocId) => {
  if (!packageDocId) throw new Error('ID paket tidak valid');
  return await apiRequest(`/api/member-packages/${encodeURIComponent(packageDocId)}/confirm`, {
    method: 'POST',
  });
};

export const rejectPackageOrderByAdmin = async (packageDocId, reason = '') => {
  if (!packageDocId) throw new Error('ID paket tidak valid');
  await apiRequest(`/api/member-packages/${encodeURIComponent(packageDocId)}/reject`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
};

export const usePackageSession = async (packageDocId) => {
  if (!packageDocId) return;
  await apiRequest(`/api/member-packages/${encodeURIComponent(packageDocId)}/use-session`, {
    method: 'POST',
  });
};

export const updatePackageRemainingSessions = async (packageDocId, newRemaining, reason = '') => {
  if (!packageDocId) throw new Error('ID paket tidak valid');
  return await apiRequest(`/api/member-packages/${encodeURIComponent(packageDocId)}/remaining-sessions`, {
    method: 'PATCH',
    body: JSON.stringify({ remainingSessions: newRemaining, reason }),
  });
};

export const sendPackageExpiringReminder = async ({
  packageId,
  memberUid,
  memberName = 'Member',
  packageName = 'Paket Pelatihan',
  coachName = 'Pelatih',
  remainingSessions = 1,
  totalSessions = 1,
}) => {
  if (!packageId) throw new Error('ID paket tidak valid');
  return await apiRequest(`/api/member-packages/${encodeURIComponent(packageId)}/reminder`, {
    method: 'POST',
    body: JSON.stringify({
      memberUid,
      memberName,
      packageName,
      coachName,
      remainingSessions,
      totalSessions,
    }),
  });
};
