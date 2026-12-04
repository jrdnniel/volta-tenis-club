import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  OFFICIAL_RATE_CARD_PACKAGES,
  purchaseMemberPackageDetailed,
  uploadPaymentProof,
  getMemberActivePackages,
  getMemberPendingPackages,
  usePackageSession,
  simulateInstantPackagePayment,
} from '../../services/memberPackageService';
import { getActivePackages } from '../../services/packageService';
import { getAllCoaches } from '../../services/memberService';
import { getCoachSchedule } from '../../services/coachService';
import { resolveAssetUrl } from '../../config/api';
import { createBooking, getBookingsByDate } from '../../services/bookingService';
import {
  VOLTA_BASECAMP_LOCATIONS,
  ALL_BASECAMP_COURTS,
  getBasecampScheduleForDate,
  BASECAMP_SCHEDULE_CONFIG,
  fetchBasecampScheduleConfig,
} from '../../services/courtService';
import { createNotification } from '../../services/notificationService';
import { TIME_SLOTS, BOOKING_STATUS } from '../../utils/constants';
import { isTimeOverlap } from '../../utils/validators';
import { formatCurrency, formatDate } from '../../utils/formatters';
import Spinner from '../../components/common/Spinner';
import Avatar from '../../components/common/Avatar';
import {
  HiCalendarDays,
  HiClock,
  HiInformationCircle,
  HiCheckCircle,
  HiExclamationTriangle,
  HiShieldCheck,
  HiDocumentText,
  HiCheckBadge,
  HiBanknotes,
  HiCreditCard,
  HiDocumentDuplicate,
  HiCheck,
  HiBuildingLibrary,
  HiChatBubbleLeftRight,
  HiArrowRight,
  HiUser,
  HiMapPin,
  HiAcademicCap,
  HiPlus,
  HiArrowPath,
  HiPrinter,
  HiCheckCircle as HiCheckCircleSolid,
  HiEllipsisHorizontalCircle,
  HiXMark,
} from 'react-icons/hi2';
import { format, addDays } from 'date-fns';

// Daftar Bank Virtual Account resmi klub
const VA_BANKS = [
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
      'Pastikan nama tujuan transfer adalah VOLTA TENIS dan nominal tagihan sesuai.',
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
      'Masukkan nomor BRIVA, cek nominal tagihan, lalu tekan Ya.',
    ],
  },
];

// Daftar Pilihan Lapangan Out Basecamp di Kota Medan & Sekitarnya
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

// Opsi Coach khusus: Ditentukan oleh Admin Volta (cocok untuk member baru / 1 sesi)
export const AUTO_ADMIN_COACH = {
  id: 'auto_by_admin',
  uid: 'auto_by_admin',
  displayName: 'Ditentukan oleh Admin Volta',
  specialty: 'Rekomendasi Pelatih Terbaik Klub',
  bio: 'Pilihan tepat untuk member baru atau paket 1 sesi yang belum mengetahui pelatih yang cocok. Manajemen Volta akan memilihkan pelatih berlisensi paling sesuai untuk Anda.',
  photoURL: null,
  isAutoAdmin: true,
};

const BookingPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { userProfile, currentUser, fetchUserProfile } = useAuth();

  const preselectedPackageId = searchParams.get('packageId');
  const preselectedCoachId = searchParams.get('coachId');
  const preselectedAction = searchParams.get('action'); // 'order' atau null

  // State data
  const [loading, setLoading] = useState(true);
  const [activePackages, setActivePackages] = useState([]);
  const [pendingPackages, setPendingPackages] = useState([]);
  const [coaches, setCoaches] = useState([]);
  const [rateCardPackages, setRateCardPackages] = useState(OFFICIAL_RATE_CARD_PACKAGES);

  // Mode Halaman: 'order' (Beli Paket Rate Card) | 'pending' (Menunggu Konfirmasi Admin) | 'schedule' (Jadwalkan Sesi)
  const [viewMode, setViewMode] = useState('order');

  // State Step Pemesanan Paket (Order View) - Dibagi per kategori section (Basecamp, Out Basecamp, Junior)
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedPackage, setSelectedPackage] = useState(null);
  const [selectedBank, setSelectedBank] = useState('BCA');
  const [proofUrl, setProofUrl] = useState('');
  const [proofFileName, setProofFileName] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [selectedCoachSchedules, setSelectedCoachSchedules] = useState([]);
  const [orderPaymentLoading, setOrderPaymentLoading] = useState(false);
  const [copiedVa, setCopiedVa] = useState(false);
  const [copiedAmount, setCopiedAmount] = useState(false);
  const [openStepTab, setOpenStepTab] = useState('mbanking');
  const [successReceipt, setSuccessReceipt] = useState(null);
  const [refreshingStatus, setRefreshingStatus] = useState(false);

  // State Penjadwalan Latihan (Schedule View)
  // Sistem Baru: Pelatih dipilih saat menentukan jadwal sesi latihan (setelah pembayaran paket aktif)
  const [selectedActivePackage, setSelectedActivePackage] = useState(null);
  const [selectedCoachForSession, setSelectedCoachForSession] = useState(AUTO_ADMIN_COACH);
  const [bookingDate, setBookingDate] = useState(format(addDays(new Date(), 1), 'yyyy-MM-dd'));
  const [selectedSlot, setSelectedSlot] = useState('08:00');
  const [memberNotes, setMemberNotes] = useState('');
  // Modal Rekomendasi Pelatih Lain saat Jam yang Diinginkan Bentrok / Sibuk
  const [alternativeModal, setAlternativeModal] = useState(null);

  // State Pilihan Lapangan oleh Member: 'basecamp' (3 tempat, 4 court) vs 'out_basecamp' (lokasi sendiri)
  const [selectedCourtType, setSelectedCourtType] = useState('basecamp');
  const [selectedBasecampCourt, setSelectedBasecampCourt] = useState(ALL_BASECAMP_COURTS[0]);
  const [outBasecampName, setOutBasecampName] = useState('');
  const [customOutBasecampName, setCustomOutBasecampName] = useState('');
  const [outBasecampAddress, setOutBasecampAddress] = useState('');
  const [outBasecampDescription, setOutBasecampDescription] = useState('');
  const [allBookingsOnDate, setAllBookingsOnDate] = useState([]);

  // Validasi Hak Lapangan berdasarkan Paket yang Dibeli:
  // Paket out_basecamp HANYA berlaku di luar Basecamp Volta (tidak boleh main di Basecamp)
  const isOutBasecampOnlyPackage =
    selectedActivePackage?.packageType === 'out_basecamp' ||
    selectedActivePackage?.packageCategory === 'out_basecamp' ||
    selectedActivePackage?.category === 'out_basecamp';

  // Validasi Paket Head Coach Abdi:
  const isHeadCoachPackage =
    selectedActivePackage?.packageType === 'head_coach' ||
    selectedActivePackage?.packageType === 'head_coach_private' ||
    selectedActivePackage?.packageType === 'head_coach_perf' ||
    selectedActivePackage?.packageCategory === 'head_coach' ||
    selectedActivePackage?.category === 'head_coach' ||
    selectedActivePackage?.packageId?.startsWith('rc_headcoach_');

  // Khusus Head Coach Abdi Regular Private: Member bebas menentukan lapangan sendiri (tidak ada in basecamp / out basecamp)
  const isHeadCoachPrivate =
    isHeadCoachPackage &&
    (selectedActivePackage?.packageType === 'head_coach_private' ||
      selectedActivePackage?.allowedCourtTypes?.includes('member_court') ||
      (!selectedActivePackage?.packageId?.includes('perf') &&
        !selectedActivePackage?.packageType?.includes('perf')));

  // Khusus Junior & Senior Performance Class Head Coach Abdi: Khusus dilaksanakan di In Basecamp (Kosek Polonia)
  const isHeadCoachPerf =
    isHeadCoachPackage &&
    (selectedActivePackage?.packageType === 'head_coach_perf' ||
      selectedActivePackage?.packageId?.includes('perf') ||
      selectedActivePackage?.packageType?.includes('perf'));

  // Validasi Junior Non-Private (Group Class):
  // Member TIDAK BISA memilih pelatih. Pelatih HANYA ditentukan oleh Admin Volta.
  const isJuniorGroupPackage =
    selectedActivePackage?.packageType === 'junior_group' ||
    selectedActivePackage?.packageId === 'rc_junior_group' ||
    selectedActivePackage?.category === 'junior_group';

  const HEAD_COACH_ABDI_DEFAULT = {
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

  useEffect(() => {
    if (isHeadCoachPrivate) {
      setSelectedCourtType('member_court');
    } else if (isHeadCoachPerf) {
      setSelectedCourtType('basecamp');
      const kosekCourt = ALL_BASECAMP_COURTS.find((c) => (c.name || '').toLowerCase().includes('kosek')) || {
        id: 'kosek_1',
        name: 'Lapangan Kosek - Court 1',
        location: 'Kosek Polonia',
        environment: 'outdoor',
        isIndoor: false,
      };
      setSelectedBasecampCourt(kosekCourt);
    } else if (isOutBasecampOnlyPackage) {
      setSelectedCourtType('out_basecamp');
    } else if (selectedCourtType === 'member_court') {
      setSelectedCourtType('basecamp');
    }
  }, [isHeadCoachPrivate, isHeadCoachPerf, isOutBasecampOnlyPackage]);

  useEffect(() => {
    if (isHeadCoachPackage) {
      const dbAbdi = coaches.find((c) =>
        (c.name || c.displayName || '').toLowerCase().includes('abdi')
      );
      setSelectedCoachForSession(dbAbdi || HEAD_COACH_ABDI_DEFAULT);
    } else if (isJuniorGroupPackage) {
      setSelectedCoachForSession(AUTO_ADMIN_COACH);
    }
  }, [isHeadCoachPackage, isJuniorGroupPackage, selectedActivePackage, coaches]);

  // Jadwal Operasional Resmi Admin Volta untuk Lapangan Basecamp (Sinkron Firestore)
  const [basecampConfig, setBasecampConfig] = useState(BASECAMP_SCHEDULE_CONFIG);

  useEffect(() => {
    fetchBasecampScheduleConfig()
      .then((cfg) => {
        if (cfg) setBasecampConfig(cfg);
      })
      .catch((err) => console.warn('Gagal memuat jadwal basecamp:', err));
  }, []);

  const activeBasecampSchedule = selectedCourtType === 'basecamp'
    ? getBasecampScheduleForDate(selectedBasecampCourt?.locationId || selectedBasecampCourt?.id, bookingDate, basecampConfig)
    : null;

  const currentAvailableSlots = selectedCourtType === 'basecamp'
    ? (activeBasecampSchedule?.slots || [])
    : TIME_SLOTS;

  // Auto-sync selectedSlot saat tanggal atau lapangan basecamp berganti
  useEffect(() => {
    if (selectedCourtType === 'basecamp') {
      if (currentAvailableSlots.length > 0) {
        if (!selectedSlot || !currentAvailableSlots.includes(selectedSlot)) {
          setSelectedSlot(currentAvailableSlots[0]);
        }
      } else {
        setSelectedSlot('');
      }
    }
  }, [currentAvailableSlots, selectedCourtType, bookingDate, selectedBasecampCourt]);

  const [existingBookingsOnDate, setExistingBookingsOnDate] = useState([]);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [scheduleSuccessMsg, setScheduleSuccessMsg] = useState('');
  const [scheduleErrorMsg, setScheduleErrorMsg] = useState('');

  // 16-digit Virtual Account Generator
  const generateVaNumber = useCallback((bankId, userId) => {
    const bank = VA_BANKS.find((b) => b.id === bankId) || VA_BANKS[0];
    const cleanUid = (userId || 'user123').replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase();
    let numericHash = 0;
    for (let i = 0; i < cleanUid.length; i++) {
      numericHash = (numericHash * 31 + cleanUid.charCodeAt(i)) % 1000000;
    }
    const userPart = String(numericHash).padStart(6, '0');
    return `${bank.prefix}88${userPart}99`;
  }, []);

  // Fetch data awal: paket aktif member, paket pending, jajaran pelatih, & paket rate card dari database
  const loadInitialData = useCallback(async () => {
    setLoading(true);
    try {
      const uid = userProfile?.uid || currentUser?.uid;
      const [userActivePkgs, userPendingPkgs, allCoachesData, dynamicPackages] = await Promise.all([
        uid ? getMemberActivePackages(uid) : Promise.resolve([]),
        uid ? getMemberPendingPackages(uid) : Promise.resolve([]),
        getAllCoaches(),
        getActivePackages().catch((err) => {
          console.warn('Gagal memuat paket dinamis, menggunakan rate card default:', err);
          return OFFICIAL_RATE_CARD_PACKAGES;
        }),
      ]);

      const packagesToUse =
        dynamicPackages && dynamicPackages.length > 0 ? dynamicPackages : OFFICIAL_RATE_CARD_PACKAGES;

      setRateCardPackages(packagesToUse);
      setActivePackages(userActivePkgs);
      setPendingPackages(userPendingPkgs);
      setCoaches(allCoachesData);

      // Tentukan paket yang dipilih di awal untuk Order Flow
      const matchedPkg = preselectedPackageId
        ? packagesToUse.find((p) => p.id === preselectedPackageId) || packagesToUse[0]
        : packagesToUse[0];
      setSelectedPackage(matchedPkg);
      if (matchedPkg && preselectedPackageId && matchedPkg.category) {
        setSelectedCategory(matchedPkg.category);
      }

      if (allCoachesData.length > 0) {
        const matchedCoach = preselectedCoachId
          ? allCoachesData.find((c) => c.id === preselectedCoachId || c.uid === preselectedCoachId) || allCoachesData[0]
          : allCoachesData[0];
        setSelectedCoachForSession(matchedCoach);
      } else {
        setSelectedCoachForSession(AUTO_ADMIN_COACH);
      }

      // Tentukan View Mode:
      // 1. Jika ada param action=order, prioritaskan order flow.
      // 2. Jika member SUDAH punya paket aktif yang sudah lunas dikonfirmasi Admin -> langsung mode 'schedule'.
      // 3. Jika member punya paket yang sedang menunggu konfirmasi Admin -> tampilkan mode 'pending'.
      // 4. Jika member belum pernah pesan paket -> tampilkan mode 'order' (Pilih Paket Rate Card & Coach).
      if (preselectedAction === 'order') {
        setViewMode('order');
      } else if (userActivePkgs.length > 0) {
        setViewMode('schedule');
        setSelectedActivePackage(userActivePkgs[0]);
      } else if (userPendingPkgs.length > 0) {
        setViewMode('pending');
      } else {
        setViewMode('order');
      }
    } catch (err) {
      console.error('Error loading booking data:', err);
    } finally {
      setLoading(false);
    }
  }, [userProfile?.uid, currentUser?.uid, preselectedPackageId, preselectedCoachId, preselectedAction]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Fungsi Refresh Status (Cek apakah Admin sudah mengonfirmasi)
  const handleRefreshStatus = async () => {
    setRefreshingStatus(true);
    try {
      const uid = userProfile?.uid || currentUser?.uid;
      if (!uid) return;
      const [userActivePkgs, userPendingPkgs] = await Promise.all([
        getMemberActivePackages(uid),
        getMemberPendingPackages(uid),
      ]);
      setActivePackages(userActivePkgs);
      setPendingPackages(userPendingPkgs);

      if (userActivePkgs.length > 0) {
        setViewMode('schedule');
        setSelectedActivePackage(userActivePkgs[0]);
      } else if (userPendingPkgs.length > 0) {
        setViewMode('pending');
      } else {
        setViewMode('order');
      }
    } catch (err) {
      console.error('Gagal refresh status:', err);
    } finally {
      setRefreshingStatus(false);
    }
  };

  // Fetch seluruh sesi latihan aktif pada tanggal tertentu untuk validasi anti-bentrok pelatih & kapasitas lapangan
  useEffect(() => {
    const fetchScheduleData = async () => {
      if (!bookingDate) {
        setAllBookingsOnDate([]);
        return;
      }
      try {
        const bookings = await getBookingsByDate(bookingDate);
        const confirmedBookings = bookings.filter((b) => b.status === BOOKING_STATUS.CONFIRMED);
        setAllBookingsOnDate(confirmedBookings);
      } catch (err) {
        console.error('Gagal mengambil jadwal pada tanggal ini:', err);
      }
    };

    fetchScheduleData();
  }, [bookingDate, viewMode]);

  useEffect(() => {
    const coachId = selectedCoachForSession?.id || selectedCoachForSession?.uid;
    if (!coachId || coachId === 'auto_by_admin') {
      setSelectedCoachSchedules([]);
      return;
    }
    getCoachSchedule(coachId)
      .then((rows) => setSelectedCoachSchedules(Array.isArray(rows) ? rows : []))
      .catch(() => setSelectedCoachSchedules([]));
  }, [selectedCoachForSession]);

  // Helper slot waktu & jeda perjalanan
  const toMinutes = (hhmm = '00:00') => {
    const [h, m] = String(hhmm).split(':').map((n) => parseInt(n, 10) || 0);
    return h * 60 + m;
  };
  const getMinutesGap = (s1, e1, s2, e2) => {
    if (isTimeOverlap(s1, e1, s2, e2)) return 0;
    const start1 = toMinutes(s1);
    const end1 = toMinutes(e1);
    const start2 = toMinutes(s2);
    const end2 = toMinutes(e2);
    if (end1 <= start2) return start2 - end1;
    if (end2 <= start1) return start1 - end2;
    return 0;
  };
  const resolveLocationKey = (courtTypeVal, courtIdVal, explicitLoc) => {
    if (courtTypeVal === 'out_basecamp' || courtTypeVal === 'member_court' || courtIdVal === 'out_basecamp') {
      return 'out_basecamp';
    }
    if (explicitLoc) return explicitLoc;
    const cid = String(courtIdVal || '').toLowerCase();
    if (cid.startsWith('kosek')) return 'kosek';
    if (cid.startsWith('karya')) return 'karya';
    if (cid.startsWith('emerald')) return 'emerald';
    return cid || 'basecamp';
  };
  const calculateEndTime = (start) => {
    if (!start) return '';
    const [h, m] = start.split(':').map(Number);
    const endH = String(h + 1).padStart(2, '0');
    return `${endH}:${String(m).padStart(2, '0')}`;
  };

  /**
   * Cek status ketersediaan jam latihan (Anti-Bentrok Pelatih & Kapasitas Lapangan).
   * Aturan Resmi Volta:
   * 1. Pelatih hanya bisa mengajar 1 sesi pada jam yang sama (anti tumpang-tindih pelatih).
   * 2. Lapangan Basecamp (Kosek Court 1 & 2, Emerald, Karya):
   *    1 lapangan bisa dipakai maksimal oleh 2 coach berbeda dan 2 member berbeda secara bersamaan (kapasitas 2 sesi).
   * 3. Sesi Berurutan Pelatih yang Sama (Consecutive Sessions):
   *    Jika Member A latihan jam 15.00-17.00 bersama Coach X di Lapangan Kosek, lalu Member B ingin latihan
   *    jam 17.00-18.00 bersama Coach X: SISTEM MENGIZINKAN ("tidak sibuk") JIKA LAPANGANNYA SAMA.
   *    Untuk lapangan yang BERBEDA, jam 17.00-18.00 HARUS DIBUAT TIDAK BISA DIPESAN ("Beda Lapangan").
   * 4. Lapangan Out Basecamp: Lokasi di luar basecamp ditentukan oleh member sendiri.
   */
  const getSlotStatus = (slot) => {
    const endTime = calculateEndTime(slot);
    const coachIdToWatch =
      selectedCoachForSession?.id || selectedCoachForSession?.uid;

    // 0. Aturan H-5 Jam Pemesanan Mandiri
    const slotStartDate = new Date(`${bookingDate}T${slot}:00`);
    if (!Number.isNaN(slotStartDate.getTime())) {
      const hoursLeft = (slotStartDate.getTime() - Date.now()) / (3600 * 1000);
      if (hoursLeft < 5) {
        return {
          available: false,
          reason: 'Pemesanan jadwal latihan minimal H-5 jam sebelum sesi dimulai.',
          badgeText: '< H-5 Jam',
          courtSessionsCount: 0,
          isShared: false,
        };
      }
    }

    const currentCourtId =
      selectedCourtType === 'basecamp'
        ? selectedBasecampCourt?.id || 'kosek_1'
        : selectedCourtType === 'member_court'
          ? 'member_court'
          : 'out_basecamp';
    const currentLocationKey = resolveLocationKey(
      selectedCourtType,
      currentCourtId,
      selectedBasecampCourt?.locationId
    );
    const resolvedCourtName =
      outBasecampName === 'Lainnya' ? customOutBasecampName.trim() : outBasecampName.trim();
    const currentCourtName =
      selectedCourtType === 'basecamp'
        ? selectedBasecampCourt?.name || 'Basecamp Volta'
        : resolvedCourtName || (selectedCourtType === 'member_court' ? 'Lapangan Pilihan Member' : 'Out Basecamp');

    const isJuniorBooking = (b) =>
      `${b.packageId || ''} ${b.packageName || ''}`.toLowerCase().includes('junior');

    // 1. Cek Ketersediaan Mingguan Pelatih & Bentrok Pelatih + Jeda 1 Jam Out Basecamp
    if (coachIdToWatch && coachIdToWatch !== 'auto_by_admin') {
      if (selectedCoachSchedules.length > 0) {
        const dayNum = new Date(`${bookingDate}T12:00:00`).getDay();
        const isCoachOpen = selectedCoachSchedules.some(
          (s) => Number(s.dayOfWeek) === dayNum && s.isAvailable && s.startTime <= slot && s.endTime >= endTime
        );
        if (!isCoachOpen) {
          return {
            available: false,
            reason: `${selectedCoachForSession?.displayName || 'Pelatih'} sedang tidak membuka jadwal pada hari & jam ini.`,
            badgeText: 'Coach Libur',
            courtSessionsCount: 0,
            isShared: false,
          };
        }
      }

      const coachConflict = allBookingsOnDate.find((b) => {
        if (b.coachId !== coachIdToWatch) return false;
        if (!isTimeOverlap(slot, endTime, b.startTime, b.endTime)) return false;
        if (isJuniorGroupPackage && isJuniorBooking(b) && b.startTime === slot) return false;
        return true;
      });

      if (coachConflict) {
        return {
          available: false,
          reason: `Coach Sedang Melatih (${coachConflict.startTime} - ${coachConflict.endTime})`,
          badgeText: 'Coach Sibuk',
          courtSessionsCount: 0,
          isShared: false,
        };
      }

      const travelConflict = allBookingsOnDate.find((b) => {
        if (b.coachId !== coachIdToWatch) return false;
        if (isJuniorGroupPackage && isJuniorBooking(b) && b.startTime === slot) return false;

        const gap = getMinutesGap(slot, endTime, b.startTime, b.endTime);
        const bCourtType = b.courtType || (b.courtId === 'out_basecamp' ? 'out_basecamp' : 'basecamp');
        const bLocKey = resolveLocationKey(bCourtType, b.courtId, b.courtLocationId);

        const isSameOutVenue =
          (selectedCourtType === 'out_basecamp' || selectedCourtType === 'member_court') &&
          (bCourtType === 'out_basecamp' || bCourtType === 'member_court') &&
          (b.courtName || '').trim().toLowerCase() === currentCourtName.trim().toLowerCase();

        if (selectedCourtType === 'out_basecamp' || selectedCourtType === 'member_court' || bCourtType === 'out_basecamp' || bCourtType === 'member_court') {
          return !isSameOutVenue && gap < 60;
        }
        if (bLocKey !== currentLocationKey && gap < 60) {
          return true;
        }
        if (gap === 0 && b.courtId && currentCourtId && b.courtId !== currentCourtId) {
          return true;
        }
        return false;
      });

      if (travelConflict) {
        const bOut = travelConflict.courtType === 'out_basecamp' || selectedCourtType === 'out_basecamp';
        return {
          available: false,
          reason: bOut
            ? `Dibutuhkan jeda perjalanan minimal 1 jam sebelum/sesudah sesi Out Basecamp (${travelConflict.startTime} - ${travelConflict.endTime}).`
            : `Coach sedang melatih di ${travelConflict.courtName || 'lapangan lain'} (${travelConflict.startTime} - ${travelConflict.endTime}). Diperlukan jeda/kesesuaian lokasi.`,
          badgeText: bOut ? 'Jeda 1 Jam' : 'Beda Lapangan',
          courtSessionsCount: 0,
          isShared: false,
        };
      }
    }

    // 2a. Cek Kapasitas Junior Class Group (Maksimal 13 peserta per slot)
    if (isJuniorGroupPackage) {
      const juniorCount = allBookingsOnDate.filter(
        (b) => isJuniorBooking(b) && b.startTime === slot
      ).length;
      if (juniorCount >= 13) {
        return {
          available: false,
          reason: 'Kuota Kelas Junior Group penuh (13/13 peserta).',
          badgeText: 'Penuh (13/13)',
          courtSessionsCount: juniorCount,
          isShared: false,
        };
      }
      return {
        available: true,
        reason: `Kelas Junior Group (${juniorCount}/13 peserta terdaftar)`,
        badgeText: `${juniorCount}/13 Peserta`,
        courtSessionsCount: juniorCount,
        isShared: juniorCount > 0,
      };
    }

    // 2b. Cek Kapasitas Lapangan & Lokasi Basecamp (Kosek max 4, Karya max 2, Emerald max 2)
    if (selectedCourtType === 'basecamp' && selectedBasecampCourt?.id) {
      const courtBookings = allBookingsOnDate.filter((b) => {
        if (b.courtId !== selectedBasecampCourt.id) return false;
        return isTimeOverlap(slot, endTime, b.startTime, b.endTime);
      });

      if (courtBookings.length >= 2) {
        return {
          available: false,
          reason: 'Kapasitas Lapangan Penuh (Maksimal 2/2 Sesi Terisi)',
          badgeText: 'Penuh (2/2)',
          courtSessionsCount: 2,
          isShared: false,
        };
      }

      const locCaps = { kosek: 4, karya: 2, emerald: 2 };
      const maxLocCap = locCaps[currentLocationKey];
      if (maxLocCap) {
        const locBookingsCount = allBookingsOnDate.filter((b) => {
          const rLoc = resolveLocationKey(b.courtType, b.courtId, b.courtLocationId);
          return rLoc === currentLocationKey && isTimeOverlap(slot, endTime, b.startTime, b.endTime);
        }).length;
        if (locBookingsCount >= maxLocCap) {
          return {
            available: false,
            reason: `Kapasitas Lokasi Basecamp penuh (${maxLocCap}/${maxLocCap} sesi bersamaan).`,
            badgeText: `Lokasi Penuh`,
            courtSessionsCount: 2,
            isShared: false,
          };
        }
      }

      if (courtBookings.length === 1) {
        return {
          available: true,
          reason: 'Tersedia (1/2 Sesi Terisi - Lapangan Bersama)',
          badgeText: '1/2 Sesi Tersedia',
          courtSessionsCount: 1,
          isShared: true,
        };
      }

      return {
        available: true,
        reason: 'Tersedia (Lapangan Kosong)',
        badgeText: 'Tersedia',
        courtSessionsCount: 0,
        isShared: false,
      };
    }

    // 3. Jika Lapangan Out Basecamp: Lokasi ditentukan member sendiri
    return {
      available: true,
      reason: 'Tersedia di Lokasi Pilihan Anda',
      badgeText: 'Tersedia',
      courtSessionsCount: 0,
      isShared: false,
    };
  };

  const isSlotBooked = (slot) => {
    return !getSlotStatus(slot).available;
  };

  /**
   * Cari daftar pelatih alternatif yang sedang kosong pada slot jam tertentu.
   * Dipakai ketika pelatih yang dipilih sibuk tetapi member tetap ingin main di jam tersebut.
   */
  const getAvailableAlternativeCoaches = (targetSlot) => {
    if (!targetSlot || !bookingDate) return [];
    const targetEndTime = calculateEndTime(targetSlot);
    const currentCoachId = selectedCoachForSession?.id || selectedCoachForSession?.uid;

    const currentCourtId =
      selectedCourtType === 'basecamp'
        ? selectedBasecampCourt?.id || 'kosek_1'
        : 'out_basecamp';
    const resolvedCourtName =
      outBasecampName === 'Lainnya' ? customOutBasecampName.trim() : outBasecampName.trim();
    const currentCourtName =
      selectedCourtType === 'basecamp'
        ? selectedBasecampCourt?.name || 'Basecamp Volta'
        : resolvedCourtName || 'Out Basecamp';

    return coaches.filter((coach) => {
      const cId = coach.id || coach.uid;
      // Jangan tampilkan coach yang sedang aktif dipilih
      if (cId === currentCoachId) return false;

      // 1. Cek bentrok jadwal langsung di jam tersebut
      const hasConflict = allBookingsOnDate.some((b) => {
        if (b.coachId !== cId) return false;
        return isTimeOverlap(targetSlot, targetEndTime, b.startTime, b.endTime);
      });
      if (hasConflict) return false;

      // 2. Cek kontinuitas lapangan untuk sesi berurutan (harus di lapangan yang sama)
      const hasAdjacentDifferentCourt = allBookingsOnDate.some((b) => {
        if (b.coachId !== cId) return false;
        const isAdjacentBefore = b.endTime === targetSlot;
        const isAdjacentAfter = b.startTime === targetEndTime;
        if (!isAdjacentBefore && !isAdjacentAfter) return false;

        const bCourtType = b.courtType || (b.courtId === 'out_basecamp' ? 'out_basecamp' : 'basecamp');
        const isSameCourt =
          selectedCourtType === 'basecamp' && bCourtType === 'basecamp'
            ? b.courtId === currentCourtId
            : (selectedCourtType === 'out_basecamp' || selectedCourtType === 'member_court') && (bCourtType === 'out_basecamp' || bCourtType === 'member_court')
              ? (b.courtName || '').trim().toLowerCase() === currentCourtName.trim().toLowerCase()
              : false;

        return !isSameCourt;
      });
      if (hasAdjacentDifferentCourt) return false;

      return true;
    });
  };

  /**
   * Cek lapangan basecamp alternatif yang masih memiliki kapasitas di jam target
   */
  const getAvailableAlternativeCourts = (targetSlot) => {
    if (!targetSlot || !bookingDate || selectedCourtType !== 'basecamp') return [];
    const targetEndTime = calculateEndTime(targetSlot);
    const currentCourtId = selectedBasecampCourt?.id;

    return ALL_BASECAMP_COURTS.filter((court) => {
      if (court.id === currentCourtId) return false;
      const count = allBookingsOnDate.filter((b) => {
        if (b.courtId !== court.id) return false;
        return isTimeOverlap(targetSlot, targetEndTime, b.startTime, b.endTime);
      }).length;
      return count < 2;
    });
  };

  /**
   * Handler pemilihan jam: Jika slot tersedia langsung pilih; jika bentrok/sibuk, tawarkan pelatih lain!
   */
  const handleSlotSelection = (slot) => {
    const status = getSlotStatus(slot);
    if (status.available) {
      setSelectedSlot(slot);
      setAlternativeModal(null);
    } else {
      const alternatives = getAvailableAlternativeCoaches(slot);
      const alternativeCourts = getAvailableAlternativeCourts(slot);
      setAlternativeModal({
        slot,
        status,
        alternatives,
        alternativeCourts,
      });
    }
  };

  // =========================================================================
  // HANDLER: MEMESAN & MENGAJUKAN PEMBAYARAN PAKET KE ADMIN (ORDER VIEW)
  // =========================================================================
  const handleConfirmAndPayPackage = async () => {
    if (!selectedPackage) {
      alert('Silakan pilih salah satu paket dari Rate Card.');
      return;
    }

    setOrderPaymentLoading(true);
    try {
      const uid = userProfile?.uid || currentUser?.uid;
      const userName = userProfile?.displayName || currentUser?.displayName || 'Member Volta';
      const userEmail = userProfile?.email || currentUser?.email || '';
      const userPhone = userProfile?.phoneNumber || userProfile?.phone || '';

      const currentVa = generateVaNumber(selectedBank, uid);
      const pkgPrice = Number(selectedPackage.price || 0);

      if (!proofUrl) {
        const proceedWithoutFile = window.confirm(
          'Anda belum mengunggah file bukti transfer di formulir ini. Tetap lanjutkan (Anda bisa mengirimkannya via WhatsApp Admin atau unggah ulang di menu Iuran Saya)?'
        );
        if (!proceedWithoutFile) {
          setOrderPaymentLoading(false);
          return;
        }
      }

      const orderPayload = {
        userId: uid || 'guest_user',
        userName,
        userEmail,
        userPhone,
        packageId: selectedPackage.id || 'package_default',
        packageName: selectedPackage.name || 'Paket Pelatihan',
        packageCategory: selectedPackage.category || 'general',
        packagePrice: pkgPrice,
        sessionCount: selectedPackage.sessionCount || 1,
        remainingSessions: selectedPackage.sessionCount || 1,
        duration: selectedPackage.duration || '60 Menit',
        courtNote: selectedPackage.courtNote || 'Dipersiapkan Manajemen Volta',
        // Sistem Baru: Pelatih dipilih saat menjadwalkan setiap sesi latihan
        coachId: 'per_session',
        coachName: 'Dipilih per Sesi Latihan',
        coachEmail: '',
        coachPhone: '',
        coachPhoto: null,
        coachSpecialty: 'Ditentukan saat jadwal latihan',
        paymentMethod: 'va_bank',
        paymentBank: selectedBank,
        vaNumber: currentVa,
        paidAmount: pkgPrice,
        proofUrl: proofUrl || '',
        paidAt: new Date().toISOString(),
      };

      const orderRes = await purchaseMemberPackageDetailed(orderPayload);
      const newPackageDocId = orderRes?.id;

      // Refresh data paket aktif & pending member
      const [updatedActivePkgs, updatedPendingPkgs] = await Promise.all([
        getMemberActivePackages(uid),
        getMemberPendingPackages(uid),
      ]);
      if (fetchUserProfile) await fetchUserProfile();
      setActivePackages(updatedActivePkgs);
      setPendingPackages(updatedPendingPkgs);
      setProofUrl('');
      setProofFileName('');

      // Tampilkan resi / bukti pengajuan pembayaran dan beralih ke mode pending
      setSuccessReceipt({
        ...orderPayload,
        id: newPackageDocId,
      });
      setViewMode('pending');
    } catch (err) {
      console.error('Gagal memproses pembayaran paket:', err);
      alert(err?.message || 'Terjadi kesalahan saat memproses pembayaran paket. Silakan coba lagi.');
    } finally {
      setOrderPaymentLoading(false);
    }
  };

  // Handler simulasi instan untuk paket pending yang sudah ada
  const handleInstantConfirmPending = async (pkgId) => {
    try {
      await simulateInstantPackagePayment(pkgId);
      const uid = userProfile?.uid || currentUser?.uid;
      const [updatedActivePkgs, updatedPendingPkgs] = await Promise.all([
        getMemberActivePackages(uid),
        getMemberPendingPackages(uid),
      ]);
      setActivePackages(updatedActivePkgs);
      setPendingPackages(updatedPendingPkgs);

      if (updatedActivePkgs.length > 0) {
        setSelectedActivePackage(updatedActivePkgs[0]);
        setViewMode('schedule');
        setScheduleSuccessMsg(
          '✓ Pembayaran paket berhasil dikonfirmasi lunas (Mode Demo)! Form jadwal sesi latihan kini telah aktif.'
        );
      }
    } catch (err) {
      console.error('Gagal konfirmasi demo:', err);
      alert('Gagal mengonfirmasi paket: ' + err.message);
    }
  };

  // =========================================================================
  // HANDLER: MENJADWALKAN SESI LATIHAN DARI PAKET AKTIF (SCHEDULE VIEW)
  // =========================================================================
  const handleScheduleSession = async (e) => {
    e.preventDefault();
    setScheduleErrorMsg('');
    setScheduleSuccessMsg('');

    if (!selectedActivePackage) {
      setScheduleErrorMsg('Pilih paket latihan aktif Anda terlebih dahulu.');
      return;
    }

    if ((selectedActivePackage.remainingSessions ?? 1) <= 0) {
      setScheduleErrorMsg('Kuota sesi pada paket ini telah habis. Silakan beli paket baru.');
      return;
    }

    if (!selectedSlot) {
      setScheduleErrorMsg('Pilih jam latihan.');
      return;
    }

    if (!selectedCoachForSession) {
      setScheduleErrorMsg('Silakan pilih pelatih (coach) untuk mendampingi sesi latihan ini.');
      return;
    }

    // Validasi Lapangan Pilihan Member
    const resolvedOutBasecampName =
      outBasecampName === 'Lainnya' ? customOutBasecampName.trim() : outBasecampName.trim();
    const isMemberCourt = isHeadCoachPrivate || selectedCourtType === 'member_court';

    if (isMemberCourt) {
      if (!resolvedOutBasecampName) {
        setScheduleErrorMsg('Silakan pilih atau ketikkan nama lapangan tenis pilihan Anda.');
        return;
      }
      if (!outBasecampAddress.trim()) {
        setScheduleErrorMsg('Alamat / lokasi lapangan wajib diisi.');
        return;
      }
    } else if (selectedCourtType === 'out_basecamp') {
      if (!resolvedOutBasecampName) {
        setScheduleErrorMsg('Silakan pilih atau tentukan nama lapangan Out Basecamp.');
        return;
      }
      if (!outBasecampAddress.trim()) {
        setScheduleErrorMsg('Alamat/lokasi lapangan wajib diisi untuk Lapangan Out Basecamp.');
        return;
      }
      if (!outBasecampDescription.trim()) {
        setScheduleErrorMsg(
          'Member wajib membuat deskripsi lapangan yang diinginkan (contoh: nomor court, kondisi lapangan, petunjuk akses, dll).'
        );
        return;
      }
    }

    // Validasi Jadwal Resmi Admin untuk Lapangan Basecamp
    if (selectedCourtType === 'basecamp') {
      const scheduleCheck = getBasecampScheduleForDate(
        selectedBasecampCourt?.locationId || selectedBasecampCourt?.id,
        bookingDate,
        basecampConfig
      );
      if (!scheduleCheck.isOpen) {
        setScheduleErrorMsg(
          scheduleCheck.closedReason ||
          `Lapangan ${selectedBasecampCourt?.name || 'Basecamp'} tidak beroperasi pada hari tersebut.`
        );
        return;
      }
      if (!scheduleCheck.slots.includes(selectedSlot)) {
        setScheduleErrorMsg(
          `Jam ${selectedSlot} tidak termasuk dalam jadwal resmi yang disediakan Admin Volta untuk lapangan ${selectedBasecampCourt?.name}. Silakan pilih jam yang tersedia.`
        );
        return;
      }
    }

    const slotStatus = getSlotStatus(selectedSlot);
    if (!slotStatus.available) {
      setScheduleErrorMsg(slotStatus.reason || 'Jam latihan yang dipilih tidak tersedia. Silakan pilih jam lain.');
      return;
    }

    setScheduleLoading(true);
    try {
      const uid = userProfile?.uid || currentUser?.uid;
      const userName = userProfile?.displayName || currentUser?.displayName || 'Member Volta';
      const userPhone = userProfile?.phoneNumber || userProfile?.phone || '';
      const endTime = calculateEndTime(selectedSlot);

      const courtNameChosen =
        selectedCourtType === 'basecamp'
          ? selectedBasecampCourt?.name || 'Lapangan Basecamp Volta'
          : resolvedOutBasecampName;
      const courtLocationChosen =
        selectedCourtType === 'basecamp'
          ? selectedBasecampCourt?.locationName || 'Basecamp Volta'
          : isMemberCourt
            ? 'Pilihan Member'
            : 'Out Basecamp';
      const courtAddressChosen =
        selectedCourtType === 'basecamp'
          ? selectedBasecampCourt?.address || 'Basecamp Volta'
          : outBasecampAddress.trim();

      const chosenCoachId = isJuniorGroupPackage
        ? 'auto_by_admin'
        : isHeadCoachPackage
        ? (selectedCoachForSession?.id || selectedCoachForSession?.uid || 'coach_abdi_head')
        : (selectedCoachForSession?.id || selectedCoachForSession?.uid || 'auto_by_admin');
      const chosenCoachName = isJuniorGroupPackage
        ? 'Ditentukan oleh Admin Volta'
        : isHeadCoachPackage
        ? (selectedCoachForSession?.displayName || selectedCoachForSession?.name || 'Coach Abdi (Head Coach)')
        : (selectedCoachForSession?.displayName || 'Ditentukan oleh Admin Volta');

      const finalCourtType = isMemberCourt ? 'member_court' : selectedCourtType;
      const finalCourtId = isMemberCourt
        ? 'member_court'
        : selectedCourtType === 'basecamp'
          ? (selectedBasecampCourt?.id || 'kosek_1')
          : 'out_basecamp';

      const bookingData = {
        userId: uid,
        userName,
        userPhone,
        packageDocId: selectedActivePackage.id,
        packageId: selectedActivePackage.packageId,
        packageName: selectedActivePackage.packageName,
        coachId: chosenCoachId,
        coachName: chosenCoachName,
        coachPhoto: selectedCoachForSession?.photoURL || selectedCoachForSession?.photoUrl || null,
        coachSpecialty: selectedCoachForSession.specialty || '',
        date: bookingDate,
        startTime: selectedSlot,
        endTime,
        notes: memberNotes.trim(),
        trainingLevel: selectedActivePackage.packageName,
        // Informasi Lapangan yang Ditentukan Member
        courtType: finalCourtType,
        courtId: finalCourtId,
        courtName: courtNameChosen,
        courtLocation: courtLocationChosen,
        courtAddress: courtAddressChosen,
        environment: selectedCourtType === 'basecamp' ? (selectedBasecampCourt?.environment || 'outdoor') : 'outdoor',
        isIndoor: selectedCourtType === 'basecamp' ? Boolean(selectedBasecampCourt?.isIndoor) : false,
        rainPolicy:
          selectedCourtType === 'basecamp' && selectedBasecampCourt?.isIndoor
            ? 'Indoor (Bebas Hujan)'
            : 'Outdoor: <15 mnt free reschedule di web (kuota kembali otomatis), 15-30 mnt bayar 1/2 harga paket per hari via Admin (kuota tetap utuh), >30-60 mnt kuota paket terpakai penuh (hangus)',
        outBasecampDescription: (isMemberCourt || selectedCourtType === 'out_basecamp') ? outBasecampDescription.trim() : '',
        courtStatus: 'assigned',
        paymentStatus: 'paid',
        paymentMethod: 'va_bank',
        paymentBank: selectedActivePackage.paymentBank || 'BCA',
        paidAmount: selectedActivePackage.paidAmount || selectedActivePackage.packagePrice,
        paidAt: selectedActivePackage.paidAt || new Date().toISOString(),
      };

      // Buat booking di MySQL (pengurangan 1 kuota sesi paket dilakukan atomik di backend)
      await createBooking(bookingData);

      // Notifikasi real-time untuk Admin
      await createNotification({
        title: 'Jadwal Sesi Latihan Baru Terkonfirmasi',
        message: `${userName} telah menjadwalkan sesi latihan bersama Coach ${chosenCoachName} di ${courtNameChosen} (${selectedCourtType === 'basecamp' ? 'Basecamp Volta' : 'Out Basecamp'}) pada tanggal ${formatDate(bookingDate)} jam ${selectedSlot} - ${endTime}.`,
        type: 'booking_new',
        targetRole: 'admin',
        metadata: { link: '/dashboard/all-bookings' },
      });

      setScheduleSuccessMsg(
        `Sesi latihan bersama Coach ${chosenCoachName} di ${courtNameChosen} berhasil dijadwalkan untuk ${formatDate(bookingDate)}, pukul ${selectedSlot} - ${endTime}.`
      );

      // Refresh paket aktif
      const updatedPkgs = await getMemberActivePackages(uid);
      setActivePackages(updatedPkgs);

      setTimeout(() => {
        navigate('/dashboard/my-bookings');
      }, 2500);
    } catch (err) {
      console.error('Gagal menjadwalkan sesi:', err);
      setScheduleErrorMsg(err.message || 'Gagal menjadwalkan sesi latihan.');
    } finally {
      setScheduleLoading(false);
    }
  };

  const currentVaNumber = generateVaNumber(
    selectedBank,
    userProfile?.uid || currentUser?.uid
  );
  const activeBankObj = VA_BANKS.find((b) => b.id === selectedBank) || VA_BANKS[0];

  const handleCopyVa = () => {
    navigator.clipboard.writeText(currentVaNumber);
    setCopiedVa(true);
    setTimeout(() => setCopiedVa(false), 2000);
  };

  const handleCopyAmount = () => {
    if (!selectedPackage) return;
    navigator.clipboard.writeText(String(selectedPackage.price));
    setCopiedAmount(true);
    setTimeout(() => setCopiedAmount(false), 2000);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
        <Spinner size="lg" />
        <p className="text-sm font-semibold text-slate-500">Memuat data paket & jadwal...</p>
      </div>
    );
  }

  // Filter paket rate card dipisahkan per kategori (Head Coach Abdi, Coaching Basecamp, Coaching Out Basecamp, Junior)
  const standardCatIds = ['head_coach', 'basecamp', 'out_basecamp', 'junior'];
  const extraPackages = rateCardPackages.filter((p) => !standardCatIds.includes(p.category));

  const packageCategorySections = [
    {
      id: 'head_coach',
      title: 'Head Coach Abdi (Profesional)',
      subtitle: 'Berlatih langsung bersama Head Coach Volta berprestasi nasional. Member bebas menentukan lapangan mana untuk bermain (In Basecamp & Out Basecamp).',
      badge: 'Head Coach Volta',
      badgeClass: 'bg-emerald-950 text-emerald-200 border-emerald-700',
      packages: rateCardPackages.filter((p) => p.category === 'head_coach'),
    },
    {
      id: 'basecamp',
      title: 'Coaching Basecamp',
      subtitle: 'Basecamp Kosek Polonia, Emerald & Karya (Fasilitas termasuk & bisa digunakan di Out Basecamp)',
      badge: 'In Basecamp',
      badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      packages: rateCardPackages.filter((p) => p.category === 'basecamp'),
    },
    {
      id: 'out_basecamp',
      title: 'Coaching Out Basecamp',
      subtitle: 'The Racket Club (TRC) & Lapangan Luar Pilihan Member (Coach hadir langsung ke lokasi Anda)',
      badge: 'Out Basecamp',
      badgeClass: 'bg-purple-50 text-purple-800 border-purple-200',
      packages: rateCardPackages.filter((p) => p.category === 'out_basecamp'),
    },
    {
      id: 'junior',
      title: 'Junior',
      subtitle: 'Kelas Tenis Anak Usia 5 / 6+ Tahun (Group Minggu 08:00 - 10:00 & Private 1 on 1 Fleksibel)',
      badge: 'Junior Class',
      badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
      packages: rateCardPackages.filter((p) => p.category === 'junior'),
    },
    ...(extraPackages.length > 0
      ? [
          {
            id: 'extra',
            title: 'Paket Pelatihan Lainnya',
            subtitle: 'Paket resmi tambahan yang dikonfigurasi langsung oleh Admin Volta Tenis Club',
            badge: 'Paket Tambahan',
            badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
            packages: extraPackages,
          },
        ]
      : []),
  ];

  const visibleCategorySections =
    selectedCategory === 'all'
      ? packageCategorySections
      : packageCategorySections.filter((c) => c.id === selectedCategory);

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-16 font-sans">
      {/* ========================================================
          HEADER HALAMAN SERAGAM
          ======================================================== */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            {viewMode === 'schedule'
              ? 'Jadwalkan Sesi Latihan'
              : viewMode === 'pending'
              ? 'Admin Sedang Meninjau Pembayaran Anda'
              : 'Pesan Paket & Sesi Pelatihan'}
          </h1>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl leading-relaxed">
            {viewMode === 'schedule'
              ? 'Pembayaran paket Anda telah dikonfirmasi lunas oleh Admin. Tentukan sendiri tanggal dan jam sesi latihan Anda bersama coach pilihan (bebas bentrok).'
              : viewMode === 'pending'
              ? 'Admin sedang meninjau pembayaran Anda. Begitu pembayaran diverifikasi lunas oleh Admin, form jadwal sesi latihan akan langsung muncul untuk Anda atur sendiri.'
              : 'Sesuai ketentuan klub, pilih paket pada Rate Card resmi dan selesaikan pembayaran terlebih dahulu untuk dapat menentukan jadwal sesi latihan bersama coach pilihan Anda.'}
          </p>
        </div>

        {/* Tombol Navigasi Mode */}
        <div className="flex items-center gap-2 self-start md:self-auto">
          {activePackages.length > 0 && viewMode !== 'schedule' && (
            <button
              onClick={() => {
                setViewMode('schedule');
                setScheduleSuccessMsg('');
                setScheduleErrorMsg('');
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-emerald-800 text-white hover:bg-emerald-900 transition-all shadow-xs"
            >
              <HiCalendarDays className="w-4 h-4" />
              <span>Jadwalkan Kuota Aktif ({activePackages.reduce((acc, p) => acc + (p.remainingSessions ?? 1), 0)} Sesi)</span>
            </button>
          )}

          {viewMode !== 'order' && (
            <button
              onClick={() => {
                setViewMode('order');
                setScheduleSuccessMsg('');
                setScheduleErrorMsg('');
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-white text-emerald-800 border border-emerald-300 hover:bg-emerald-50 transition-all shadow-xs"
            >
              <HiPlus className="w-4 h-4" />
              <span>Beli Paket Baru</span>
            </button>
          )}
        </div>
      </div>

      {/* ========================================================
          INFO BANNER ALUR RESMI KLUB
          ======================================================== */}
      <div className="p-4 bg-emerald-50 border border-emerald-200/80 rounded-2xl flex items-start gap-3">
        <HiInformationCircle className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
        <div className="text-xs text-emerald-950 leading-relaxed">
          <p className="font-bold">Ketentuan & Alur Pemesanan Resmi Volta Tenis Club</p>
          <p className="text-emerald-800 mt-0.5">
            <strong>1.</strong> Pilih paket pada Rate Card resmi &bull;{' '}
            <strong>2.</strong> Pilih Coach yang Anda inginkan &bull;{' '}
            <strong>3.</strong> Selesaikan pembayaran via Virtual Account Bank &bull;{' '}
            <strong>4.</strong> <strong>Admin mengonfirmasi pembayaran lunas</strong> &bull;{' '}
            <strong>5.</strong> <strong>Form jadwal sesi latihan langsung muncul untuk diatur sendiri oleh member</strong> (selama jadwal coach tidak bentrok).
          </p>
        </div>
      </div>

      {/* VIEW MODE C: MENUNGGU KONFIRMASI ADMIN */}
      {viewMode === 'pending' && pendingPackages.length > 0 && (
        <div className="space-y-6">
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 sm:p-7 shadow-2xs">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-5 border-b border-amber-200">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                  <HiClock className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-200/70 text-amber-900 border border-amber-300">
                    Status: Menunggu Verifikasi Admin
                  </span>
                  <h2 className="text-base sm:text-lg font-bold text-amber-950 tracking-tight mt-1">
                    Admin Sedang Meninjau Pembayaran Anda
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={handleRefreshStatus}
                disabled={refreshingStatus}
                className="px-4 py-2 bg-white text-amber-900 hover:bg-amber-100/60 border border-amber-300 font-bold text-xs rounded-xl transition-all flex items-center gap-1.5 shadow-2xs self-start sm:self-auto"
              >
                <HiArrowPath className={`w-4 h-4 ${refreshingStatus ? 'animate-spin' : ''}`} />
                <span>{refreshingStatus ? 'Memeriksa...' : 'Cek Status Konfirmasi'}</span>
              </button>
            </div>

            <p className="text-xs sm:text-sm text-amber-900/80 mt-4 leading-relaxed">
              Terima kasih! Bukti transfer paket pelatihan via Virtual Account telah terkirim. Saat ini <strong>Admin sedang meninjau pembayaran Anda</strong>. Begitu diverifikasi lunas, kuota sesi latihan Anda akan langsung aktif dan formulir pemilihan jadwal latihan akan terbuka otomatis.
            </p>

            {/* Daftar Paket yang Sedang Menunggu Konfirmasi */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-5">
              {pendingPackages.map((pkg) => (
                <div
                  key={pkg.id}
                  className="bg-white rounded-2xl p-5 border border-amber-200 shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm">{pkg.packageName}</h3>
                      <p className="text-xs text-emerald-800 font-bold mt-0.5">
                        Coach: {pkg.coachName}
                      </p>
                    </div>
                    <span className="font-bold text-slate-900 text-sm">
                      {formatCurrency(pkg.packagePrice || pkg.paidAmount)}
                    </span>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <span className="font-mono text-xs bg-slate-100 px-2.5 py-1 rounded-lg font-bold text-slate-700">
                      VA {pkg.paymentBank}: {pkg.vaNumber}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={`https://wa.me/6282176938986?text=${encodeURIComponent(
                          `Halo Admin Volta Tennis Club, saya ingin mengirimkan bukti transfer pembayaran paket latihan:\n\n- Nama: ${userProfile?.displayName || 'Member'}\n- Paket: ${pkg.packageName}\n- Nominal: ${formatCurrency(pkg.packagePrice || pkg.paidAmount)}\n- Bank: ${pkg.paymentBank}\n- No. VA: ${pkg.vaNumber}\n\nMohon diverifikasi agar form jadwal sesi latihan dapat aktif. Terima kasih!`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5"
                      >
                        <HiChatBubbleLeftRight className="w-4 h-4" />
                        <span>Kirim Bukti ke WhatsApp</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => handleInstantConfirmPending(pkg.id)}
                        className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5"
                        title="Simulasi verifikasi instan untuk demo pengujian"
                      >
                        <HiShieldCheck className="w-4 h-4 text-emerald-700" />
                        <span>Simulasi Verifikasi (Demo)</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 pt-4 border-t border-amber-200/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-amber-900/70">
              <span>Admin biasanya memverifikasi dalam beberapa menit di jam operasional.</span>
              <button
                type="button"
                onClick={() => setViewMode('order')}
                className="font-bold underline text-amber-950 hover:text-black"
              >
                Ingin pesan paket tambahan?
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          VIEW MODE A: PESAN & BAYAR PAKET RATE CARD (ORDER VIEW)
          TIDAK MENAMPILKAN FORM TANGGAL & JAM SEBELUM PAKET DIPESAN & DIBAYAR!
          ========================================================================= */}
      {viewMode === 'order' && (
        <div className="space-y-8 animate-in fade-in duration-200">
          {/* LANGKAH 1: PILIH PAKET LATIHAN DARI RATE CARD */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-7 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-5 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-full bg-emerald-800 text-white font-bold text-xs flex items-center justify-center shrink-0">
                  1
                </span>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                    Pilih Paket Pelatihan (Official Rate Card)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Pilih paket sesuai kategori kebutuhan latihan Anda (Coaching Basecamp, Coaching Out Basecamp, atau Junior Class).
                  </p>
                </div>
              </div>

              {/* Tab Filter Kategori Rate Card */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                {[
                  { id: 'all', label: 'Semua Kategori' },
                  { id: 'head_coach', label: 'Head Coach Abdi' },
                  { id: 'basecamp', label: 'Coaching Basecamp' },
                  { id: 'out_basecamp', label: 'Coaching Out Basecamp' },
                  { id: 'junior', label: 'Junior' },
                  ...(extraPackages.length > 0 ? [{ id: 'extra', label: 'Paket Lainnya' }] : []),
                ].map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat.id);
                      if (cat.id !== 'all') {
                        const targetSection = packageCategorySections.find((s) => s.id === cat.id);
                        const firstInCat = targetSection?.packages?.[0];
                        if (firstInCat && selectedPackage?.id !== firstInCat.id) {
                          setSelectedPackage(firstInCat);
                        }
                      }
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
                      selectedCategory === cat.id
                        ? 'bg-emerald-800 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Bagian Paket per Kategori (Coaching Basecamp -> Coaching Out Basecamp -> Junior) */}
            <div className="space-y-10 mt-6">
              {visibleCategorySections.map((section, idx) => (
                <div key={section.id} className={idx > 0 ? 'pt-8 border-t border-slate-200' : ''}>
                  {/* Heading Kategori Paket */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <h3 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                          {section.title}
                        </h3>
                        <span className={`text-[10px] sm:text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${section.badgeClass}`}>
                          {section.badge}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        {section.subtitle}
                      </p>
                    </div>
                    <span className="text-xs font-bold text-slate-400 self-start sm:self-auto">
                      {section.packages.length} Paket
                    </span>
                  </div>

                  {/* Grid Kartu Paket (1 2 3) */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {section.packages.map((pkg) => {
                      const isSelected = selectedPackage?.id === pkg.id;
                      return (
                        <div
                          key={pkg.id}
                          onClick={() => setSelectedPackage(pkg)}
                          className={`rounded-xl p-5 border cursor-pointer transition-colors flex flex-col justify-between relative ${
                            isSelected
                              ? 'border-emerald-700 bg-emerald-50/50 shadow-2xs ring-1 ring-emerald-700/30'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          {/* Header Kartu */}
                          <div>
                            <div className="flex items-start justify-between gap-2 mb-3">
                              <span
                                className={`text-xs font-semibold uppercase tracking-wider px-2 py-0.5 rounded border ${
                                  isSelected
                                    ? 'bg-emerald-700 text-white border-emerald-700'
                                    : 'bg-slate-100 text-slate-700 border-slate-200'
                                }`}
                              >
                                {pkg.badge || pkg.categoryName}
                              </span>

                              <div
                                className={`w-4 h-4 rounded-full flex items-center justify-center border transition-colors ${
                                  isSelected
                                    ? 'bg-emerald-700 border-emerald-700 text-white'
                                    : 'border-slate-300 bg-white'
                                }`}
                              >
                                {isSelected && <HiCheck className="w-3 h-3 stroke-[3]" />}
                              </div>
                            </div>

                            <h3 className="text-sm font-bold text-slate-900 leading-snug">
                              {pkg.name}
                            </h3>

                            <div className="mt-3 flex items-baseline gap-1.5">
                              <span className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                                {formatCurrency(pkg.price)}
                              </span>
                              <span className="text-xs text-slate-400 font-medium">
                                / {pkg.sessionCount} Sesi
                              </span>
                            </div>

                            <div className="mt-2 text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
                              <HiClock className="w-3.5 h-3.5" />
                              <span>{pkg.duration}</span>
                              <span className="text-slate-300">•</span>
                              <span className="truncate">{pkg.courtNote}</span>
                            </div>

                            <p className="text-xs text-slate-500 mt-2.5 leading-relaxed line-clamp-2">
                              {pkg.description}
                            </p>

                            {/* List Fitur Unggulan */}
                            <ul className="mt-4 pt-3 border-t border-slate-100 space-y-1 text-xs text-slate-600">
                              {pkg.features.map((feat, idx) => (
                                <li key={idx} className="flex items-start gap-1.5">
                                  <span className="text-emerald-700 shrink-0">•</span>
                                  <span className="truncate">{feat}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          {/* Tombol Pilih */}
                          <div className="mt-5 pt-3">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedPackage(pkg);
                              }}
                              className={`w-full py-2.5 rounded-lg text-xs font-bold transition-colors ${
                                isSelected
                                  ? 'bg-emerald-800 text-white shadow-2xs'
                                  : 'bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-emerald-900'
                              }`}
                            >
                              {isSelected ? '✓ Paket Terpilih' : 'Pilih Paket Ini'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Banner Ringkasan Rain Policy & Link Brosur */}
            <div className="mt-6 pt-5 border-t border-slate-100">
              <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0 mt-0.5">
                    <HiInformationCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                      Ketentuan Rain Policy Lapangan Outdoor &amp; Verifikasi Manual Admin
                    </h4>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      &bull; <strong>Hujan &lt; 15 Menit:</strong> Free reschedule di web &mdash; Coach lapor &amp; Admin verifikasi, sistem otomatis mengembalikan kuota sesi hari itu.<br />
                      &bull; <strong>Hujan 15–30 Menit:</strong> Member membayar setengah (1/2) harga paket per hari secara manual melalui Admin, kuota sesi tetap utuh.<br />
                      &bull; <strong>Hujan &gt; 30–60 Menit:</strong> Paket sesi per hari otomatis terpakai penuh / hangus oleh sistem.
                    </p>
                  </div>
                </div>
                <Link
                  to="/dashboard/rate-card"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-white text-emerald-800 border border-emerald-300 hover:bg-emerald-50 transition-all shrink-0 shadow-2xs self-start md:self-auto"
                >
                  <HiDocumentText className="w-4 h-4" />
                  <span>Scan Brosur Asli</span>
                </Link>
              </div>
            </div>
          </div>

          {/* LANGKAH 2: PEMBAYARAN PAKET VIA VIRTUAL ACCOUNT */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-7 shadow-2xs">
            <div className="flex items-center gap-3 pb-5 border-b border-slate-100">
              <span className="w-7 h-7 rounded-full bg-emerald-800 text-white font-bold text-xs flex items-center justify-center shrink-0">
                2
              </span>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                  Selesaikan Pembayaran Paket (Virtual Account Bank)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Bayar sesuai harga paket Rate Card untuk diteruskan ke Admin guna verifikasi pelunasan.
                </p>
              </div>
            </div>

            {/* Rincian Pesanan Singkat */}
            <div className="mt-6 p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Ringkasan Paket
                </span>
                <p className="text-sm sm:text-base font-bold text-slate-900">
                  {selectedPackage?.name}
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Kuota: <span className="font-bold text-slate-800">{selectedPackage?.sessionCount} Pertemuan / Sesi</span> &bull; Durasi: <span className="font-bold text-slate-800">{selectedPackage?.duration}</span>
                </p>
                {selectedPackage?.packageType === 'junior_group' || selectedPackage?.id === 'rc_junior_group' ? (
                  <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-300 text-[11px] font-semibold text-amber-950">
                    <HiInformationCircle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                    <span>Khusus Junior Non-Private: Pelatih ditentukan langsung oleh Admin Volta (member tidak dapat memilih pelatih).</span>
                  </div>
                ) : (
                  <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-900">
                    <HiInformationCircle className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span>
                      {selectedPackage?.packageType === 'junior_private' || selectedPackage?.id === 'rc_junior_private'
                        ? 'Khusus Junior Private: Anda bebas memilih pelatih resmi Volta saat mengatur jadwal sesi latihan.'
                        : 'Pelatih (Coach) akan Anda pilih saat mengatur jadwal setiap sesi latihan.'}
                    </span>
                  </div>
                )}
              </div>

              <div className="text-left md:text-right pt-3 md:pt-0 border-t md:border-t-0 border-slate-200">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Total Tagihan Lunas
                </span>
                <span className="text-2xl font-bold text-emerald-800 tracking-tight block">
                  {formatCurrency(selectedPackage?.price || 0)}
                </span>
              </div>
            </div>

            {/* Pilihan Bank VA */}
            <div className="mt-6">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Pilih Bank Virtual Account
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {VA_BANKS.map((bank) => (
                  <button
                    key={bank.id}
                    type="button"
                    onClick={() => setSelectedBank(bank.id)}
                    className={`p-3.5 rounded-2xl border-2 text-center font-bold text-xs transition-all flex flex-col items-center justify-center gap-1.5 ${
                      selectedBank === bank.id
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-700/20'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <HiBuildingLibrary className="w-5 h-5 text-emerald-700" />
                    <span>{bank.shortName}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Kotak Virtual Account & Instruksi */}
            <div className="mt-6 p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-950 text-white shadow-lg relative overflow-hidden">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 block">
                    Virtual Account Tujuan ({activeBankObj.shortName})
                  </span>
                  <div className="flex items-center gap-3 mt-1.5">
                    <span className="font-mono text-xl sm:text-2xl font-bold tracking-widest text-white">
                      {currentVaNumber.replace(/(\d{4})/g, '$1 ').trim()}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyVa}
                      className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold transition-colors flex items-center gap-1"
                    >
                      {copiedVa ? (
                        <>
                          <HiCheck className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-emerald-400">Tersalin!</span>
                        </>
                      ) : (
                        <>
                          <HiDocumentDuplicate className="w-3.5 h-3.5" />
                          <span>Salin No. VA</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="text-left sm:text-right">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Atas Nama
                  </span>
                  <span className="text-sm font-bold text-white block mt-0.5">
                    VOLTA TENIS CLUB &bull; {userProfile?.displayName || 'MEMBER'}
                  </span>
                </div>
              </div>

              {/* Rincian Nominal & Tombol Salin */}
              <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-slate-400">Total Pembayaran:</span>
                  <span className="font-bold text-base text-emerald-300">
                    {formatCurrency(selectedPackage?.price || 0)}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyAmount}
                    className="ml-2 text-[11px] underline text-slate-300 hover:text-white"
                  >
                    {copiedAmount ? 'Nominal Tersalin!' : 'Salin Nominal'}
                  </button>
                </div>

                <div className="text-[11px] text-amber-300 font-semibold flex items-center gap-1.5">
                  <HiClock className="w-4 h-4" />
                  <span>Batas Pembayaran: 24 Jam dari Pemesanan</span>
                </div>
              </div>

              {/* Panduan Transfer Collapsible */}
              <div className="mt-5 pt-4 border-t border-white/10">
                <div className="flex items-center gap-2 mb-3">
                  <button
                    type="button"
                    onClick={() => setOpenStepTab('mbanking')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                      openStepTab === 'mbanking'
                        ? 'bg-emerald-700 text-white'
                        : 'bg-white/10 text-slate-300 hover:bg-white/15'
                    }`}
                  >
                    Petunjuk m-Banking
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpenStepTab('atm')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                      openStepTab === 'atm'
                        ? 'bg-emerald-700 text-white'
                        : 'bg-white/10 text-slate-300 hover:bg-white/15'
                    }`}
                  >
                    Petunjuk ATM
                  </button>
                </div>

                <ol className="list-decimal list-inside space-y-1 text-xs text-slate-300 leading-relaxed">
                  {(openStepTab === 'mbanking'
                    ? activeBankObj.mBankingSteps
                    : activeBankObj.atmSteps
                  ).map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>
              </div>
            </div>

            {/* Unggah Bukti Pembayaran Langsung */}
            <div className="mt-5">
              {/* Unggah Bukti Transfer (.jpg/.png/.pdf) */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <p className="text-xs font-bold text-slate-900">
                  Unggah Bukti Transfer di Website (.JPG / .PNG / .PDF)
                </p>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Lampirkan tangkapan layar/struk transfer Anda agar Admin dapat memverifikasi pembayaran lebih cepat.
                </p>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.pdf"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setUploadingProof(true);
                    try {
                      const res = await uploadPaymentProof(file);
                      setProofUrl(res.proofUrl || '');
                      setProofFileName(res.originalName || file.name);
                    } catch (err) {
                      alert(err?.message || 'Gagal mengunggah bukti pembayaran.');
                    } finally {
                      setUploadingProof(false);
                    }
                  }}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-emerald-800 file:text-white hover:file:bg-emerald-900 cursor-pointer"
                />
                {uploadingProof && (
                  <p className="text-xs text-emerald-700 font-semibold">Mengunggah file bukti...</p>
                )}
                {proofUrl && !uploadingProof && (
                  <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs">
                    <span className="font-semibold text-emerald-900 truncate">
                      ✓ {proofFileName || 'Bukti terunggah'}
                    </span>
                    <a
                      href={resolveAssetUrl(proofUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-emerald-800 underline font-bold shrink-0"
                    >
                      Lihat
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Callout Kirim Bukti Transfer ke WhatsApp Admin */}
            <div className="mt-4 p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                  <HiChatBubbleLeftRight className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-emerald-950">
                    Konfirmasi Bukti Transfer via WhatsApp Admin
                  </p>
                  <p className="text-xs text-emerald-800 mt-0.5">
                    Setelah melakukan transfer ke Virtual Account di atas, Anda dapat langsung mengirim bukti transfer ke WhatsApp resmi Volta (0821-7693-8986).
                  </p>
                </div>
              </div>
              <a
                href={`https://wa.me/6282176938986?text=${encodeURIComponent(
                  `Halo Admin Volta Tennis Club, saya ingin mengirimkan bukti transfer pembayaran paket ${selectedPackage?.name} sebesar ${formatCurrency(selectedPackage?.price || 0)} via VA ${selectedBank}.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs rounded-lg transition-colors shrink-0 whitespace-nowrap"
              >
                <HiChatBubbleLeftRight className="w-4 h-4" />
                <span>Kirim Bukti ke WhatsApp</span>
              </a>
            </div>

            {/* Tombol Aksi Konfirmasi Pembayaran */}
            <div className="mt-7 flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-100">
              <div className="text-xs text-slate-500">
                Klik tombol di bawah untuk mengonfirmasi pembayaran lunas dan langsung membuka formulir jadwal sesi latihan Anda bersama coach.
              </div>

              <button
                type="button"
                onClick={handleConfirmAndPayPackage}
                disabled={orderPaymentLoading || !selectedPackage}
                className="w-full sm:w-auto px-8 py-3.5 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-xl text-sm shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {orderPaymentLoading ? (
                  <>
                    <Spinner size="sm" />
                    <span>Memproses Konfirmasi Pembayaran...</span>
                  </>
                ) : (
                  <>
                    <HiShieldCheck className="w-5 h-5" />
                    <span>Konfirmasi Pembayaran VA</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          VIEW MODE B: PENJADWALAN SESI LATIHAN DARI PAKET AKTIF (SCHEDULE VIEW)
          HANYA DITAMPILKAN JIKA PEMBAYARAN TELAH DIKONFIRMASI LUNAS OLEH ADMIN!
          ========================================================================= */}
      {viewMode === 'schedule' && activePackages.length > 0 && (
        <div className="space-y-8 animate-in fade-in duration-200">
          {/* Banner Kartu Paket Aktif Member */}
          <div className="bg-[#163D2B] text-white rounded-xl p-6 sm:p-7 shadow-2xs relative">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 relative z-10">
              <div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-semibold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 mb-2">
                  Lunas Terverifikasi Admin
                </span>
                <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                  {selectedActivePackage?.packageName}
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-emerald-100">
                  <span className="flex items-center gap-1.5">
                    <HiAcademicCap className="w-4 h-4 text-emerald-400" />
                    <span>
                      Coach:{' '}
                      {isHeadCoachPackage
                        ? 'Coach Abdi (Head Coach Volta)'
                        : isJuniorGroupPackage
                        ? 'Ditentukan oleh Admin Volta'
                        : selectedActivePackage?.coachName &&
                          selectedActivePackage.coachName !== 'per_session' &&
                          selectedActivePackage.coachName !== 'Dipilih per Sesi Latihan'
                        ? selectedActivePackage.coachName
                        : 'Dipilih per Sesi Latihan'}
                    </span>
                  </span>
                  <span>•</span>
                  <span className="font-semibold text-emerald-300">
                    Sisa Kuota: {selectedActivePackage?.remainingSessions} Sesi
                  </span>
                  <span>•</span>
                  <span>Lunas via VA {selectedActivePackage?.paymentBank}</span>
                </div>
              </div>

              {/* Pemilih Paket Aktif jika member punya lebih dari 1 paket */}
              {activePackages.length > 1 && (
                <div className="bg-white/10 p-3 rounded-lg border border-white/15">
                  <label className="text-xs font-semibold uppercase tracking-wider text-emerald-300 block mb-1">
                    Pilih Paket yang Digunakan
                  </label>
                  <select
                    value={selectedActivePackage?.id}
                    onChange={(e) => {
                      const found = activePackages.find((p) => p.id === e.target.value);
                      if (found) setSelectedActivePackage(found);
                    }}
                    className="text-xs font-semibold bg-slate-900 text-white rounded-lg px-3 py-2 border border-white/20 focus:outline-none"
                  >
                    {activePackages.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.packageName} ({p.remainingSessions} Sesi)
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Alert Kuota Hampir Habis untuk Member (Hanya untuk paket 10 sesi) */}
          {(selectedActivePackage?.sessionCount || 1) >= 10 &&
            (selectedActivePackage?.remainingSessions ?? 1) <= 2 &&
            (selectedActivePackage?.remainingSessions ?? 1) > 0 && (
            <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-900">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-amber-200 text-amber-900 flex items-center justify-center shrink-0">
                  <HiExclamationTriangle className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide">
                    Kuota Paket Latihan Anda Hampir Habis!
                  </p>
                  <p className="text-xs text-amber-800 mt-0.5">
                    Sisa kuota sesi paket Anda tinggal {selectedActivePackage?.remainingSessions} sesi. Pesan paket baru di Rate Card agar jadwal latihan Anda terus berlanjut.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewMode('order')}
                className="px-4 py-2 bg-amber-700 hover:bg-amber-800 text-white rounded-xl text-xs font-bold shrink-0 shadow-xs transition-all"
              >
                Pesan Paket Baru
              </button>
            </div>
          )}

          {/* Form Pemilihan Lapangan, Tanggal & Jam Sesi Latihan */}
          <form
            onSubmit={handleScheduleSession}
            className="bg-white rounded-xl border border-slate-200 p-6 sm:p-7 shadow-xs space-y-7"
          >
            <div className="border-b border-slate-100 pb-4">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                Atur Sendiri Lokasi Lapangan, Tanggal & Jam Latihan Anda
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Member yang menentukan sendiri lokasi lapangan yang diinginkan (Basecamp Volta atau Out Basecamp), pelatih (coach), dan jadwal sesi latihan.
              </p>
            </div>

            {/* Alert Error / Sukses */}
            {scheduleErrorMsg && (
              <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
                <HiExclamationTriangle className="w-4 h-4 shrink-0" />
                <span>{scheduleErrorMsg}</span>
              </div>
            )}
            {scheduleSuccessMsg && (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                <HiCheckCircle className="w-4 h-4 shrink-0" />
                <span>{scheduleSuccessMsg}</span>
              </div>
            )}

            {/* ========================================================
                LANGKAH 1: PILIH JENIS & LOKASI LAPANGAN (DITENTUKAN MEMBER)
                ======================================================== */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                    1. Tentukan Lapangan Latihan
                  </span>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Pilih apakah ingin berlatih di Lapangan Basecamp resmi Volta atau Lapangan Out Basecamp pilihan Anda.
                  </p>
                </div>
              </div>

              {/* JIKA PAKET HEAD COACH REGULAR: MEMBER MENENTUKAN SENDIRI LAPANGAN (TIDAK ADA IN / OUT BASECAMP) */}
              {isHeadCoachPrivate ? (
                <div className="bg-emerald-50/70 rounded-2xl p-5 border border-emerald-300 space-y-4 animate-in fade-in">
                  <div className="flex items-start gap-3 border-b border-emerald-200 pb-3">
                    <div className="w-8 h-8 rounded-xl bg-emerald-800 text-white flex items-center justify-center shrink-0 mt-0.5">
                      <HiMapPin className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-950">
                        Lapangan Ditentukan Sendiri oleh Member
                      </h4>
                      <p className="text-xs text-emerald-900/90 leading-relaxed mt-0.5">
                        Untuk sesi latihan privat bersama Head Coach Abdi, Anda bebas menentukan sendiri lapangan tenis mana yang ingin dimainkan (contoh: The Racket Club / TRC, lapangan perumahan, atau lapangan tenis pilihan Anda).
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Nama Lapangan */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Nama Lapangan Tenis Pilihan Anda <span className="text-red-500">*</span>
                      </label>
                      <select
                        required
                        value={outBasecampName}
                        onChange={(e) => setOutBasecampName(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700 cursor-pointer"
                      >
                        <option value="" disabled>-- Pilih Rekomendasi Lapangan / Tulis Manual --</option>
                        {OUT_BASECAMP_COURT_OPTIONS.map((courtName, idx) => (
                          <option key={idx} value={courtName}>
                            {idx + 1}. {courtName}
                          </option>
                        ))}
                        <option value="Lainnya">Lainnya (Ketik Manual Nama Lapangan)</option>
                      </select>

                      {outBasecampName === 'Lainnya' && (
                        <input
                          type="text"
                          required
                          value={customOutBasecampName}
                          onChange={(e) => setCustomOutBasecampName(e.target.value)}
                          placeholder="Ketikkan nama lapangan tenis pilihan Anda..."
                          className="mt-2 w-full px-3.5 py-2.5 rounded-xl border border-emerald-300 text-xs sm:text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
                        />
                      )}
                    </div>

                    {/* Alamat Lapangan */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Alamat / Lokasi Lengkap Lapangan <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={outBasecampAddress}
                        onChange={(e) => setOutBasecampAddress(e.target.value)}
                        placeholder="Contoh: Jl. Mustang No. 1 / TRC The Racket Club"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
                      />
                    </div>
                  </div>

                  {/* Catatan Lapangan */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Catatan Tambahan Lapangan <span className="text-slate-400 font-normal">(Nomor court, patokan, dll)</span>
                    </label>
                    <textarea
                      rows={2}
                      value={outBasecampDescription}
                      onChange={(e) => setOutBasecampDescription(e.target.value)}
                      placeholder="Contoh: Lapangan Indoor Court 1, atas nama Budi..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700 resize-none"
                    />
                  </div>

                  <div className="p-3 bg-white rounded-xl border border-emerald-200 text-xs text-emerald-900 leading-relaxed">
                    <strong>Fasilitas Termasuk:</strong> Bola tenis, raket latihan, dan ballboy sudah disediakan oleh Head Coach Abdi.
                  </div>
                </div>
              ) : isHeadCoachPerf ? (
                /* JIKA PAKET JUNIOR & SENIOR PERFORMANCE CLASS HEAD COACH ABDI */
                <div className="bg-emerald-950/10 rounded-2xl p-5 border border-emerald-800/30 space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-xl bg-emerald-800 text-white flex items-center justify-center shrink-0 mt-0.5">
                      <HiMapPin className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-950">
                        Khusus In Basecamp - Lapangan Kosek Polonia
                      </h4>
                      <p className="text-xs text-slate-600 leading-relaxed mt-0.5">
                        Kelas Junior & Senior Performance Class bersama Head Coach Abdi khusus dilaksanakan di <strong>In Basecamp Volta (Kosek Polonia)</strong> setiap hari <strong>Senin & Jumat pukul 17.00 – 19.00 WIB</strong>.
                      </p>
                      <p className="text-xs text-emerald-800 font-semibold mt-1">
                        Fasilitas lapangan basecamp, bola tenis, dan asisten pelatih sudah termasuk dalam paket.
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                /* REGULAR PACKAGES: BASECAMP VS OUT BASECAMP */
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      disabled={isOutBasecampOnlyPackage}
                      onClick={() => {
                        if (!isOutBasecampOnlyPackage) {
                          setSelectedCourtType('basecamp');
                        }
                      }}
                      className={`p-4 rounded-2xl border text-left transition-all ${
                        isOutBasecampOnlyPackage
                          ? 'opacity-40 cursor-not-allowed bg-slate-100 border-slate-200 text-slate-400'
                          : selectedCourtType === 'basecamp'
                          ? 'bg-emerald-900 text-white border-emerald-900 shadow-md ring-2 ring-emerald-500/20'
                          : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-emerald-400">Basecamp</span>
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                            isOutBasecampOnlyPackage
                              ? 'bg-slate-200 text-slate-500'
                              : selectedCourtType === 'basecamp'
                              ? 'bg-emerald-700 text-white'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {isOutBasecampOnlyPackage ? 'Terkunci untuk Paket Ini' : '3 Lokasi • 4 Court'}
                        </span>
                      </div>
                      <h4 className="text-sm font-extrabold leading-snug">
                        Lapangan Basecamp Volta
                      </h4>
                      <p
                        className={`text-xs mt-1 leading-relaxed ${
                          isOutBasecampOnlyPackage
                            ? 'text-slate-400'
                            : selectedCourtType === 'basecamp'
                            ? 'text-emerald-100'
                            : 'text-slate-500'
                        }`}
                      >
                        {isOutBasecampOnlyPackage
                          ? 'Paket Out Basecamp tidak bisa bermain di Basecamp resmi Volta.'
                          : 'Tersedia di Lapangan Kosek (2 court), Emerald (1 court), dan Karya (1 court).'}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedCourtType('out_basecamp')}
                      className={`p-4 rounded-2xl border text-left transition-all ${
                        selectedCourtType === 'out_basecamp'
                          ? 'bg-purple-950 text-white border-purple-900 shadow-md ring-2 ring-purple-500/20'
                          : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-purple-300">Out Basecamp</span>
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                            selectedCourtType === 'out_basecamp'
                              ? 'bg-purple-800 text-white'
                              : 'bg-purple-100 text-purple-800'
                          }`}
                        >
                          Pilihan Sendiri
                        </span>
                      </div>
                      <h4 className="text-sm font-extrabold leading-snug">
                        Lapangan Out Basecamp
                      </h4>
                      <p
                        className={`text-xs mt-1 leading-relaxed ${
                          selectedCourtType === 'out_basecamp' ? 'text-purple-100' : 'text-slate-500'
                        }`}
                      >
                        Bebas menentukan lapangan selain Volta. Wajib menuliskan nama & alamat/deskripsi lapangan.
                      </p>
                    </button>
                  </div>

                  {/* Banner Penjelasan Aturan Lapangan */}
                  {isOutBasecampOnlyPackage ? (
                    <div className="p-3.5 bg-purple-50 border border-purple-200 rounded-xl flex items-start gap-2.5 text-xs text-purple-950">
                      <HiInformationCircle className="w-5 h-5 text-purple-700 shrink-0 mt-0.5" />
                      <p>
                        <strong>Khusus Paket Out Basecamp:</strong> Paket ini dirancang khusus untuk latihan di lapangan luar pilihan Anda dan tidak berlaku di Basecamp yang disediakan Volta. Biaya sewa lapangan luar ditanggung secara mandiri oleh member.
                      </p>
                    </div>
                  ) : selectedCourtType === 'out_basecamp' ? (
                    <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2.5 text-xs text-amber-950">
                      <HiInformationCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                      <p>
                        <strong>Catatan Out Basecamp:</strong> Anda menggunakan Paket Basecamp di lapangan luar. Sesi pelatih tetap terjamin, namun biaya sewa lapangan luar di luar dari Volta / member yang membayar pribadi sewa lapangan tersebut.
                      </p>
                    </div>
                  ) : null}
                </>
              )}

              {/* OPSI A: PILIHAN LAPANGAN BASECAMP RESMI VOLTA */}
              {!isHeadCoachPrivate && !isHeadCoachPerf && selectedCourtType === 'basecamp' && (
                <div className="bg-slate-50/90 rounded-2xl p-5 border border-slate-200/90 space-y-4 animate-in fade-in">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                        Pilih Salah Satu Lapangan Basecamp
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Member menentukan di lapangan mana sesi latihan akan dilaksanakan:
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-100 text-emerald-900 text-[11px] font-bold">
                      <span>💡 Kapasitas:</span>
                      <span>1 Lapangan = Maks. 2 Coach & 2 Member Berbeda</span>
                    </div>
                  </div>

                  {/* 3 Tempat Basecamp Volta (Kosek: Outdoor, Emerald: Outdoor, Karya: Indoor) */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4.5 items-stretch">
                    {VOLTA_BASECAMP_LOCATIONS.map((loc) => {
                      const isLocationActive = loc.courts.some(
                        (c) => c.id === selectedBasecampCourt?.id
                      );

                      return (
                        <div
                          key={loc.id}
                          className={`rounded-2xl border p-4 sm:p-5 flex flex-col justify-between transition-all duration-200 ${
                            isLocationActive
                              ? loc.isIndoor
                                ? 'bg-gradient-to-b from-blue-50/40 via-white to-blue-50/20 border-blue-400 ring-2 ring-blue-500/20 shadow-sm'
                                : 'bg-gradient-to-b from-emerald-50/40 via-white to-emerald-50/20 border-emerald-500 ring-2 ring-emerald-500/20 shadow-sm'
                              : loc.isIndoor
                              ? 'bg-white border-blue-100 hover:border-blue-200 shadow-2xs'
                              : 'bg-white border-slate-200/90 hover:border-slate-300 shadow-2xs'
                          }`}
                        >
                          {/* Bagian Atas: Kategori, Jumlah Lapangan, Nama & Deskripsi */}
                          <div>
                            {/* Header Tag - Presisi 1 Baris & Rata Sama Tinggi di Semua Kartu */}
                            <div className="flex items-center justify-between gap-2 mb-2.5 h-6">
                              {loc.isIndoor ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-900 border border-blue-200 shadow-2xs whitespace-nowrap shrink-0">
                                  <span>🏢 Indoor</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200 shadow-2xs whitespace-nowrap shrink-0">
                                  <span>☀️ Outdoor</span>
                                </span>
                              )}
                              <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-md whitespace-nowrap shrink-0">
                                {loc.courtCount} Lapangan
                              </span>
                            </div>

                            {/* Nama Lapangan & Indikator Khusus */}
                            <div className="flex items-center gap-2 flex-wrap min-h-[26px]">
                              <h5 className="font-bold text-slate-900 text-base leading-tight">
                                {loc.name}
                              </h5>
                              {loc.isIndoor && (
                                <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200 whitespace-nowrap">
                                  Bebas Hujan
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400 mt-1 truncate">{loc.address}</p>

                            <p className="text-xs text-slate-500 mt-2 leading-relaxed min-h-[36px] line-clamp-2">
                              {loc.description}
                            </p>

                            {/* Jadwal Operasional Resmi Admin Volta */}
                            {(() => {
                              const dynamicDescriptions = basecampConfig[loc.id]?.scheduleDescriptions?.map(
                                (s) => `${s.daysText}: pukul ${s.timeText}`
                              ) || loc.scheduleSummary || [];
                              const closedNote = basecampConfig[loc.id]?.closedDaysText;

                              return (
                                <div className="mt-2.5 p-2.5 bg-emerald-50/70 border border-emerald-200/80 rounded-xl space-y-1">
                                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-950">
                                    <HiClock className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                                    <span>Jadwal Resmi Admin:</span>
                                  </div>
                                  <ul className="text-[10.5px] text-slate-600 pl-4 list-disc space-y-0.5">
                                    {dynamicDescriptions.map((s, idx) => (
                                      <li key={idx} className="leading-snug font-medium text-slate-700">{s}</li>
                                    ))}
                                    {closedNote && (
                                      <li className="leading-snug font-medium text-slate-400">{closedNote}</li>
                                    )}
                                  </ul>
                                </div>
                              );
                            })()}
                          </div>

                          {/* Bagian Bawah: Tombol Pilihan Court */}
                          <div className="mt-4 pt-3.5 border-t border-slate-100 space-y-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                              Pilih Court / Lapangan:
                            </span>

                            {loc.courts.map((court) => {
                              const isSelected = selectedBasecampCourt?.id === court.id;
                              return (
                                <button
                                  key={court.id}
                                  type="button"
                                  onClick={() => setSelectedBasecampCourt(court)}
                                  className={`w-full p-3 rounded-xl border text-left transition-all duration-150 flex items-center justify-between group ${
                                    isSelected
                                      ? court.isIndoor
                                        ? 'bg-blue-900 text-white border-blue-900 shadow-md ring-2 ring-blue-600/30'
                                        : 'bg-emerald-800 text-white border-emerald-800 shadow-md ring-2 ring-emerald-600/30'
                                      : 'bg-slate-50/80 hover:bg-slate-100/90 text-slate-800 border-slate-200 hover:border-slate-300'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <span
                                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                        isSelected
                                          ? 'bg-emerald-300 shadow-xs'
                                          : court.isIndoor
                                          ? 'bg-blue-500'
                                          : 'bg-emerald-500'
                                      }`}
                                    />
                                    <div className="min-w-0">
                                      <span className="font-extrabold text-xs sm:text-sm block leading-tight truncate">
                                        Court {court.courtNumber || 1}
                                      </span>
                                      <span
                                        className={`text-[10px] font-medium block mt-0.5 truncate ${
                                          isSelected ? 'text-white/80' : 'text-slate-400'
                                        }`}
                                      >
                                        Hard Court &bull; Maks. 2 Sesi
                                      </span>
                                    </div>
                                  </div>

                                  {isSelected ? (
                                    <span
                                      className={`shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-lg flex items-center gap-1 shadow-2xs ${
                                        court.isIndoor
                                          ? 'bg-blue-800 text-blue-100 border border-blue-700'
                                          : 'bg-emerald-700 text-emerald-100 border border-emerald-600'
                                      }`}
                                    >
                                      <HiCheck className="w-3.5 h-3.5" />
                                      <span>Terpilih</span>
                                    </span>
                                  ) : (
                                    <span className="shrink-0 text-[10px] font-bold text-slate-600 bg-white border border-slate-200 px-2.5 py-1 rounded-lg group-hover:border-emerald-500 group-hover:text-emerald-800 group-hover:bg-emerald-50/30 transition-all shadow-2xs">
                                      Pilih
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Summary Bar Lapangan Terpilih */}
                  <div className="p-3.5 rounded-2xl bg-white border border-slate-200/90 text-xs text-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <div
                        className={`w-3 h-3 rounded-full shrink-0 ${
                          selectedBasecampCourt?.isIndoor ? 'bg-blue-500' : 'bg-emerald-500'
                        }`}
                      />
                      <span className="text-slate-500">Lapangan Terpilih:</span>
                      <strong className="text-slate-900 font-extrabold text-sm">
                        {selectedBasecampCourt?.name}
                      </strong>
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded-md ${
                          selectedBasecampCourt?.isIndoor
                            ? 'bg-blue-100 text-blue-900 border border-blue-200'
                            : 'bg-amber-100 text-amber-900 border border-amber-200'
                        }`}
                      >
                        {selectedBasecampCourt?.isIndoor ? 'Indoor (Bebas Hujan)' : 'Outdoor (Aturan Hujan)'}
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-500 flex items-center gap-1.5 self-start sm:self-auto">
                      <HiShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                      <span>Sistem anti-bentrok aktif (maks. 2 sesi bersamaan)</span>
                    </div>
                  </div>

                  {/* ========================================================
                      KETENTUAN CUACA / KEBIJAKAN HUJAN LAPANGAN OUTDOOR
                      ======================================================== */}
                  <div className="rounded-2xl p-4 bg-gradient-to-r from-amber-50/90 via-sky-50/60 to-emerald-50/70 border border-amber-200/90 space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                        <HiInformationCircle className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h5 className="text-xs sm:text-sm font-extrabold text-slate-900">
                            Ketentuan Cuaca / Kebijakan Hujan di Lapangan Outdoor
                          </h5>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                            Khusus Kosek & Emerald
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 leading-relaxed mt-0.5">
                          Jika saat member sedang bermain di lapangan outdoor tiba-tiba turun hujan, berlaku ketentuan resmi klub sebagai berikut:
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
                      {/* Aturan 1: Hujan < 15 menit */}
                      <div className="bg-white/95 p-3.5 rounded-xl border border-emerald-200 space-y-1.5 shadow-2xs">
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold text-emerald-950 text-xs">1. Hujan &lt; 15 Menit</span>
                          <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full border border-emerald-300">
                            Free Reschedule
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 leading-relaxed">
                          Jika saat latihan berlangsung di bawah 15 menit lalu turun hujan, Coach melapor dan Admin memverifikasi di sistem. <strong>Sistem otomatis mengembalikan kuota paket hari itu</strong> sehingga member dapat langsung menentukan dan membuat jadwal ulang (reschedule) secara free di web.
                        </p>
                      </div>

                      {/* Aturan 2: Hujan 15 - 30 menit */}
                      <div className="bg-white/95 p-3.5 rounded-xl border border-amber-200 space-y-1.5 shadow-2xs">
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold text-amber-950 text-xs">2. Hujan 15 - 30 Menit</span>
                          <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full border border-amber-300">
                            Bayar 1/2 via Admin
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 leading-relaxed">
                          Coach melaporkan hujan di menit ke-15 sampai 30, lalu Admin memverifikasi manual. Member <strong>membayar setengah (1/2) iuran sesuai harga paket per hari secara manual melalui Admin</strong> agar kuota sesi paket hari itu dikembalikan utuh.
                        </p>
                      </div>

                      {/* Aturan 3: Hujan > 30 - 60 menit */}
                      <div className="bg-white/95 p-3.5 rounded-xl border border-slate-200 space-y-1.5 shadow-2xs">
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold text-slate-800 text-xs">3. Hujan &gt; 30 - 60 Menit</span>
                          <span className="text-[10px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full border border-slate-300">
                            Paket Hangus
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 leading-relaxed">
                          Jika hujan turun setelah latihan berjalan di atas 30 hingga 60 menit, Coach melapor dan Admin memverifikasi. <strong>Paket sesi (per hari) yang dipakai otomatis hangus / terpakai penuh oleh sistem</strong> tanpa pengembalian kuota.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-[11px] text-slate-700 bg-white/80 p-2.5 rounded-xl border border-blue-200">
                      <span className="font-bold text-blue-900 shrink-0">Ingin Bebas dari Risiko Hujan?</span>
                      <span>Pilih <strong>Lapangan Karya (Indoor)</strong> untuk berlatih dengan nyaman tanpa khawatir gangguan cuaca hujan.</span>
                    </div>
                  </div>
                </div>
              )}

              {/* OPSI B: LAPANGAN OUT BASECAMP (MEMBER WAJIB MENGISI DESKRIPSI LENGKAP) */}
              {!isHeadCoachPrivate && !isHeadCoachPerf && selectedCourtType === 'out_basecamp' && (
                <div className="bg-purple-50/60 rounded-2xl p-5 border border-purple-200/90 space-y-4 animate-in fade-in">
                  <div className="flex items-start gap-3 border-b border-purple-100 pb-3">
                    <div className="w-8 h-8 rounded-xl bg-purple-200 text-purple-900 flex items-center justify-center shrink-0 mt-0.5">
                      <HiMapPin className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-purple-950">
                        Detail Lapangan Out Basecamp Pilihan Anda
                      </h4>
                      <p className="text-xs text-purple-900/80 leading-relaxed mt-0.5">
                        Member wajib membuat deskripsi lapangan yang diinginkan dengan menyertakan nama dan alamat lengkap lapangan agar Coach dapat hadir tepat waktu.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Nama Lapangan */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Nama Lapangan Out Basecamp <span className="text-red-500">*</span>
                      </label>
                      <select
                        required
                        value={outBasecampName}
                        onChange={(e) => setOutBasecampName(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-purple-600 cursor-pointer"
                      >
                        <option value="" disabled>-- Pilih Lapangan Out Basecamp --</option>
                        {OUT_BASECAMP_COURT_OPTIONS.map((courtName, idx) => (
                          <option key={idx} value={courtName}>
                            {idx + 1}. {courtName}
                          </option>
                        ))}
                        <option value="Lainnya">Lainnya (Tulis Manual Nama Lapangan)</option>
                      </select>

                      {outBasecampName === 'Lainnya' && (
                        <input
                          type="text"
                          required
                          value={customOutBasecampName}
                          onChange={(e) => setCustomOutBasecampName(e.target.value)}
                          placeholder="Ketikkan nama lapangan tenis pilihan Anda..."
                          className="mt-2 w-full px-3.5 py-2.5 rounded-xl border border-purple-300 text-xs sm:text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-purple-600"
                        />
                      )}
                    </div>

                    {/* Alamat Lapangan */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Alamat / Lokasi Lengkap Lapangan <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={outBasecampAddress}
                        onChange={(e) => setOutBasecampAddress(e.target.value)}
                        placeholder="Contoh: Jl. Putri Hijau No. 1, Medan Barat"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-purple-600"
                      />
                    </div>
                  </div>

                  {/* Deskripsi Lapangan Wajib */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Deskripsi Lapangan & Petunjuk Khusus <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      rows={2}
                      required
                      value={outBasecampDescription}
                      onChange={(e) => setOutBasecampDescription(e.target.value)}
                      placeholder="Contoh: Lapangan nomor 2, hard court dekat kantin. Iuran sewa lapangan luar diurus langsung oleh member."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-purple-600"
                    />
                    <p className="text-[11px] text-purple-800/80 mt-1">
                      * Pastikan ketersediaan lapangan sewa di lokasi Anda telah dikonfirmasi sebelum menjadwalkan sesi bersama coach.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* ========================================================
                LANGKAH 2: PILIH PELATIH (COACH) UNTUK SESI INI
                ======================================================== */}
            <div className="space-y-4 pt-4 border-t border-slate-100">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                    2. Pelatih (Coach) Sesi Latihan
                  </span>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {isHeadCoachPackage
                      ? 'Paket Anda didampingi langsung secara eksklusif oleh Coach Abdi (Head Coach Volta Tennis Club).'
                      : isJuniorGroupPackage
                      ? 'Khusus Junior Non-Private (Group Class), pelatih ditentukan langsung oleh Admin Volta (member tidak dapat memilih pelatih).'
                      : 'Pilih coach yang Anda inginkan untuk mendampingi sesi kali ini. Jam latihan di bawah akan otomatis menyesuaikan jadwal coach yang Anda pilih.'}
                  </p>
                </div>
                {!isJuniorGroupPackage && !isHeadCoachPackage && (
                  <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-3 py-1 rounded-xl border border-emerald-100 self-start sm:self-auto">
                    {coaches.length} Pelatih Aktif
                  </span>
                )}
              </div>

              {isHeadCoachPackage ? (
                /* Card Khusus Terkunci: Head Coach Abdi */
                <div className="rounded-2xl p-5 border-2 border-emerald-500 bg-gradient-to-r from-[#172B1F] via-[#102016] to-[#0A160F] text-white shadow-md relative overflow-hidden">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-emerald-400 shrink-0 bg-black/40 shadow-inner">
                        <img
                          src="/images/ratecard-headcoach.jpg"
                          alt="Coach Abdi"
                          className="w-full h-full object-cover object-top"
                        />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            HEAD COACH RESMI VOLTA
                          </span>
                          <span className="text-[10px] font-bold text-amber-300 bg-amber-400/10 px-2 py-0.5 rounded-full border border-amber-400/20">
                            Juara Selekda PON Sumut
                          </span>
                        </div>
                        <h4 className="text-base sm:text-lg font-bold text-white mt-1">
                          Coach Abdi (Head Coach)
                        </h4>
                        <p className="text-xs text-emerald-200 mt-0.5">
                          Eks Peringkat #27 Ganda Putra & #53 Tunggal Putra Indonesia &bull; Fee included: Ball, Racket & Ballboy
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-2 self-start sm:self-auto">
                      <span className="px-3.5 py-2 rounded-xl bg-emerald-400 text-slate-950 font-bold text-xs shadow-xs flex items-center gap-1.5">
                        <HiCheck className="w-4 h-4 text-slate-950 stroke-[3]" />
                        <span>Head Coach Terpilih</span>
                      </span>
                    </div>
                  </div>
                </div>
              ) : isJuniorGroupPackage ? (
                /* Card Khusus Terkunci: Junior Non-Private -> Ditentukan oleh Admin */
                <div className="rounded-2xl p-5 border-2 border-sky-400 bg-gradient-to-r from-sky-950 via-sky-900 to-cyan-950 text-white shadow-md relative overflow-hidden">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start sm:items-center gap-3.5">
                      <div className="w-12 h-12 rounded-2xl bg-sky-500/20 border border-sky-400/40 text-sky-300 flex items-center justify-center shrink-0 text-xs font-bold uppercase shadow-inner">
                        Junior
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-bold text-sm sm:text-base text-white">
                            Pelatih Ditentukan oleh Admin Volta
                          </h4>
                          <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 shadow-xs">
                            Junior Group Class
                          </span>
                        </div>
                        <p className="text-xs text-sky-100/90 mt-1 max-w-2xl leading-relaxed">
                          Untuk program <strong>Junior Non-Private</strong>, member tidak memilih pelatih. Manajemen Admin Volta akan menentukan dan menugaskan pelatih berlisensi klub yang mendampingi sesi anak pada jadwal yang dipilih.
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-2 self-start sm:self-auto">
                      <span className="px-3.5 py-2 rounded-xl bg-sky-400 text-sky-950 font-bold text-xs shadow-xs flex items-center gap-1.5">
                        <HiCheck className="w-4 h-4 stroke-[3]" />
                        <span>Otomatis Ditugaskan Admin</span>
                      </span>
                    </div>
                  </div>
                </div>
              ) : coaches.length === 0 ? (
                <div className="py-6 text-center text-slate-400 text-xs bg-slate-50 rounded-2xl border border-slate-200">
                  Belum ada pelatih yang terdaftar. Anda dapat memilih opsi Rekomendasi Admin Volta.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {/* Opsi Khusus: Ditentukan oleh Admin Volta */}
                  <div
                    onClick={() => setSelectedCoachForSession(AUTO_ADMIN_COACH)}
                    className={`col-span-1 sm:col-span-2 lg:col-span-3 rounded-2xl p-4 border-2 cursor-pointer transition-all duration-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 group ${
                      selectedCoachForSession?.id === 'auto_by_admin'
                        ? 'border-emerald-600 bg-emerald-900 text-white shadow-md ring-2 ring-emerald-500/30'
                        : 'border-emerald-200 bg-emerald-50/50 hover:bg-emerald-50 text-slate-900 hover:border-emerald-300'
                    }`}
                  >
                    <div className="flex items-start sm:items-center gap-3.5">
                      <div
                        className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 text-lg font-bold shadow-inner ${
                          selectedCoachForSession?.id === 'auto_by_admin'
                            ? 'bg-emerald-800 text-amber-300'
                            : 'bg-emerald-800 text-white'
                        }`}
                      >
                        🌟
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4
                            className={`font-bold text-xs sm:text-sm ${
                              selectedCoachForSession?.id === 'auto_by_admin' ? 'text-white' : 'text-emerald-950'
                            }`}
                          >
                            Ditentukan oleh Admin Volta
                          </h4>
                          <span
                            className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-full ${
                              selectedCoachForSession?.id === 'auto_by_admin'
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-emerald-200 text-emerald-900'
                            }`}
                          >
                            Rekomendasi Terbaik Klub
                          </span>
                        </div>
                        <p
                          className={`text-[11px] mt-0.5 leading-relaxed ${
                            selectedCoachForSession?.id === 'auto_by_admin' ? 'text-emerald-100' : 'text-slate-600'
                          }`}
                        >
                          Belum tahu pelatih mana yang cocok untuk sesi ini? Manajemen Volta akan memilihkan pelatih terbaik berlisensi sesuai dengan waktu luang latihan Anda.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                      <span
                        className={`text-[11px] font-bold px-3 py-1 rounded-xl transition-all ${
                          selectedCoachForSession?.id === 'auto_by_admin'
                            ? 'bg-amber-400 text-slate-950 font-bold'
                            : 'bg-white text-emerald-800 border border-emerald-200'
                        }`}
                      >
                        {selectedCoachForSession?.id === 'auto_by_admin' ? '✓ Coach Terpilih' : 'Pilih Opsi Ini'}
                      </span>
                    </div>
                  </div>

                  {/* Kartu Daftar Pelatih Resmi Klub */}
                  {coaches.map((coach) => {
                    const isSelected = selectedCoachForSession?.id === coach.id;
                    return (
                      <div
                        key={coach.id}
                        onClick={() => setSelectedCoachForSession(coach)}
                        className={`rounded-2xl p-4 border-2 cursor-pointer transition-all duration-200 flex flex-col justify-between group ${
                          isSelected
                            ? 'border-emerald-700 bg-emerald-50/40 shadow-md ring-2 ring-emerald-700/20'
                            : 'border-slate-200 hover:border-slate-300 hover:shadow-sm bg-white'
                        }`}
                      >
                        <div>
                          {/* Header Coach Card */}
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="flex items-center gap-2.5">
                              <Avatar
                                src={coach.photoURL}
                                name={coach.displayName}
                                size="md"
                                className="border-2 border-emerald-700/20"
                              />
                              <div>
                                <h4 className="font-bold text-xs sm:text-sm text-slate-900 group-hover:text-emerald-800 transition-colors">
                                  {coach.displayName}
                                </h4>
                                <p className="text-[10px] text-slate-500 font-medium">
                                  {coach.specialty || 'Pelatih Tenis Berlisensi'}
                                </p>
                              </div>
                            </div>

                            <div
                              className={`w-5 h-5 rounded-full flex items-center justify-center border transition-all ${
                                isSelected
                                  ? 'bg-emerald-700 border-emerald-700 text-white'
                                  : 'border-slate-300 bg-white group-hover:border-slate-400'
                              }`}
                            >
                              {isSelected && <HiCheck className="w-3.5 h-3.5 stroke-[3]" />}
                            </div>
                          </div>

                          {/* Lisensi & Pengalaman */}
                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                            <span className="text-[9px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-md flex items-center gap-1">
                              <HiShieldCheck className="w-3 h-3 text-emerald-700" />
                              <span>Bersertifikat</span>
                            </span>
                            {coach.experience && (
                              <span className="text-[9px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                                {coach.experience}
                              </span>
                            )}
                          </div>

                          {coach.bio && (
                            <p className="mt-2 text-[11px] text-slate-500 line-clamp-2 italic leading-relaxed">
                              &ldquo;{coach.bio}&rdquo;
                            </p>
                          )}
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedCoachForSession(coach);
                            }}
                            className={`w-full py-1.5 rounded-xl text-[11px] font-bold transition-all ${
                              isSelected
                                ? 'bg-emerald-800 text-white shadow-xs'
                                : 'bg-slate-100 text-slate-700 hover:bg-emerald-100/60 hover:text-emerald-900'
                            }`}
                          >
                            {isSelected ? '✓ Coach Terpilih' : 'Pilih Coach Ini'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* ========================================================
                LANGKAH 3: TENTUKAN TANGGAL & JAM LATIHAN
                ======================================================== */}
            <div className="space-y-4 pt-4 border-t border-slate-100">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                  3. Tentukan Tanggal & Jam Sesi Latihan
                </span>
                <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                  Coach Terpilih: <strong>{selectedCoachForSession?.displayName || 'Ditentukan Admin'}</strong>
                </span>
              </div>

              {/* Input Tanggal */}
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-2">
                  Pilih Tanggal
                </label>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="date"
                    min={format(new Date(), 'yyyy-MM-dd')}
                    value={bookingDate}
                    onChange={(e) => setBookingDate(e.target.value)}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-700 bg-white"
                  />
                  <div className="flex items-center gap-2">
                    {[
                      { label: 'Hari Ini', val: format(new Date(), 'yyyy-MM-dd') },
                      { label: 'Besok', val: format(addDays(new Date(), 1), 'yyyy-MM-dd') },
                      { label: 'Lusa', val: format(addDays(new Date(), 2), 'yyyy-MM-dd') },
                    ].map((btn) => (
                      <button
                        key={btn.val}
                        type="button"
                        onClick={() => setBookingDate(btn.val)}
                        className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                          bookingDate === btn.val
                            ? 'bg-emerald-800 text-white border-emerald-800'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Informasi Jadwal Resmi Admin Volta (Khusus Lapangan Basecamp) */}
              {selectedCourtType === 'basecamp' && (
                <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50/90 via-teal-50/70 to-emerald-50/90 border border-emerald-200/90 space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-xl bg-emerald-800 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                      <HiClock className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h5 className="text-xs sm:text-sm font-bold text-emerald-950">
                          Jadwal Resmi Admin Volta - {selectedBasecampCourt?.name || 'Basecamp'}
                        </h5>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-200/80 text-emerald-900 border border-emerald-300">
                          Jadwal Ditetapkan Admin
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                        Admin Volta telah menentukan jadwal hari dan jam latihan resmi di Basecamp. Anda hanya dapat memilih slot jam yang sudah disediakan di bawah ini.
                      </p>
                    </div>
                  </div>

                  {/* Rincian Aturan Jadwal Lokasi */}
                  {activeBasecampSchedule?.allRules && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-emerald-100/90 text-[11px]">
                      {activeBasecampSchedule.allRules.map((rule, idx) => (
                        <div key={idx} className="bg-white/85 p-2 rounded-xl border border-emerald-100 flex items-center gap-2 shadow-2xs">
                          <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0"></span>
                          <div>
                            <span className="font-bold text-slate-900">{rule.daysText}:</span>{' '}
                            <span className="text-emerald-800 font-semibold">{rule.timeText}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Input Slot Jam dengan Indikator Sesi 1 Jam & Kontinuitas Lapangan */}
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
                  <div>
                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                      Pilih Jam Sesi Latihan (1 Sesi = 1 Jam)
                    </label>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {selectedCourtType === 'basecamp'
                        ? activeBasecampSchedule?.isOpen
                          ? `Jadwal operasional ${activeBasecampSchedule.dayName}: silakan pilih jam yang disediakan admin di bawah ini.`
                          : `Lapangan ${activeBasecampSchedule?.locName} tidak beroperasi di hari ${activeBasecampSchedule?.dayName}.`
                        : 'Pilih rentang jam sesi latihan Anda (durasi 60 menit per sesi).'}
                    </p>
                  </div>
                  {activeBasecampSchedule?.isOpen && (
                    <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
                      <span className="flex items-center gap-1.5 text-emerald-800">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-600"></span>
                        Tersedia (Kosong)
                      </span>
                      <span className="flex items-center gap-1.5 text-teal-800">
                        <span className="w-2.5 h-2.5 rounded-full bg-teal-500"></span>
                        1/2 Sesi (Bisa Bersama)
                      </span>
                      <span className="flex items-center gap-1.5 text-amber-700">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                        Beda Lapangan
                      </span>
                      <span className="flex items-center gap-1.5 text-red-600">
                        <span className="w-2.5 h-2.5 rounded-full bg-red-500"></span>
                        Penuh / Coach Sibuk
                      </span>
                    </div>
                  )}
                </div>

                {/* Jika Basecamp Tutup pada Hari yang Dipilih */}
                {selectedCourtType === 'basecamp' && !activeBasecampSchedule?.isOpen ? (
                  <div className="p-6 rounded-2xl bg-amber-50/90 border border-amber-300 text-center space-y-3">
                    <div className="w-12 h-12 rounded-full bg-amber-200 text-amber-900 flex items-center justify-center mx-auto shadow-xs">
                      <HiCalendarDays className="w-6 h-6" />
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-sm font-bold text-amber-950">
                        Tidak Ada Jadwal Latihan pada Hari {activeBasecampSchedule?.dayName || 'Terpilih'} ({formatDate(bookingDate)})
                      </h4>
                      <p className="text-xs text-amber-900 max-w-lg mx-auto leading-relaxed">
                        {activeBasecampSchedule?.closedReason}
                      </p>
                    </div>
                    <div className="pt-2">
                      <span className="text-xs font-semibold text-slate-700 bg-white px-3.5 py-1.5 rounded-xl border border-amber-200 inline-block shadow-2xs">
                        Silakan ubah tanggal pada pilihan di atas ke hari operasional yang tersedia.
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                    {currentAvailableSlots.map((slot) => {
                      const slotEndTime = calculateEndTime(slot);
                      const status = getSlotStatus(slot);
                      const isSelected = selectedSlot === slot;
                      const isAvailable = status.available;
                      const isShared = status.isShared;
                      const isDifferentCourt = status.badgeText === 'Beda Lapangan';

                      return (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => handleSlotSelection(slot)}
                          title={
                            !isAvailable
                              ? `${status.reason} - Klik untuk opsi ganti pelatih lain di jam ini!`
                              : status.reason
                          }
                          className={`py-3 px-3 rounded-2xl text-xs font-bold transition-all border flex flex-col items-center justify-center gap-1 text-center relative ${
                            !isAvailable
                              ? isDifferentCourt
                                ? 'bg-amber-50/90 border-amber-300 text-amber-900 hover:bg-amber-100 hover:border-amber-400 cursor-pointer shadow-xs hover:scale-[1.01]'
                                : 'bg-red-50/90 border-red-300 text-red-700 hover:bg-red-100 hover:border-red-400 cursor-pointer shadow-xs hover:scale-[1.01]'
                              : isSelected
                              ? 'bg-emerald-800 text-white border-emerald-800 shadow-md ring-2 ring-emerald-600/30 scale-[1.02]'
                              : isShared
                              ? 'bg-teal-50/80 text-teal-900 border-teal-300 hover:bg-teal-100 hover:border-teal-400 cursor-pointer'
                              : 'bg-white border-slate-200 text-slate-800 hover:border-emerald-300 hover:bg-emerald-50/30 shadow-sm cursor-pointer'
                          }`}
                        >
                          {/* Waktu Sesi (Rentang 1 Jam Penuh) */}
                          <div className="flex items-center gap-1.5">
                            <HiClock
                              className={`w-3.5 h-3.5 shrink-0 ${
                                !isAvailable
                                  ? isDifferentCourt
                                    ? 'text-amber-600'
                                    : 'text-red-500'
                                  : isSelected
                                  ? 'text-emerald-200'
                                  : 'text-emerald-700'
                              }`}
                            />
                            <span
                              className={`text-xs sm:text-sm font-bold tracking-tight ${
                                !isAvailable && !isDifferentCourt ? 'line-through' : ''
                              }`}
                            >
                              {slot} - {slotEndTime}
                            </span>
                          </div>

                          {/* Badge Status Ketersediaan */}
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              !isAvailable
                                ? isDifferentCourt
                                  ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                  : 'bg-red-100 text-red-700 border border-red-200'
                                : isSelected
                                ? 'bg-emerald-700 text-emerald-100'
                                : isShared
                                ? 'bg-teal-100 text-teal-800 border border-teal-200'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {isSelected ? '✓ Dipilih' : status.badgeText}
                          </span>

                          {/* Hint interaktif jika jam sibuk: klik untuk ganti pelatih */}
                          {!isAvailable && (
                            <span className="text-[9px] font-bold text-emerald-800 mt-0.5 flex items-center gap-0.5 underline">
                              Ganti Pelatih ➜
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Penjelasan Logika Sesi & Lapangan */}
                <div className="mt-3 p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-1.5">
                  <p className="flex items-start gap-1.5">
                    <HiInformationCircle className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <span>
                      <strong>Aturan Sesi Berurutan Coach:</strong> Jika coach Anda baru saja selesai melatih di suatu lapangan (contoh: Kosek pukul 15:00 - 17:00), sesi lanjutan pukul 17:00 - 18:00 <strong>dapat dipesan</strong> selama memilih <strong>lapangan yang sama</strong>. Jam tersebut akan otomatis tidak bisa dipesan jika Anda memilih lapangan yang berbeda.
                    </span>
                  </p>
                  <p className="flex items-start gap-1.5 text-emerald-900 bg-emerald-50 p-2.5 rounded-lg border border-emerald-200 font-medium">
                    <HiInformationCircle className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <span>
                      <strong>Tetap Ingin Main di Jam Tertentu?</strong> Jika pelatih Anda bertanda merah / sibuk di jam yang Anda inginkan, Anda dapat <strong>mengklik langsung tombol jam tersebut</strong> untuk memilih opsi pelatih lain (atau rekomendasi Admin) yang siap melatih Anda di jam itu!
                    </span>
                  </p>
                </div>
              </div>
            </div>

            {/* ========================================================
                LANGKAH 4: CATATAN TAMBAHAN (OPSIONAL)
                ======================================================== */}
            <div className="pt-4 border-t border-slate-100">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                4. Catatan / Fokus Latihan untuk Coach (Opsional)
              </label>
              <textarea
                rows={2}
                value={memberNotes}
                onChange={(e) => setMemberNotes(e.target.value)}
                placeholder="Contoh: Fokus perbaiki footwork, forehand top-spin, atau simulasi rally matchplay."
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-700 bg-white"
              />
            </div>

            {/* Tombol Submit Jadwal */}
            <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-xs text-slate-500">
                <span>Lokasi: </span>
                <strong className="text-slate-900">
                  {selectedCourtType === 'basecamp'
                    ? selectedBasecampCourt?.name
                    : (outBasecampName === 'Lainnya' ? customOutBasecampName : outBasecampName) || 'Out Basecamp'}
                </strong>
                {selectedCourtType === 'basecamp' && (
                  <span className={`ml-1 font-bold ${selectedBasecampCourt?.isIndoor ? 'text-blue-700' : 'text-amber-800'}`}>
                    ({selectedBasecampCourt?.isIndoor ? 'Indoor' : 'Outdoor'})
                  </span>
                )}
                <span> &bull; Coach: </span>
                <strong className="text-emerald-800 font-bold">
                  {selectedCoachForSession?.displayName || 'Ditentukan Admin'}
                </strong>
                {selectedSlot && (
                  <>
                    <span> &bull; Sesi: </span>
                    <strong className="text-emerald-800 font-bold">
                      {selectedSlot} - {calculateEndTime(selectedSlot)}
                    </strong>
                  </>
                )}
                <span> &bull; 1 kuota sesi akan digunakan.</span>
              </div>

              <button
                type="submit"
                disabled={scheduleLoading || !selectedSlot || isSlotBooked(selectedSlot) || !selectedCoachForSession}
                className="w-full sm:w-auto px-8 py-3 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-xl text-xs sm:text-sm shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {scheduleLoading ? (
                  <>
                    <Spinner size="sm" />
                    <span>Menjadwalkan Sesi...</span>
                  </>
                ) : (
                  <>
                    <HiCheckCircle className="w-5 h-5" />
                    <span>
                      Gunakan 1 Sesi & Jadwalkan bersama Coach{' '}
                      {selectedCoachForSession?.displayName?.split('-')[0]?.trim() || 'Volta'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ========================================================
          MODAL RESI / STATUS PENGAJUAN PEMBAYARAN DIGITAL
          MUNCUL SETELAH MEMBER MENYELESAIKAN TRANSFER VA
          ======================================================== */}
      {successReceipt && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="relative max-w-lg w-full bg-white rounded-xl p-6 sm:p-8 shadow-2xl border border-slate-200 text-slate-900 text-center animate-in zoom-in-95 duration-200">
            <div className="w-16 h-16 rounded-full bg-amber-100 text-amber-800 mx-auto flex items-center justify-center shadow-inner mb-4">
              <HiClock className="w-10 h-10" />
            </div>

            <span className="text-[11px] font-bold uppercase tracking-widest text-amber-900 bg-amber-100 border border-amber-300 px-3 py-1 rounded-full">
              Menunggu Konfirmasi Admin
            </span>

            <h3 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight mt-3">
              Pemesanan Paket Telah Terkirim!
            </h3>
            <p className="text-xs text-slate-500 mt-1.5 max-w-sm mx-auto leading-relaxed">
              Pembayaran Anda via Virtual Account {successReceipt.paymentBank} sedang diproses oleh Admin. Begitu Admin mengonfirmasi status lunas, form jadwal latihan akan langsung muncul untuk Anda atur sendiri.
            </p>

            {/* Rincian Resi */}
            <div className="mt-5 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-left text-xs space-y-2">
              <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
                <span className="text-slate-400">Paket Pelatihan</span>
                <span className="font-bold text-slate-900 text-right">{successReceipt.packageName}</span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
                <span className="text-slate-400">Sistem Pelatih</span>
                <span className="font-bold text-emerald-800">Dipilih saat mengatur jadwal sesi</span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
                <span className="text-slate-400">Jumlah Kuota</span>
                <span className="font-bold text-slate-900">{successReceipt.sessionCount} Sesi Latihan</span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
                <span className="text-slate-400">Total Nominal</span>
                <span className="font-bold text-emerald-800">{formatCurrency(successReceipt.paidAmount)}</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="text-slate-400">No. Virtual Account</span>
                <span className="font-mono font-bold text-slate-800">{successReceipt.vaNumber}</span>
              </div>
            </div>

            {/* Aksi Resi */}
            <div className="mt-6 flex flex-col gap-2.5">
              <a
                href={`https://wa.me/6282176938986?text=${encodeURIComponent(
                  `Halo Admin Volta Tennis Club, saya ingin mengirimkan bukti transfer pembayaran paket latihan:\n\n- Nama: ${userProfile?.displayName || 'Member'}\n- Paket: ${successReceipt.packageName}\n- Nominal: ${formatCurrency(successReceipt.paidAmount)}\n- Bank: ${successReceipt.paymentBank}\n- No. VA: ${successReceipt.vaNumber}\n\nBerikut saya kirimkan bukti pembayarannya. Mohon dibantu verifikasi. Terima kasih!`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs sm:text-sm rounded-lg shadow-sm transition-colors flex items-center justify-center gap-2"
              >
                <HiChatBubbleLeftRight className="w-4 h-4" />
                <span>Kirim Bukti Transfer via WhatsApp Admin</span>
              </a>

              <div className="flex flex-col sm:flex-row items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setSuccessReceipt(null);
                    setViewMode('pending');
                  }}
                  className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs sm:text-sm rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  <HiCheckBadge className="w-4 h-4 text-emerald-700" />
                  <span>Lihat Status Pemesanan</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSuccessReceipt(null);
                    navigate('/dashboard/my-bookings');
                  }}
                  className="w-full py-2.5 bg-white text-slate-700 hover:bg-slate-100 border border-slate-200 font-bold text-xs sm:text-sm rounded-lg transition-colors"
                >
                  Ke Sesi Latihan Saya
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL OPSIONAL: PILIH PELATIH LAIN KARENA JAM BENTROK / SIBUK      */}
      {/* =================================================================== */}
      {alternativeModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-xl max-w-xl w-full shadow-2xl border border-slate-100 overflow-hidden my-8">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-900 text-white p-6 relative">
              <button
                type="button"
                onClick={() => setAlternativeModal(null)}
                className="absolute top-5 right-5 text-white/70 hover:text-white p-1.5 rounded-full hover:bg-white/10 transition-colors"
                title="Tutup"
              >
                <HiXMark className="w-6 h-6" />
              </button>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-emerald-200 text-xs font-semibold mb-2 backdrop-blur-sm">
                <HiClock className="w-3.5 h-3.5" />
                <span>Pukul {alternativeModal.slot} - {calculateEndTime(alternativeModal.slot)}</span>
              </div>
              <h3 className="text-xl font-bold tracking-tight text-white">
                Tetap Ingin Main Jam {alternativeModal.slot}?
              </h3>
              <p className="text-xs sm:text-sm text-emerald-100/90 mt-1">
                {selectedCoachForSession?.displayName || 'Coach pilihan Anda'}{' '}
                {alternativeModal.status.badgeText === 'Beda Lapangan'
                  ? 'sedang bertugas di lapangan berbeda pada jam berdekatan.'
                  : 'sedang melatih member lain di jam ini.'}{' '}
                Pilih pelatih lain yang tersedia agar Anda tetap bisa bermain!
              </p>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-5 max-h-[65vh] overflow-y-auto">
              {/* Alert Status Coach Saat Ini */}
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-xs text-amber-900">
                <HiExclamationTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">
                    {alternativeModal.status.badgeText === 'Beda Lapangan'
                      ? 'Kendala Kontinuitas Lapangan'
                      : 'Jadwal Coach Sudah Terisi'}
                  </p>
                  <p className="text-amber-800 mt-0.5">
                    {alternativeModal.status.reason}
                  </p>
                </div>
              </div>

              {/* Opsi Pelatih Alternatif yang Kosong */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Pelatih yang Siap Melatih Anda Jam {alternativeModal.slot}
                  </h4>
                  <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                    {alternativeModal.alternatives.length} Tersedia
                  </span>
                </div>

                {alternativeModal.alternatives.length > 0 ? (
                  <div className="space-y-2.5">
                    {alternativeModal.alternatives.map((altCoach) => {
                      const coachKey = altCoach.id || altCoach.uid;
                      return (
                        <div
                          key={coachKey}
                          className="p-3.5 rounded-2xl border border-slate-200 hover:border-emerald-500 bg-slate-50/50 hover:bg-emerald-50/30 transition-all flex items-center justify-between gap-3 group"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <Avatar
                              src={altCoach.photoURL}
                              name={altCoach.displayName || altCoach.name}
                              size="md"
                              className="shrink-0 ring-2 ring-emerald-500/30"
                            />
                            <div className="min-w-0">
                              <h5 className="text-sm font-bold text-slate-900 truncate group-hover:text-emerald-900">
                                {altCoach.displayName || altCoach.name}
                              </h5>
                              <p className="text-xs text-slate-500 truncate">
                                {altCoach.specialty || altCoach.experience || 'Pelatih Berlisensi Volta'}
                              </p>
                              <div className="flex items-center gap-1.5 mt-1">
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-100/70 px-2 py-0.5 rounded-full">
                                  <HiCheckCircleSolid className="w-3 h-3 text-emerald-600" />
                                  Kosong di Jam {alternativeModal.slot}
                                </span>
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCoachForSession(altCoach);
                              setSelectedSlot(alternativeModal.slot);
                              setScheduleSuccessMsg(
                                `✓ Berhasil beralih ke ${altCoach.displayName || altCoach.name} untuk sesi pukul ${alternativeModal.slot} - ${calculateEndTime(alternativeModal.slot)}. Silakan simpan jadwal latihan Anda.`
                              );
                              setAlternativeModal(null);
                            }}
                            className="shrink-0 px-4 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold shadow-sm transition-all flex items-center gap-1.5"
                          >
                            <span>Pilih Coach Ini</span>
                            <HiArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-slate-100 border border-slate-200 text-center text-xs text-slate-600">
                    Tidak ada pelatih spesifik yang kosong di jam ini. Anda dapat memilih opsi Rekomendasi Admin di bawah.
                  </div>
                )}
              </div>

              {/* Opsi Rekomendasi Admin Volta */}
              <div className="p-3.5 rounded-lg border border-dashed border-emerald-300 bg-emerald-50/40 hover:bg-emerald-50 transition-colors flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-md bg-[#163D2B] text-white flex items-center justify-center shrink-0 font-bold text-xs">
                    V
                  </div>
                  <div>
                    <h5 className="text-xs sm:text-sm font-bold text-emerald-950">
                      Ditentukan oleh Admin Volta
                    </h5>
                    <p className="text-xs text-emerald-800 leading-tight">
                      Admin akan menugaskan pelatih terbaik yang siap di jam {alternativeModal.slot}.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCoachForSession(AUTO_ADMIN_COACH);
                    setSelectedSlot(alternativeModal.slot);
                    setScheduleSuccessMsg(
                      `✓ Jadwal pukul ${alternativeModal.slot} - ${calculateEndTime(alternativeModal.slot)} dipilih dengan opsi pelatih ditentukan Admin Volta. Silakan simpan jadwal latihan Anda.`
                    );
                    setAlternativeModal(null);
                  }}
                  className="shrink-0 px-3.5 py-2 bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 rounded-xl text-xs font-bold transition-all shadow-xs"
                >
                  Pilih Opsi Admin
                </button>
              </div>

              {/* Opsi Alternatif Lapangan jika Lapangan Penuh (2/2 kapasitas) */}
              {alternativeModal.alternativeCourts && alternativeModal.alternativeCourts.length > 0 && (
                <div className="pt-2 border-t border-slate-100">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Atau Pindah ke Lapangan Basecamp Lain di Jam Ini
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {alternativeModal.alternativeCourts.map((court) => (
                      <button
                        key={court.id}
                        type="button"
                        onClick={() => {
                          setSelectedBasecampCourt(court);
                          setAlternativeModal(null);
                        }}
                        className="p-2.5 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/30 text-left text-xs transition-all flex items-center justify-between"
                      >
                        <div>
                          <p className="font-bold text-slate-800">{court.name}</p>
                          <p className="text-[10px] text-slate-500">{court.locationName}</p>
                        </div>
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          Pindah
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setAlternativeModal(null)}
                className="px-5 py-2.5 bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 rounded-xl text-xs font-bold transition-all"
              >
                Pilih Jam Lain
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BookingPage;
