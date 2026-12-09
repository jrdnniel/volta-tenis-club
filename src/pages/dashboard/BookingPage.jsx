import { useState, useEffect, useCallback, useRef } from 'react';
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
import { getJuniorGroupSessions } from '../../services/juniorGroupSessionService';
import {
  VOLTA_BASECAMP_LOCATIONS,
  ALL_BASECAMP_COURTS,
  getBasecampScheduleForDate,
  isCoachAssignedToSchedule,
  getCoachAssignmentSlots,
  isCoachConfiguredForSchedule,
  isCanonicalHeadCoachName,
  BASECAMP_SCHEDULE_CONFIG,
  fetchBasecampScheduleConfig,
} from '../../services/courtService';
import { TIME_SLOTS, BOOKING_STATUS } from '../../utils/constants';
import { isTimeOverlap } from '../../utils/validators';
import {
  canFitCourtCapacity,
  canUseCourtAtVenue,
  isFullCourtPackage,
} from '../../../shared/courtCapacity.js';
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
  HiArrowLeft,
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

const isSlotWithinBookingWindow = (bookingDate, slot, now) => {
  const slotStartDate = new Date(`${bookingDate}T${slot}:00`);
  return (
    !Number.isNaN(slotStartDate.getTime()) &&
    slotStartDate.getTime() - now >= 5 * 60 * 60 * 1000
  );
};

const BookingPage = () => {
  const demoPaymentsEnabled =
    import.meta.env.DEV && import.meta.env.VITE_ALLOW_SIMULATED_PAYMENTS === 'true';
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
  const paymentSectionRef = useRef(null);

  const handleSelectOrderPackage = (pkg) => {
    setSelectedPackage(pkg);
    requestAnimationFrame(() => {
      paymentSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };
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
  const datePickerRef = useRef(null);
  const [bookingClock, setBookingClock] = useState(() => Date.now());

  useEffect(() => {
    const refreshClock = () => setBookingClock(Date.now());
    const timerId = window.setInterval(refreshClock, 30_000);
    window.addEventListener('focus', refreshClock);
    document.addEventListener('visibilitychange', refreshClock);
    return () => {
      window.clearInterval(timerId);
      window.removeEventListener('focus', refreshClock);
      document.removeEventListener('visibilitychange', refreshClock);
    };
  }, []);

  // State Penjadwalan Latihan (Schedule View)
  // Sistem Baru: Pelatih dipilih saat menentukan jadwal sesi latihan (setelah pembayaran paket aktif)
  const [selectedActivePackage, setSelectedActivePackage] = useState(null);
  const [scheduleStep, setScheduleStep] = useState(1);
  const scheduleFormRef = useRef(null);
  const [selectedCoachForSession, setSelectedCoachForSession] = useState(null);
  const [juniorGroupSessions, setJuniorGroupSessions] = useState([]);
  const [selectedJuniorGroupSessionId, setSelectedJuniorGroupSessionId] = useState('');
  const [loadingJuniorGroupSessions, setLoadingJuniorGroupSessions] = useState(false);
  const [juniorGroupScheduleError, setJuniorGroupScheduleError] = useState('');
  const [bookingDate, setBookingDate] = useState(format(addDays(new Date(), 1), 'yyyy-MM-dd'));
  const [selectedSlot, setSelectedSlot] = useState('');
  const [memberNotes, setMemberNotes] = useState('');
  // Modal Rekomendasi Pelatih Lain saat Jam yang Diinginkan Bentrok / Sibuk
  const [alternativeModal, setAlternativeModal] = useState(null);

  // State Pilihan Lapangan oleh Member: 'basecamp' (3 tempat, 4 court) vs 'out_basecamp' (lokasi sendiri)
  const [selectedCourtType, setSelectedCourtType] = useState('');
  const [selectedBasecampCourt, setSelectedBasecampCourt] = useState(null);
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
  const isJuniorGroupOrderPackage =
    selectedPackage?.packageType === 'junior_group' ||
    selectedPackage?.id === 'rc_junior_group';
  const shouldLoadJuniorGroupSessions =
    isJuniorGroupPackage || isJuniorGroupOrderPackage;

  useEffect(() => {
    if (!shouldLoadJuniorGroupSessions) {
      setJuniorGroupSessions([]);
      setSelectedJuniorGroupSessionId('');
      return;
    }

    let active = true;
    const loadSessions = async (showLoading) => {
      if (showLoading) setLoadingJuniorGroupSessions(true);
      try {
        const sessions = await getJuniorGroupSessions();
        if (active) {
          setJuniorGroupSessions(Array.isArray(sessions) ? sessions : []);
          setJuniorGroupScheduleError('');
        }
      } catch (err) {
        if (active) {
          setJuniorGroupScheduleError(err.message || 'Gagal memuat jadwal kelas Junior Group.');
        }
      } finally {
        if (active && showLoading) setLoadingJuniorGroupSessions(false);
      }
    };
    loadSessions(true);
    const refreshTimer = window.setInterval(() => loadSessions(false), 30_000);

    return () => {
      active = false;
      window.clearInterval(refreshTimer);
    };
  }, [shouldLoadJuniorGroupSessions]);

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
      setSelectedCourtType('');
    }
  }, [isHeadCoachPrivate, isHeadCoachPerf, isOutBasecampOnlyPackage]);

  useEffect(() => {
    if (isHeadCoachPackage) {
      const dbAbdi = coaches.find((coach) => {
        return isCanonicalHeadCoachName(coach.displayName || coach.name);
      });
      setSelectedCoachForSession(dbAbdi || HEAD_COACH_ABDI_DEFAULT);
    } else if (isJuniorGroupPackage) {
      setSelectedCoachForSession(AUTO_ADMIN_COACH);
    } else if (isCanonicalHeadCoachName(selectedCoachForSession?.displayName || selectedCoachForSession?.name)) {
      setSelectedCoachForSession(AUTO_ADMIN_COACH);
    }
  }, [isHeadCoachPackage, isJuniorGroupPackage, selectedActivePackage, coaches, selectedCoachForSession]);

  // Jadwal Operasional Resmi Admin Volta untuk Lapangan Basecamp (Sinkron Firestore)
  const [basecampConfig, setBasecampConfig] = useState(BASECAMP_SCHEDULE_CONFIG);

  useEffect(() => {
    fetchBasecampScheduleConfig(true)
      .then((cfg) => {
        if (cfg) setBasecampConfig(cfg);
      })
      .catch((err) => console.warn('Gagal memuat jadwal basecamp:', err));
  }, []);

  const activeBasecampSchedule =
    selectedCourtType === 'basecamp' && selectedBasecampCourt
      ? getBasecampScheduleForDate(
          selectedBasecampCourt.locationId || selectedBasecampCourt.id,
          bookingDate,
          basecampConfig
        )
      : null;

  const isCoachAllowedAtBasecampOnDate = (() => {
    if (
      selectedCourtType !== 'basecamp' ||
      !selectedCoachForSession ||
      selectedCoachForSession.id === 'auto_by_admin'
    ) {
      return true;
    }
    return isCoachAssignedToSchedule(activeBasecampSchedule, selectedCoachForSession);
  })();

  // Filter Coach yang tersedia pada Page 3 (berdasarkan Operasional Basecamp, hari, dan jam terpilih)
  const availableCoachesForSelection = (() => {
    if (selectedCourtType === 'basecamp' && selectedBasecampCourt) {
      if (!activeBasecampSchedule?.isOpen) return [];
      return coaches.filter((c) => {
        if (isCanonicalHeadCoachName(c.displayName || c.name)) return false;
        if (!isCoachAssignedToSchedule(activeBasecampSchedule, c)) return false;
        const assignedSlots = getCoachAssignmentSlots(activeBasecampSchedule, c);
        if (selectedSlot && assignedSlots.length > 0) {
          return assignedSlots.includes(selectedSlot);
        }
        return true;
      });
    }
    // Untuk Out Basecamp / pilihan sendiri: coach harus sudah disediakan Admin di Operasional Basecamp.
    return coaches.filter(
      (coach) =>
        !isCanonicalHeadCoachName(coach.displayName || coach.name) &&
        isCoachConfiguredForSchedule(basecampConfig, coach)
    );
  })();

  const currentAvailableSlots = (() => {
    if (selectedCourtType !== 'basecamp') return TIME_SLOTS;
    if (!activeBasecampSchedule?.isOpen) return [];
    return activeBasecampSchedule.slots || [];
  })();
  const visibleJuniorGroupSessions = juniorGroupSessions.filter((session) =>
    isSlotWithinBookingWindow(session.date, session.startTime, bookingClock)
  );
  const selectedJuniorGroupSession = juniorGroupSessions.find(
    (session) => session.id === selectedJuniorGroupSessionId
  );

  const visibleAvailableSlots =
    userProfile?.role === 'admin'
      ? currentAvailableSlots
      : currentAvailableSlots.filter((slot) =>
          isSlotWithinBookingWindow(bookingDate, slot, bookingClock)
        );

  // Reset selectedSlot if it is no longer available for the selected date, court, or booking window.
  useEffect(() => {
    if (selectedCourtType === 'basecamp') {
      if (selectedSlot && !currentAvailableSlots.includes(selectedSlot)) {
        setSelectedSlot('');
      }
    }
    if (
      selectedSlot &&
      userProfile?.role !== 'admin' &&
      !isSlotWithinBookingWindow(bookingDate, selectedSlot, bookingClock)
    ) {
      setSelectedSlot('');
    }
  }, [
    currentAvailableSlots,
    selectedCourtType,
    bookingDate,
    selectedBasecampCourt,
    selectedSlot,
    bookingClock,
    userProfile?.role,
  ]);

  const [existingBookingsOnDate, setExistingBookingsOnDate] = useState([]);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [scheduleSuccessMsg, setScheduleSuccessMsg] = useState('');
  const [scheduleErrorMsg, setScheduleErrorMsg] = useState('');

  const goToScheduleStep = (nextStep) => {
    setScheduleErrorMsg('');
    if (nextStep > 1) {
      if (!selectedCourtType) {
        setScheduleErrorMsg(
          'Silakan pilih jenis lapangan terlebih dahulu (Lapangan Basecamp Volta atau Out Basecamp).'
        );
        return;
      }
      if (selectedCourtType === 'basecamp' && !selectedBasecampCourt) {
        setScheduleErrorMsg('Silakan pilih salah satu lapangan Basecamp terlebih dahulu.');
        return;
      }
      if (selectedCourtType === 'out_basecamp' || selectedCourtType === 'member_court') {
        const finalOutName =
          outBasecampName === 'Lainnya' ? customOutBasecampName.trim() : outBasecampName.trim();
        if (!finalOutName) {
          setScheduleErrorMsg(
            'Silakan pilih atau isi nama lokasi lapangan terlebih dahulu sebelum memilih pelatih.'
          );
          return;
        }
      }
    }
    if (nextStep > 2) {
      if (!bookingDate || !selectedSlot) {
        setScheduleErrorMsg(
          'Silakan pilih tanggal dan jam sesi latihan terlebih dahulu sebelum memilih pelatih.'
        );
        return;
      }
      if (selectedCourtType === 'basecamp' && !activeBasecampSchedule?.isOpen) {
        setScheduleErrorMsg(
          activeBasecampSchedule?.closedReason ||
            'Lapangan Basecamp tidak beroperasi pada tanggal yang dipilih. Silakan pilih tanggal lain.'
        );
        return;
      }
    }
    setScheduleStep(nextStep);
    requestAnimationFrame(() => {
      scheduleFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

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

      // Hanya pilih paket/coach awal jika berasal dari query URL (?packageId / ?coachId)
      const matchedPkg = preselectedPackageId
        ? packagesToUse.find((p) => p.id === preselectedPackageId) || null
        : null;
      setSelectedPackage(matchedPkg);
      if (matchedPkg && preselectedPackageId && matchedPkg.category) {
        setSelectedCategory(matchedPkg.category);
      }

      if (preselectedCoachId && allCoachesData.length > 0) {
        const matchedCoach = allCoachesData.find(
          (c) => c.id === preselectedCoachId || c.uid === preselectedCoachId
        );
        if (matchedCoach) setSelectedCoachForSession(matchedCoach);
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
    if (selectedCourtType === 'basecamp' || !coachId || coachId === 'auto_by_admin') {
      setSelectedCoachSchedules([]);
      return;
    }
    let active = true;
    getCoachSchedule(coachId)
      .then((rows) => {
        if (active) setSelectedCoachSchedules(Array.isArray(rows) ? rows : []);
      })
      .catch(() => {
        if (active) setSelectedCoachSchedules([]);
      });
    return () => {
      active = false;
    };
  }, [selectedCoachForSession, selectedCourtType]);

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
   * 2. Paket 2 Players 1 Coach, 2 Players 2 Coaches, dan 3 Players 2 Coaches memakai satu lapangan penuh.
   *    Paket lain tetap dapat berbagi lapangan dengan satu sesi lain.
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
      const hoursLeft = (slotStartDate.getTime() - bookingClock) / (3600 * 1000);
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
      // Basecamp assignments are finalized by Admin in the operational schedule.
      if (selectedCourtType !== 'basecamp' && selectedCoachSchedules.length > 0) {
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
        if (!selectedBasecampCourt?.id || b.courtId !== selectedBasecampCourt.id) return false;
        return isTimeOverlap(slot, endTime, b.startTime, b.endTime);
      });

      if (!canFitCourtCapacity(courtBookings, selectedActivePackage)) {
        return {
          available: false,
          reason: isFullCourtPackage(selectedActivePackage)
            ? 'Paket ini memerlukan satu lapangan penuh dan tidak dapat berbagi slot dengan booking lain.'
            : 'Lapangan sudah terisi penuh oleh booking lain pada jam ini.',
          badgeText: 'Lapangan Penuh',
          courtSessionsCount: courtBookings.length,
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
          reason: 'Satu sesi sudah terisi; satu sesi tambahan masih tersedia di lapangan bersama.',
          badgeText: '1 Terisi · Masih Tersedia',
          courtSessionsCount: 1,
          isShared: true,
        };
      }

      return {
        available: true,
        reason: isFullCourtPackage(selectedActivePackage)
          ? 'Tersedia; paket ini menggunakan satu lapangan penuh.'
          : 'Tersedia (Lapangan Kosong)',
        badgeText: 'Tersedia',
        courtSessionsCount: 0,
        isShared: false,
      };
    }

    // 3. Cek kapasitas lokasi Out Basecamp atau lapangan pilihan member
    const externalCourtBookings = allBookingsOnDate.filter((b) => {
      const bookingCourtType = b.courtType ||
        (b.courtId === 'out_basecamp' || b.courtId === 'member_court' ? b.courtId : 'basecamp');
      return (
        (bookingCourtType === 'out_basecamp' || bookingCourtType === 'member_court') &&
        (b.courtName || '').trim().toLowerCase() === currentCourtName.trim().toLowerCase() &&
        isTimeOverlap(slot, endTime, b.startTime, b.endTime)
      );
    });
    const requestedFullCourt = isFullCourtPackage(selectedActivePackage);
    if (!canUseCourtAtVenue(externalCourtBookings, selectedActivePackage)) {
      return {
        available: false,
        reason: requestedFullCourt
          ? 'Paket ini memerlukan satu lapangan penuh dan tidak dapat berbagi slot dengan booking lain.'
          : 'Lapangan di lokasi ini sedang digunakan oleh paket yang memerlukan satu lapangan penuh.',
        badgeText: 'Lapangan Penuh',
        courtSessionsCount: externalCourtBookings.length,
        isShared: false,
      };
    }

    return {
      available: true,
      reason: requestedFullCourt
        ? 'Tersedia; paket ini menggunakan satu lapangan penuh.'
        : 'Tersedia di Lokasi Pilihan Anda',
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
    if (!targetSlot || !bookingDate || isHeadCoachPackage) return [];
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
      if (isCanonicalHeadCoachName(coach.displayName || coach.name)) return false;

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
      const courtBookings = allBookingsOnDate.filter((b) => {
        if (b.courtId !== court.id) return false;
        return isTimeOverlap(targetSlot, targetEndTime, b.startTime, b.endTime);
      });
      return canFitCourtCapacity(courtBookings, selectedActivePackage);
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
  const handleJuniorGroupEnrollment = async () => {
    const selectedSession = juniorGroupSessions.find(
      (session) => session.id === selectedJuniorGroupSessionId
    );
    if (!selectedSession) {
      setScheduleErrorMsg('Pilih salah satu jadwal kelas Junior Group yang disediakan Admin.');
      return;
    }
    if (selectedSession.reservedCount >= selectedSession.capacity) {
      setScheduleErrorMsg('Kuota kelas ini sudah penuh. Silakan pilih jadwal kelas lain.');
      return;
    }
    if (!isSlotWithinBookingWindow(selectedSession.date, selectedSession.startTime, Date.now())) {
      setScheduleErrorMsg('Pemesanan kelas harus dilakukan minimal 5 jam sebelum sesi dimulai.');
      return;
    }

    setScheduleLoading(true);
    try {
      const uid = userProfile?.uid || currentUser?.uid;
      const bookingData = {
        userId: uid,
        userName: userProfile?.displayName || currentUser?.displayName || 'Member Volta',
        userPhone: userProfile?.phoneNumber || userProfile?.phone || '',
        packageDocId: selectedActivePackage.id,
        packageId: selectedActivePackage.packageId,
        packageName: selectedActivePackage.packageName,
        juniorGroupSessionId: selectedSession.id,
        coachId: selectedSession.coachId,
        coachName: selectedSession.coachName,
        date: selectedSession.date,
        startTime: selectedSession.startTime,
        endTime: selectedSession.endTime,
        notes: memberNotes.trim(),
        trainingLevel: selectedActivePackage.packageName,
        courtType: 'basecamp',
        courtId: '',
        courtName: selectedSession.venueName,
        courtLocation: selectedSession.venueName,
        courtAddress: selectedSession.venueName,
        environment: 'outdoor',
        isIndoor: false,
        rainPolicy: 'Kelas Junior Group berdurasi 120 menit; jadwal dan tempat ditetapkan Admin.',
        courtStatus: 'assigned',
        paymentStatus: 'paid',
        paymentMethod: 'va_bank',
        paymentBank: selectedActivePackage.paymentBank || 'BCA',
        paidAmount: selectedActivePackage.paidAmount || selectedActivePackage.packagePrice,
        paidAt: selectedActivePackage.paidAt || new Date().toISOString(),
      };

      await createBooking(bookingData);
      setScheduleSuccessMsg(
        `Anda berhasil mendaftar kelas Junior Group bersama ${selectedSession.coachName} di ${selectedSession.venueName}, ${formatDate(selectedSession.date)} pukul ${selectedSession.startTime}–${selectedSession.endTime}.`
      );
      setSelectedJuniorGroupSessionId('');

      const updatedPackages = await getMemberActivePackages(uid);
      setActivePackages(updatedPackages);
      setSelectedActivePackage(
        updatedPackages.find((pkg) => pkg.id === selectedActivePackage.id) || updatedPackages[0] || null
      );
      setJuniorGroupSessions(await getJuniorGroupSessions());

      setTimeout(() => {
        navigate('/dashboard/my-bookings');
      }, 2500);
    } catch (err) {
      console.error('Gagal mendaftar kelas Junior Group:', err);
      setScheduleErrorMsg(err.message || 'Gagal mendaftar kelas Junior Group.');
      try {
        setJuniorGroupSessions(await getJuniorGroupSessions());
      } catch (refreshError) {
        console.error('Gagal memperbarui kuota kelas Junior Group:', refreshError);
      }
    } finally {
      setScheduleLoading(false);
    }
  };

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

    if (isJuniorGroupPackage) {
      await handleJuniorGroupEnrollment();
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

      setScheduleSuccessMsg(
        `Sesi latihan bersama Coach ${chosenCoachName} di ${courtNameChosen} berhasil dijadwalkan untuk ${formatDate(bookingDate)}, pukul ${selectedSlot} - ${endTime}.`
      );
      setScheduleStep(1);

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
      badgeClass: 'bg-[#F6EDE7] text-[#5C412B] border-[#E0C8B8]',
      packages: rateCardPackages.filter((p) => p.category === 'out_basecamp'),
    },
    {
      id: 'junior',
      title: 'Junior',
      subtitle: 'Kelas tenis anak usia 5/6+ tahun. Jadwal Junior Group ditentukan Admin; Junior Private 1-on-1 fleksibel.',
      badge: 'Junior Class',
      badgeClass: 'bg-[#F4F2EC] text-[#181A18] border-[rgba(24,26,24,0.12)]',
      packages: rateCardPackages.filter((p) => p.category === 'junior'),
    },
    ...(extraPackages.length > 0
      ? [
          {
            id: 'extra',
            title: 'Paket Pelatihan Lainnya',
            subtitle: 'Paket resmi tambahan yang dikonfigurasi langsung oleh Admin Volta Tenis Club',
            badge: 'Paket Tambahan',
            badgeClass: 'bg-[#FDF8EB] text-[#7C5314] border-[#E5CFA0]',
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
    <div className="space-y-6 max-w-6xl mx-auto pb-16 font-sans">
      {/* HEADER HALAMAN */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 pb-4 border-b border-[rgba(24,26,24,0.09)]">
        <div>
          <h1 className="font-serif text-3xl font-normal text-[#181A18] tracking-tight">
            {viewMode === 'schedule'
              ? 'Jadwalkan Sesi Latihan'
              : viewMode === 'pending'
              ? 'Menunggu Verifikasi Pembayaran'
              : 'Pesan Paket & Sesi Pelatihan'}
          </h1>
          <p className="text-sm text-[#525652] mt-1 max-w-2xl leading-relaxed">
            {viewMode === 'schedule'
              ? 'Pembayaran paket Anda telah dikonfirmasi lunas oleh Admin. Tentukan tanggal, lapangan, jam sesi, dan pelatih.'
              : viewMode === 'pending'
              ? 'Admin sedang meninjau pembayaran Anda. Setelah terverifikasi lunas, formulir penjadwalan sesi latihan akan langsung tersedia.'
              : 'Pilih paket pada Rate Card resmi dan selesaikan pembayaran Virtual Account sebelum menjadwalkan sesi latihan.'}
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
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-medium bg-[#163D2B] text-white hover:bg-[#112F21] transition-colors tabular-nums"
            >
              <HiCalendarDays className="w-4 h-4" />
              <span>Jadwalkan Kuota Aktif ({activePackages.reduce((acc, p) => acc + (p.remainingSessions ?? 1), 0)} sesi)</span>
            </button>
          )}

          {viewMode !== 'order' && (
            <button
              onClick={() => {
                setViewMode('order');
                setScheduleSuccessMsg('');
                setScheduleErrorMsg('');
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-medium bg-white text-[#163D2B] border border-[rgba(24,26,24,0.16)] hover:bg-[#F4F2EC] transition-colors"
            >
              <HiPlus className="w-4 h-4" />
              <span>Beli Paket Baru</span>
            </button>
          )}
        </div>
      </div>

      {/* INFO BANNER ALUR RESMI KLUB */}
      <div className="p-4 bg-[#EEF4F0] border border-[#BDD3C5] rounded-xl flex items-start gap-3">
        <HiInformationCircle className="w-5 h-5 text-[#163D2B] shrink-0 mt-0.5" />
        <div className="text-xs text-[#181A18] leading-relaxed">
          <p className="font-medium">Alur Pemesanan Resmi Volta Tenis Club</p>
          <p className="text-[#525652] mt-0.5">
            <strong>1.</strong> Pilih paket pada Rate Card resmi &middot;{' '}
            <strong>2.</strong> Selesaikan pembayaran via Virtual Account Bank &middot;{' '}
            <strong>3.</strong> Admin memverifikasi pelunasan &middot;{' '}
            <strong>4.</strong>{' '}
            {(viewMode === 'schedule' ? isJuniorGroupPackage : isJuniorGroupOrderPackage)
              ? 'Member memilih sesi Junior Group yang diterbitkan Admin setelah paket aktif.'
              : 'Member mengatur lapangan, jadwal sesi, dan pelatih secara mandiri.'}
          </p>
        </div>
      </div>

      {/* VIEW MODE C: MENUNGGU KONFIRMASI ADMIN */}
      {viewMode === 'pending' && pendingPackages.length > 0 && (
        <div className="space-y-6">
          <div className="bg-[#FDF8EB] border border-[#E5CFA0] rounded-xl p-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-5 border-b border-[#E5CFA0]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-[#F5E8C7] text-[#7C5314] flex items-center justify-center shrink-0">
                  <HiClock className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-xs font-medium px-2 py-0.5 rounded-md bg-[#F5E8C7] text-[#7C5314]">
                    Menunggu verifikasi admin
                  </span>
                  <h2 className="text-base font-medium text-[#181A18] mt-1">
                    Admin Sedang Meninjau Pembayaran Anda
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={handleRefreshStatus}
                disabled={refreshingStatus}
                className="px-3.5 py-2 bg-white text-[#7C5314] hover:bg-[#FAF5E8] border border-[#E5CFA0] font-medium text-xs rounded-lg transition-colors flex items-center gap-1.5 self-start sm:self-auto"
              >
                <HiArrowPath className={`w-4 h-4 ${refreshingStatus ? 'animate-spin' : ''}`} />
                <span>{refreshingStatus ? 'Memeriksa...' : 'Cek Status Konfirmasi'}</span>
              </button>
            </div>

            <p className="text-xs sm:text-sm text-[#525652] mt-4 leading-relaxed">
              Bukti transfer paket pelatihan via Virtual Account telah diterima. Setelah Admin mengonfirmasi pelunasan, kuota sesi akan aktif dan formulir jadwal terbuka otomatis.
            </p>

            {/* Daftar Paket yang Sedang Menunggu Konfirmasi */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-5">
              {pendingPackages.map((pkg) => (
                <div
                  key={pkg.id}
                  className="bg-white rounded-xl p-5 border border-[#E5CFA0] space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-medium text-[#181A18] text-sm">{pkg.packageName}</h3>
                      <p className="text-xs text-[#163D2B] font-medium mt-0.5">
                        Coach: {pkg.coachName}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums font-medium text-[#181A18] text-sm shrink-0">
                      {formatCurrency(pkg.packagePrice || pkg.paidAmount)}
                    </span>
                  </div>

                  <div className="pt-3 border-t border-[rgba(24,26,24,0.08)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <span className="font-mono tabular-nums text-xs bg-[#F4F2EC] px-2.5 py-1 rounded-md font-medium text-[#181A18]">
                      VA {pkg.paymentBank}: {pkg.vaNumber}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={`https://wa.me/6282176938986?text=${encodeURIComponent(
                          `Halo Admin Volta Tennis Club, saya ingin mengirimkan bukti transfer pembayaran paket latihan:\n\n- Nama: ${userProfile?.displayName || 'Member'}\n- Paket: ${pkg.packageName}\n- Nominal: ${formatCurrency(pkg.packagePrice || pkg.paidAmount)}\n- Bank: ${pkg.paymentBank}\n- No. VA: ${pkg.vaNumber}\n\nMohon diverifikasi agar form jadwal sesi latihan dapat aktif. Terima kasih.`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2 bg-[#163D2B] hover:bg-[#112F21] text-white font-medium text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5"
                      >
                        <HiChatBubbleLeftRight className="w-4 h-4" />
                        <span>Kirim Bukti ke WhatsApp</span>
                      </a>
                      {demoPaymentsEnabled && (
                        <button
                          type="button"
                          onClick={() => handleInstantConfirmPending(pkg.id)}
                          className="px-3 py-2 bg-[#F4F2EC] hover:bg-[#EAE7DE] text-[#181A18] font-medium text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5"
                          title="Simulasi verifikasi instan untuk demo pengujian"
                        >
                          <HiShieldCheck className="w-4 h-4 text-[#163D2B]" />
                          <span>Simulasi Verifikasi</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 pt-4 border-t border-[#E5CFA0] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#666B66]">
              <span>Admin memverifikasi pembayaran pada jam operasional klub.</span>
              <button
                type="button"
                onClick={() => setViewMode('order')}
                className="font-medium underline text-[#181A18] hover:text-[#163D2B]"
              >
                Pesan paket tambahan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VIEW MODE A: PESAN & BAYAR PAKET RATE CARD */}
      {viewMode === 'order' && (
        <div className="space-y-8">
          {/* LANGKAH 1: PILIH PAKET LATIHAN DARI RATE CARD */}
          <div className="bg-white rounded-xl border border-[rgba(24,26,24,0.09)] p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-5 border-b border-[rgba(24,26,24,0.08)]">
              <div className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-lg bg-[#163D2B] text-white font-mono tabular-nums font-medium text-xs flex items-center justify-center shrink-0">
                  1
                </span>
                <div>
                  <h2 className="text-base sm:text-lg font-medium text-[#181A18] tracking-tight">
                    Pilih Paket Pelatihan (Official Rate Card)
                  </h2>
                  <p className="text-xs text-[#666B66] mt-0.5">
                    Pilih paket sesuai kategori kebutuhan latihan Anda.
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
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                      selectedCategory === cat.id
                        ? 'bg-[#163D2B] text-white'
                        : 'bg-[#F4F2EC] text-[#525652] hover:bg-[#EAE7DE]'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Bagian Paket per Kategori */}
            <div className="space-y-10 mt-6">
              {visibleCategorySections.map((section, idx) => (
                <div key={section.id} className={idx > 0 ? 'pt-8 border-t border-[rgba(24,26,24,0.09)]' : ''}>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h3 className="text-base sm:text-lg font-medium text-[#181A18] tracking-tight">
                          {section.title}
                        </h3>
                        <span className={`text-xs font-medium px-2.5 py-0.5 rounded-md border ${section.badgeClass}`}>
                          {section.badge}
                        </span>
                      </div>
                      <p className="text-xs text-[#666B66] mt-1">
                        {section.subtitle}
                      </p>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-[#666B66] self-start sm:self-auto">
                      {section.packages.length} paket
                    </span>
                  </div>

                  {/* Grid Kartu Paket */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {section.packages.map((pkg) => {
                      const isSelected = selectedPackage?.id === pkg.id;
                      return (
                        <div
                          key={pkg.id}
                          onClick={() => handleSelectOrderPackage(pkg)}
                          className={`rounded-xl p-5 border cursor-pointer transition-colors flex flex-col justify-between relative ${
                            isSelected
                              ? 'border-[#163D2B] bg-[#F2F7F4] ring-1 ring-[#163D2B]/30'
                              : 'border-[rgba(24,26,24,0.11)] bg-white hover:border-[rgba(24,26,24,0.25)]'
                          }`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2 mb-3">
                              <span
                                className={`text-xs font-medium px-2 py-0.5 rounded-md border ${
                                  isSelected
                                    ? 'bg-[#163D2B] text-white border-[#163D2B]'
                                    : 'bg-[#F4F2EC] text-[#525652] border-[rgba(24,26,24,0.09)]'
                                }`}
                              >
                                {pkg.badge || pkg.categoryName}
                              </span>

                              <div
                                className={`w-4 h-4 rounded-full flex items-center justify-center border transition-colors ${
                                  isSelected
                                    ? 'bg-[#163D2B] border-[#163D2B] text-white'
                                    : 'border-[rgba(24,26,24,0.24)] bg-white'
                                }`}
                              >
                                {isSelected && <HiCheck className="w-3 h-3" />}
                              </div>
                            </div>

                            <h3 className="text-sm font-medium text-[#181A18] leading-snug">
                              {pkg.name}
                            </h3>

                            <div className="mt-3 flex items-baseline gap-1.5">
                              <span className="text-xl font-mono tabular-nums font-medium text-[#181A18] tracking-tight">
                                {formatCurrency(pkg.price)}
                              </span>
                              <span className="text-xs font-mono tabular-nums text-[#666B66]">
                                / {pkg.sessionCount} sesi
                              </span>
                            </div>

                            <div className="mt-2 text-xs font-medium text-[#163D2B] flex items-center gap-1.5">
                              <HiClock className="w-3.5 h-3.5 shrink-0" />
                              <span>{pkg.duration}</span>
                              <span className="text-[#9FA49F]" aria-hidden="true">·</span>
                              <span className="truncate">{pkg.courtNote}</span>
                            </div>

                            <p className="text-xs text-[#666B66] mt-2.5 leading-relaxed line-clamp-2">
                              {pkg.description}
                            </p>

                            <ul className="mt-4 pt-3 border-t border-[rgba(24,26,24,0.08)] space-y-1 text-xs text-[#525652]">
                              {pkg.features.map((feat, idx) => (
                                <li key={idx} className="truncate">
                                  {feat}
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div className="mt-5 pt-3">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSelectOrderPackage(pkg);
                              }}
                              className={`w-full h-9 rounded-lg text-xs font-medium transition-colors ${
                                isSelected
                                  ? 'bg-[#163D2B] text-white'
                                  : 'bg-[#F4F2EC] text-[#181A18] hover:bg-[#E5EDE8] hover:text-[#163D2B]'
                              }`}
                            >
                              {isSelected ? 'Paket terpilih' : 'Pilih paket'}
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
            <div className="mt-6 pt-5 border-t border-[rgba(24,26,24,0.08)]">
              <div className="p-4 sm:p-5 rounded-xl bg-[#F7F6F2] border border-[rgba(24,26,24,0.09)] flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#E5EDE8] text-[#163D2B] flex items-center justify-center shrink-0 mt-0.5">
                    <HiInformationCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-medium text-[#181A18]">
                      Ketentuan Rain Policy Lapangan Outdoor &amp; Verifikasi Admin
                    </h4>
                    <p className="text-xs text-[#525652] mt-1 leading-relaxed">
                      <strong>Hujan &lt; 15 menit:</strong> Free reschedule di web, kuota sesi hari itu dikembalikan otomatis.<br />
                      <strong>Hujan 15–30 menit:</strong> Bayar setengah (1/2) harga paket per hari melalui Admin, kuota sesi tetap utuh.<br />
                      <strong>Hujan &gt; 30–60 menit:</strong> Paket sesi per hari otomatis terpakai penuh.
                    </p>
                  </div>
                </div>
                <Link
                  to="/dashboard/rate-card"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-white text-[#163D2B] border border-[rgba(24,26,24,0.16)] hover:bg-[#F4F2EC] transition-colors shrink-0 self-start md:self-auto"
                >
                  <HiDocumentText className="w-4 h-4" />
                  <span>Scan Brosur Asli</span>
                </Link>
              </div>
            </div>
          </div>

          {/* LANGKAH 2: PEMBAYARAN PAKET VIA VIRTUAL ACCOUNT */}
          <div
            ref={paymentSectionRef}
            className="bg-white rounded-xl border border-[rgba(24,26,24,0.09)] p-6 scroll-mt-6"
          >
            <div className="flex items-center gap-3 pb-5 border-b border-[rgba(24,26,24,0.08)]">
              <span className="w-7 h-7 rounded-lg bg-[#163D2B] text-white font-mono tabular-nums font-medium text-xs flex items-center justify-center shrink-0">
                2
              </span>
              <div>
                <h2 className="text-base sm:text-lg font-medium text-[#181A18] tracking-tight">
                  Selesaikan Pembayaran Paket (Virtual Account Bank)
                </h2>
                <p className="text-xs text-[#666B66] mt-0.5">
                  Bayar sesuai harga paket Rate Card untuk diteruskan ke Admin guna verifikasi pelunasan.
                </p>
              </div>
            </div>

            {!selectedPackage ? (
              <div className="mt-6 p-6 rounded-xl bg-[#F7F6F2] border border-dashed border-[rgba(24,26,24,0.16)] text-center space-y-1">
                <p className="text-sm font-medium text-[#181A18]">
                  Belum ada paket latihan yang dipilih
                </p>
                <p className="text-xs text-[#666B66]">
                  Klik salah satu kartu paket pada Langkah 1 di atas untuk menampilkan rincian dan Virtual Account pembayaran.
                </p>
              </div>
            ) : (
            <>
            {/* Rincian Pesanan Singkat */}
            <div className="mt-6 p-4 sm:p-5 rounded-xl bg-[#F7F6F2] border border-[rgba(24,26,24,0.09)] flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <p className="text-xs text-[#666B66] mb-1">Ringkasan paket</p>
                <p className="text-base font-medium text-[#181A18]">
                  {selectedPackage?.name}
                </p>
                <p className="text-xs text-[#525652] mt-0.5 font-mono tabular-nums">
                  Kuota: {selectedPackage?.sessionCount} sesi · Durasi: {selectedPackage?.duration}
                </p>
                {selectedPackage?.packageType === 'junior_group' || selectedPackage?.id === 'rc_junior_group' ? (
                  <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#FDF8EB] border border-[#E5CFA0] text-xs font-medium text-[#7C5314]">
                    <HiInformationCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>Khusus Junior Non-Private: Pelatih ditentukan langsung oleh Admin Volta.</span>
                  </div>
                ) : (
                  <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EEF4F0] border border-[#BDD3C5] text-xs font-medium text-[#163D2B]">
                    <HiInformationCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {selectedPackage?.packageType === 'junior_private' || selectedPackage?.id === 'rc_junior_private'
                        ? 'Khusus Junior Private: Anda bebas memilih pelatih resmi Volta saat mengatur jadwal sesi latihan.'
                        : 'Pelatih (Coach) akan Anda pilih saat mengatur jadwal setiap sesi latihan.'}
                    </span>
                  </div>
                )}
              </div>

              <div className="text-left md:text-right pt-3 md:pt-0 border-t md:border-t-0 border-[rgba(24,26,24,0.09)]">
                <span className="text-xs text-[#666B66] block">Total pembayaran</span>
                <span className="text-2xl font-mono tabular-nums font-medium text-[#163D2B] tracking-tight block">
                  {formatCurrency(selectedPackage?.price || 0)}
                </span>
              </div>
            </div>

            {isJuniorGroupOrderPackage && (
              <section className="mt-5 rounded-xl border border-sky-200 bg-sky-50/60 p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <HiCalendarDays className="mt-0.5 h-5 w-5 shrink-0 text-sky-800" />
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Jadwal Junior Group
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Jadwal, tempat, dan coach ditentukan Admin. Setelah paket aktif, Anda dapat mendaftar ke jadwal yang masih tersedia. Daftar ini hanya untuk melihat jadwal dan belum mendaftarkan atau mengunci kuota.
                    </p>
                  </div>
                </div>

                {loadingJuniorGroupSessions ? (
                  <div className="mt-4 flex items-center gap-2 text-sm text-slate-500">
                    <Spinner size="sm" />
                    <span>Memuat jadwal kelas...</span>
                  </div>
                ) : juniorGroupScheduleError ? (
                  <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                    {juniorGroupScheduleError}
                  </p>
                ) : visibleJuniorGroupSessions.length === 0 ? (
                  <p className="mt-4 rounded-lg border border-dashed border-sky-200 bg-white/70 px-3 py-4 text-center text-sm text-slate-600">
                    Belum ada jadwal yang dapat dipesan lebih dari 5 jam ke depan. Admin akan memperbarui jadwal berikutnya.
                  </p>
                ) : (
                  <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                    {visibleJuniorGroupSessions.map((session) => {
                      const isFull = session.reservedCount >= session.capacity;
                      return (
                        <li
                          key={session.id}
                          className="rounded-lg border border-slate-200 bg-white p-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold text-slate-900">
                                {formatDate(session.date)}
                              </p>
                              <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-sky-900">
                                <HiClock className="h-3.5 w-3.5" />
                                {session.startTime}–{session.endTime} WIB
                              </p>
                            </div>
                            <span className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-semibold ${
                              isFull ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-800'
                            }`}>
                              {isFull ? 'Penuh' : `${session.capacity - session.reservedCount} kuota`}
                            </span>
                          </div>
                          <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-700">
                            <HiMapPin className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                            <span className="truncate">{session.venueName}</span>
                          </p>
                          <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-700">
                            <HiAcademicCap className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                            <span className="truncate">{session.coachName}</span>
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            )}

            {/* Pilihan Bank VA */}
            <div className="mt-6">
              <label className="block text-xs font-medium text-[#181A18] mb-2">
                Pilih bank Virtual Account
              </label>
              <div className="grid grid-cols-1 gap-3 sm:max-w-xs">
                {VA_BANKS.map((bank) => (
                  <button
                    key={bank.id}
                    type="button"
                    onClick={() => setSelectedBank(bank.id)}
                    className={`p-3.5 rounded-xl border text-center font-medium text-xs transition-colors flex flex-col items-center justify-center gap-1.5 ${
                      selectedBank === bank.id
                        ? 'border-[#163D2B] bg-[#EEF4F0] text-[#163D2B]'
                        : 'border-[rgba(24,26,24,0.14)] bg-white text-[#525652] hover:bg-[#F7F6F2]'
                    }`}
                  >
                    <HiBuildingLibrary className="w-5 h-5 text-[#163D2B]" />
                    <span>{bank.shortName}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Kotak Virtual Account & Instruksi */}
            <div className="mt-6 p-5 sm:p-6 rounded-xl bg-[#181A18] text-[#FAF8F3] border border-white/10">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
                <div>
                  <span className="text-xs font-medium text-[#B8D1C2] block">
                    Virtual Account tujuan ({activeBankObj.shortName})
                  </span>
                  <div className="flex flex-wrap items-center gap-3 mt-1.5">
                    <span className="font-mono tabular-nums text-xl sm:text-2xl font-medium tracking-[0.06em] text-white">
                      {currentVaNumber.replace(/(\d{4})/g, '$1 ').trim()}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyVa}
                      className="px-3 py-1 rounded-md bg-white/10 hover:bg-white/20 text-xs font-medium transition-colors flex items-center gap-1.5"
                    >
                      {copiedVa ? (
                        <>
                          <HiCheck className="w-3.5 h-3.5 text-[#B8D1C2]" />
                          <span className="text-[#B8D1C2]">Tersalin</span>
                        </>
                      ) : (
                        <>
                          <HiDocumentDuplicate className="w-3.5 h-3.5" />
                          <span>Salin no. VA</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="text-left sm:text-right">
                  <span className="text-xs text-[#A3ABA5] block">Atas nama</span>
                  <span className="text-sm font-medium text-white block mt-0.5">
                    Volta Tenis Club · {userProfile?.displayName || 'Member'}
                  </span>
                </div>
              </div>

              <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-[#A3ABA5]">Total pembayaran:</span>
                  <span className="font-mono tabular-nums font-medium text-base text-white">
                    {formatCurrency(selectedPackage?.price || 0)}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyAmount}
                    className="ml-2 text-xs underline text-[#DCE7E0] hover:text-white"
                  >
                    {copiedAmount ? 'Nominal tersalin' : 'Salin nominal'}
                  </button>
                </div>

                <div className="text-xs text-[#E5CFA0] font-medium flex items-center gap-1.5">
                  <HiClock className="w-4 h-4" />
                  <span>Batas pembayaran: 24 jam</span>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-white/10">
                <div className="flex items-center gap-2 mb-3">
                  <button
                    type="button"
                    onClick={() => setOpenStepTab('mbanking')}
                    className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                      openStepTab === 'mbanking'
                        ? 'bg-[#163D2B] text-white'
                        : 'bg-white/10 text-[#DCE7E0] hover:bg-white/15'
                    }`}
                  >
                    Petunjuk m-Banking
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpenStepTab('atm')}
                    className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                      openStepTab === 'atm'
                        ? 'bg-[#163D2B] text-white'
                        : 'bg-white/10 text-[#DCE7E0] hover:bg-white/15'
                    }`}
                  >
                    Petunjuk ATM
                  </button>
                </div>

                <ol className="list-decimal list-inside space-y-1 text-xs text-[#DCE2DE] leading-relaxed">
                  {(openStepTab === 'mbanking'
                    ? activeBankObj.mBankingSteps
                    : activeBankObj.atmSteps
                  ).map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>
              </div>
            </div>

            {/* Unggah Bukti Transfer */}
            <div className="mt-5">
              <div className="p-4 rounded-xl bg-[#F7F6F2] border border-[rgba(24,26,24,0.09)] space-y-2.5">
                <p className="text-xs font-medium text-[#181A18]">
                  Unggah bukti transfer (.JPG / .PNG / .PDF)
                </p>
                <p className="text-xs text-[#666B66] leading-relaxed">
                  Lampirkan tangkapan layar atau struk transfer Anda agar Admin dapat memverifikasi pembayaran lebih cepat.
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
                  className="block w-full text-xs text-[#525652] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-[#163D2B] file:text-white hover:file:bg-[#112F21] cursor-pointer"
                />
                {uploadingProof && (
                  <p className="text-xs text-[#163D2B] font-medium">Mengunggah file bukti...</p>
                )}
                {proofUrl && !uploadingProof && (
                  <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#EEF4F0] border border-[#BDD3C5] text-xs">
                    <span className="font-medium text-[#163D2B] truncate">
                      {proofFileName || 'Bukti terunggah'}
                    </span>
                    <a
                      href={resolveAssetUrl(proofUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#163D2B] underline font-medium shrink-0"
                    >
                      Lihat
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Callout WhatsApp Admin */}
            <div className="mt-4 p-4 rounded-xl bg-[#EEF4F0] border border-[#BDD3C5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-white text-[#163D2B] flex items-center justify-center shrink-0">
                  <HiChatBubbleLeftRight className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-medium text-[#181A18]">
                    Konfirmasi bukti transfer via WhatsApp Admin
                  </p>
                  <p className="text-xs text-[#525652] mt-0.5 font-mono tabular-nums">
                    Kirim bukti transfer VA ke WhatsApp resmi Volta (0821-7693-8986).
                  </p>
                </div>
              </div>
              <a
                href={`https://wa.me/6282176938986?text=${encodeURIComponent(
                  `Halo Admin Volta Tennis Club, saya ingin mengirimkan bukti transfer pembayaran paket ${selectedPackage?.name} sebesar ${formatCurrency(selectedPackage?.price || 0)} via VA ${selectedBank}.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#163D2B] hover:bg-[#112F21] text-white font-medium text-xs rounded-lg transition-colors shrink-0 whitespace-nowrap"
              >
                <HiChatBubbleLeftRight className="w-4 h-4" />
                <span>Kirim via WhatsApp</span>
              </a>
            </div>

            {/* Tombol Aksi Konfirmasi Pembayaran */}
            <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-[rgba(24,26,24,0.08)]">
              <p className="text-xs text-[#666B66]">
                Konfirmasi pengajuan pembayaran untuk meneruskan pesanan paket ke Admin.
              </p>

              <button
                type="button"
                onClick={handleConfirmAndPayPackage}
                disabled={orderPaymentLoading || !selectedPackage}
                className="w-full sm:w-auto h-10 px-6 bg-[#163D2B] hover:bg-[#112F21] text-white font-medium rounded-lg text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {orderPaymentLoading ? (
                  <>
                    <Spinner size="sm" />
                    <span>Memproses konfirmasi...</span>
                  </>
                ) : (
                  <>
                    <HiShieldCheck className="w-4 h-4" />
                    <span>Konfirmasi Pembayaran VA</span>
                  </>
                )}
              </button>
            </div>
            </>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          VIEW MODE B: PENJADWALAN SESI LATIHAN DARI PAKET AKTIF (SCHEDULE VIEW)
          HANYA DITAMPILKAN JIKA PEMBAYARAN TELAH DIKONFIRMASI LUNAS OLEH ADMIN!
          ========================================================================= */}
      {viewMode === 'schedule' && activePackages.length > 0 && (
        <div className="space-y-6 animate-in">
          {/* Banner Kartu Paket Aktif Member */}
          <div className="bg-[#163D2B] text-white rounded-xl p-6 border border-[#23543D] relative">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
              <div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-medium bg-white/10 text-[#DCE7E0] border border-white/15 mb-2">
                  Lunas terverifikasi admin
                </span>
                <h2 className="text-xl sm:text-2xl font-medium text-white tracking-tight">
                  {selectedActivePackage?.packageName}
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#DCE7E0]">
                  <span className="flex items-center gap-1.5">
                    <HiAcademicCap className="w-4 h-4 text-[#B8D1C2]" />
                    <span>
                      Pelatih:{' '}
                      {isHeadCoachPackage
                        ? 'Coach Abdi (Head Coach Volta)'
                        : isJuniorGroupPackage
                        ? 'Ditentukan oleh Admin Volta'
                        : selectedActivePackage?.coachName &&
                          selectedActivePackage.coachName !== 'per_session' &&
                          selectedActivePackage.coachName !== 'Dipilih per Sesi Latihan'
                        ? selectedActivePackage.coachName
                        : 'Dipilih per sesi latihan'}
                    </span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums font-medium text-[#FAF8F3]">
                    Sisa kuota: {selectedActivePackage?.remainingSessions} sesi
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Lunas via VA {selectedActivePackage?.paymentBank}</span>
                </div>
              </div>

              {/* Pemilih Paket Aktif jika member punya lebih dari 1 paket */}
              {activePackages.length > 1 && (
                <div className="bg-white/10 p-3 rounded-lg border border-white/15">
                  <label className="text-xs font-medium text-[#DCE7E0] block mb-1">
                    Paket yang digunakan
                  </label>
                  <select
                    value={selectedActivePackage?.id}
                    onChange={(e) => {
                      const found = activePackages.find((p) => p.id === e.target.value);
                      if (found) setSelectedActivePackage(found);
                    }}
                    className="text-xs font-medium bg-[#112F21] text-white rounded-lg px-3 py-2 border border-white/20 focus:outline-none"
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
            <div className="bg-[#FFFBEB] border border-[#E5CFA0] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[#7C5314]">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#FDF3D7] text-[#7C5314] flex items-center justify-center shrink-0">
                  <HiExclamationTriangle className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold">
                    Kuota paket latihan hampir habis
                  </p>
                  <p className="text-xs text-[#92400E] mt-0.5 tabular-nums">
                    Sisa kuota sesi paket Anda tinggal {selectedActivePackage?.remainingSessions} sesi. Pesan paket baru di Rate Card agar jadwal latihan Anda terus berlanjut.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewMode('order')}
                className="px-4 py-2 bg-[#7C5314] hover:bg-[#5C412B] text-white rounded-lg text-xs font-medium shrink-0 transition-colors cursor-pointer"
              >
                Pesan Paket Baru
              </button>
            </div>
          )}

          {isJuniorGroupPackage && (
            <form
              onSubmit={handleScheduleSession}
              className="space-y-5 rounded-xl border border-sky-200 bg-white p-5 shadow-xs sm:p-6"
            >
              <div>
                <h3 className="text-lg font-semibold text-slate-900">Pilih Kelas Junior Group</h3>
                <p className="mt-1 text-sm text-slate-600">
                  Jadwal, tempat, dan coach ditentukan Admin. Anda hanya dapat mendaftar ke sesi yang tersedia.
                  Setiap kelas berlangsung 2 jam dengan kuota maksimal 13 peserta.
                </p>
              </div>

              {(scheduleErrorMsg || juniorGroupScheduleError) && (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {scheduleErrorMsg || juniorGroupScheduleError}
                </p>
              )}
              {scheduleSuccessMsg && (
                <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                  {scheduleSuccessMsg}
                </p>
              )}

              {loadingJuniorGroupSessions ? (
                <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500">
                  <Spinner size="sm" />
                  <span>Memuat jadwal kelas...</span>
                </div>
              ) : visibleJuniorGroupSessions.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-sm text-slate-600">
                  Belum ada jadwal kelas yang dapat dipesan. Admin akan memperbarui jadwal berikutnya.
                </p>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {visibleJuniorGroupSessions.map((session) => {
                    const isFull = session.reservedCount >= session.capacity;
                    const isSelected = selectedJuniorGroupSessionId === session.id;
                    return (
                      <button
                        key={session.id}
                        type="button"
                        disabled={isFull}
                        onClick={() => setSelectedJuniorGroupSessionId(session.id)}
                        className={`rounded-xl border p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                          isSelected
                            ? 'border-sky-800 bg-sky-50 ring-2 ring-sky-800/20'
                            : 'border-slate-200 bg-white hover:border-sky-400'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-semibold text-slate-900">{formatDate(session.date)}</p>
                            <p className="mt-1 text-sm font-medium text-sky-900">
                              {session.startTime}–{session.endTime} WIB
                            </p>
                          </div>
                          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            isFull ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-800'
                          }`}>
                            {isFull ? 'Penuh' : `${session.capacity - session.reservedCount} kuota tersisa`}
                          </span>
                        </div>
                        <p className="mt-3 text-sm text-slate-700">Tempat: {session.venueName}</p>
                        <p className="mt-1 text-sm text-slate-700">Coach: {session.coachName}</p>
                        <p className="mt-2 text-xs text-slate-500">
                          {session.reservedCount}/{session.capacity} peserta terdaftar
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}

              {selectedJuniorGroupSession && (
                <p className="text-sm text-slate-600">
                  Dipilih: <strong>{formatDate(selectedJuniorGroupSession.date)}</strong>,{' '}
                  {selectedJuniorGroupSession.startTime}–{selectedJuniorGroupSession.endTime} WIB ·{' '}
                  {selectedJuniorGroupSession.venueName} · {selectedJuniorGroupSession.coachName}
                </p>
              )}

              <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-slate-500">Mendaftar akan menggunakan 1 kuota sesi paket Junior Group.</p>
                <button
                  type="submit"
                  disabled={
                    scheduleLoading ||
                    !selectedJuniorGroupSession ||
                    selectedJuniorGroupSession.reservedCount >= selectedJuniorGroupSession.capacity
                  }
                  className="rounded-lg bg-sky-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-900 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {scheduleLoading ? 'Mendaftarkan...' : 'Daftar ke Kelas'}
                </button>
              </div>
            </form>
          )}

          {!isJuniorGroupPackage && (
          <>
          {/* Form Pemilihan Lapangan, Tanggal & Jam Sesi Latihan (Wizard Step-by-Step) */}
          <form
            ref={scheduleFormRef}
            onSubmit={handleScheduleSession}
            className="bg-white rounded-xl border border-slate-200 p-6 sm:p-7 shadow-xs space-y-6 scroll-mt-6"
          >
            <div className="border-b border-slate-100 pb-4 space-y-4">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                  Atur Sendiri Lokasi Lapangan, Jadwal &amp; Pelatih Anda
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Ikuti 3 langkah berikut secara bertahap tanpa perlu scroll panjang.
                </p>
              </div>

              {/* Stepper Navigasi 3 Halaman */}
              <div className="grid grid-cols-3 gap-2">
                {[
                  { step: 1, title: '1. Lapangan', subtitle: 'Basecamp / Out' },
                  { step: 2, title: '2. Jadwal Sesi', subtitle: 'Tanggal & Jam' },
                  { step: 3, title: '3. Pelatih', subtitle: 'Pilih Coach' },
                ].map((item) => {
                  const isCurrent = scheduleStep === item.step;
                  const isDone = scheduleStep > item.step;
                  return (
                    <button
                      key={item.step}
                      type="button"
                      onClick={() => goToScheduleStep(item.step)}
                      className={`text-left px-3 py-2.5 rounded-xl border transition-all cursor-pointer ${
                        isCurrent
                          ? 'bg-emerald-800 text-white border-emerald-800 shadow-xs'
                          : isDone
                          ? 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100'
                          : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold truncate">{item.title}</span>
                        {isDone && <HiCheckCircle className="w-4 h-4 text-emerald-700 shrink-0" />}
                      </div>
                      <span
                        className={`text-[11px] block truncate mt-0.5 ${
                          isCurrent ? 'text-emerald-200' : 'text-slate-400'
                        }`}
                      >
                        {item.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>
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
                PAGE 1: PILIH JENIS & LOKASI LAPANGAN (DITENTUKAN MEMBER)
                ======================================================== */}
            {scheduleStep === 1 && (
            <>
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
                      className={`p-4 rounded-xl border text-left transition-colors duration-150 cursor-pointer ${
                        isOutBasecampOnlyPackage
                          ? 'opacity-45 cursor-not-allowed bg-[#F0EEE8] border-[rgba(24,26,24,0.09)] text-[#666B66]'
                          : selectedCourtType === 'basecamp'
                          ? 'bg-[#163D2B] text-white border-[#163D2B]'
                          : 'bg-[#F7F6F2] hover:bg-[#F0EEE8] border-[rgba(24,26,24,0.09)] text-[#181A18]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span
                          className={`text-xs font-medium ${
                            selectedCourtType === 'basecamp' ? 'text-[#B8D1C2]' : 'text-[#163D2B]'
                          }`}
                        >
                          Basecamp
                        </span>
                        <span
                          className={`text-xs font-medium px-2 py-0.5 rounded-md ${
                            isOutBasecampOnlyPackage
                              ? 'bg-[#E5E2DA] text-[#666B66]'
                              : selectedCourtType === 'basecamp'
                              ? 'bg-white/15 text-[#FAF8F3]'
                              : 'bg-[#EEF4F0] text-[#163D2B]'
                          }`}
                        >
                          {isOutBasecampOnlyPackage ? 'Terkunci untuk paket ini' : '3 lokasi · 4 court'}
                        </span>
                      </div>
                      <h4 className="text-sm font-semibold leading-snug">
                        Lapangan Basecamp Volta
                      </h4>
                      <p
                        className={`text-xs mt-1 leading-relaxed ${
                          isOutBasecampOnlyPackage
                            ? 'text-[#666B66]'
                            : selectedCourtType === 'basecamp'
                            ? 'text-[#DCE7E0]'
                            : 'text-[#525652]'
                        }`}
                      >
                        {isOutBasecampOnlyPackage
                          ? 'Paket Out Basecamp tidak dapat digunakan di Basecamp resmi Volta.'
                          : 'Tersedia di Lapangan Kosek (2 court), Emerald (1 court), dan Karya (1 court).'}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedCourtType('out_basecamp')}
                      className={`p-4 rounded-xl border text-left transition-colors duration-150 cursor-pointer ${
                        selectedCourtType === 'out_basecamp'
                          ? 'bg-[#5C412B] text-white border-[#5C412B]'
                          : 'bg-[#F7F6F2] hover:bg-[#F0EEE8] border-[rgba(24,26,24,0.09)] text-[#181A18]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span
                          className={`text-xs font-medium ${
                            selectedCourtType === 'out_basecamp' ? 'text-[#E7D0BE]' : 'text-[#5C412B]'
                          }`}
                        >
                          Out Basecamp
                        </span>
                        <span
                          className={`text-xs font-medium px-2 py-0.5 rounded-md ${
                            selectedCourtType === 'out_basecamp'
                              ? 'bg-white/15 text-[#FAF8F3]'
                              : 'bg-[#F6EDE7] text-[#5C412B]'
                          }`}
                        >
                          Pilihan sendiri
                        </span>
                      </div>
                      <h4 className="text-sm font-semibold leading-snug">
                        Lapangan Out Basecamp
                      </h4>
                      <p
                        className={`text-xs mt-1 leading-relaxed ${
                          selectedCourtType === 'out_basecamp' ? 'text-[#F4E9E0]' : 'text-[#525652]'
                        }`}
                      >
                        Bebas menentukan lapangan selain Volta. Wajib menuliskan nama dan alamat/deskripsi lapangan.
                      </p>
                    </button>
                  </div>

                  {/* Banner Penjelasan Aturan Lapangan */}
                  {isOutBasecampOnlyPackage ? (
                    <div className="p-3.5 bg-[#F6EDE7] border border-[#E0C8B8] rounded-xl flex items-start gap-2.5 text-xs text-[#493322]">
                      <HiInformationCircle className="w-4 h-4 text-[#7C4D30] shrink-0 mt-0.5" />
                      <p>
                        <strong>Khusus Paket Out Basecamp:</strong> Paket ini dirancang khusus untuk latihan di lapangan luar pilihan Anda dan tidak berlaku di Basecamp yang disediakan Volta. Biaya sewa lapangan luar ditanggung secara mandiri oleh member.
                      </p>
                    </div>
                  ) : selectedCourtType === 'out_basecamp' ? (
                    <div className="p-3.5 bg-[#FFFBEB] border border-[#E5CFA0] rounded-xl flex items-start gap-2.5 text-xs text-[#7C5314]">
                      <HiInformationCircle className="w-4 h-4 text-[#92400E] shrink-0 mt-0.5" />
                      <p>
                        <strong>Catatan Out Basecamp:</strong> Anda menggunakan Paket Basecamp di lapangan luar. Sesi pelatih tetap terjamin, namun biaya sewa lapangan luar ditanggung secara mandiri oleh member.
                      </p>
                    </div>
                  ) : null}
                </>
              )}

              {/* OPSI A: PILIHAN LAPANGAN BASECAMP RESMI VOLTA */}
              {!isHeadCoachPrivate && !isHeadCoachPerf && selectedCourtType === 'basecamp' && (
                <div className="bg-[#F7F6F2] rounded-xl p-5 border border-[rgba(24,26,24,0.09)] space-y-4 animate-in">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[rgba(24,26,24,0.08)] pb-3">
                    <div>
                      <h4 className="text-xs font-semibold text-[#181A18]">
                        Pilih Salah Satu Lapangan Basecamp
                      </h4>
                      <p className="text-xs text-[#666B66] mt-0.5">
                        Member menentukan di lapangan mana sesi latihan akan dilaksanakan
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EEF4F0] border border-[#BDD3C5] text-[#163D2B] text-xs font-medium">
                      <HiInformationCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>Kapasitas: 1 Lapangan = Maks. 2 Coach &amp; 2 Member Berbeda</span>
                    </div>
                  </div>

                  {/* 3 Tempat Basecamp Volta (Kosek: Outdoor, Emerald: Outdoor, Karya: Indoor) */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
                    {VOLTA_BASECAMP_LOCATIONS.map((loc) => {
                      const isLocationActive = loc.courts.some(
                        (c) => c.id === selectedBasecampCourt?.id
                      );

                      return (
                        <div
                          key={loc.id}
                          className={`rounded-xl border p-4 flex flex-col justify-between transition-colors duration-150 ${
                            isLocationActive
                              ? loc.isIndoor
                                ? 'bg-[#F5F9FC] border-[#0369A1]'
                                : 'bg-[#F4F8F5] border-[#163D2B]'
                              : 'bg-white border-[rgba(24,26,24,0.09)] hover:border-[rgba(24,26,24,0.2)]'
                          }`}
                        >
                          {/* Bagian Atas: Kategori, Jumlah Lapangan, Nama & Deskripsi */}
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-3">
                              {loc.isIndoor ? (
                                <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2 py-0.5 rounded-md bg-[#F0F7FF] text-[#075985] border border-[#0369A1]/20 whitespace-nowrap shrink-0">
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#0369A1]" />
                                  Indoor
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2 py-0.5 rounded-md bg-[#FFFBEB] text-[#92400E] border border-[#D97706]/20 whitespace-nowrap shrink-0">
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#D97706]" />
                                  Outdoor
                                </span>
                              )}
                              <span className="text-xs font-mono tabular-nums text-[#525652] bg-[#F0EEE8] px-2 py-0.5 rounded-md whitespace-nowrap shrink-0">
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
                          <div className="mt-4 pt-3.5 border-t border-[rgba(24,26,24,0.08)] space-y-2">
                            <span className="text-xs font-medium text-[#666B66] block mb-1">
                              Pilih court / lapangan
                            </span>

                            {loc.courts.map((court) => {
                              const isSelected = selectedBasecampCourt?.id === court.id;
                              return (
                                <button
                                  key={court.id}
                                  type="button"
                                  onClick={() => setSelectedBasecampCourt(court)}
                                  className={`w-full p-3 rounded-lg border text-left transition-colors duration-150 flex items-center justify-between cursor-pointer ${
                                    isSelected
                                      ? court.isIndoor
                                        ? 'bg-[#075985] text-white border-[#075985]'
                                        : 'bg-[#163D2B] text-white border-[#163D2B]'
                                      : 'bg-[#F7F6F2] hover:bg-[#F0EEE8] text-[#181A18] border-[rgba(24,26,24,0.09)]'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <span
                                      className={`w-2 h-2 rounded-full shrink-0 ${
                                        isSelected
                                          ? 'bg-white'
                                          : court.isIndoor
                                          ? 'bg-[#0369A1]'
                                          : 'bg-[#163D2B]'
                                      }`}
                                    />
                                    <div className="min-w-0">
                                      <span className="font-semibold text-xs sm:text-sm block leading-tight truncate">
                                        Court {court.courtNumber || 1}
                                      </span>
                                      <span
                                        className={`text-[11px] block mt-0.5 truncate ${
                                          isSelected ? 'text-white/80' : 'text-[#666B66]'
                                        }`}
                                      >
                                        Hard court · Maks. 2 slot
                                      </span>
                                    </div>
                                  </div>

                                  {isSelected ? (
                                    <span className="shrink-0 text-xs font-medium px-2 py-0.5 rounded-md bg-white/15 text-white flex items-center gap-1">
                                      <HiCheck className="w-3.5 h-3.5" />
                                      <span>Terpilih</span>
                                    </span>
                                  ) : (
                                    <span className="shrink-0 text-xs font-medium text-[#525652] bg-white border border-[rgba(24,26,24,0.12)] px-2.5 py-0.5 rounded-md">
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
                  <div className="p-3.5 rounded-xl bg-white border border-[rgba(24,26,24,0.09)] text-xs text-[#525652] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <div
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                          selectedBasecampCourt?.isIndoor ? 'bg-[#0369A1]' : 'bg-[#163D2B]'
                        }`}
                      />
                      <span className="text-[#666B66]">Lapangan terpilih:</span>
                      <strong className="text-[#181A18] font-semibold text-sm">
                        {selectedBasecampCourt?.name || 'Belum dipilih'}
                      </strong>
                      {selectedBasecampCourt && (
                        <span
                          className={`text-xs font-medium px-2 py-0.5 rounded-md ${
                            selectedBasecampCourt?.isIndoor
                              ? 'bg-[#F0F7FF] text-[#075985] border border-[#0369A1]/20'
                              : 'bg-[#FFFBEB] text-[#92400E] border border-[#D97706]/20'
                          }`}
                        >
                          {selectedBasecampCourt?.isIndoor ? 'Indoor (bebas hujan)' : 'Outdoor (aturan hujan)'}
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-[#666B66] flex items-center gap-1.5 self-start sm:self-auto">
                      <HiShieldCheck className="w-4 h-4 text-[#163D2B] shrink-0" />
                      <span>
                        {isFullCourtPackage(selectedActivePackage)
                          ? 'Paket ini memakai 1 lapangan penuh dan tidak berbagi slot.'
                          : 'Paket ini dapat berbagi lapangan dengan maksimal 1 booking lain.'}
                      </span>
                    </div>
                  </div>

                  {/* ========================================================
                      KETENTUAN CUACA / KEBIJAKAN HUJAN LAPANGAN OUTDOOR
                      ======================================================== */}
                  <div className="rounded-xl p-4 bg-white border border-[rgba(24,26,24,0.09)] space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-lg bg-[#FFFBEB] border border-[#E5CFA0] text-[#92400E] flex items-center justify-center shrink-0 mt-0.5">
                        <HiInformationCircle className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h5 className="text-xs sm:text-sm font-semibold text-[#181A18]">
                            Ketentuan Cuaca / Kebijakan Hujan di Lapangan Outdoor
                          </h5>
                          <span className="text-xs font-medium px-2 py-0.5 rounded-md bg-[#FFFBEB] text-[#92400E] border border-[#E5CFA0]">
                            Khusus Kosek &amp; Emerald
                          </span>
                        </div>
                        <p className="text-xs text-[#666B66] leading-relaxed mt-0.5">
                          Jika saat member sedang bermain di lapangan outdoor tiba-tiba turun hujan, berlaku ketentuan resmi klub sebagai berikut:
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                      <div className="bg-[#F7F6F2] p-3.5 rounded-lg border border-[rgba(24,26,24,0.08)] space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#181A18] text-xs">1. Hujan &lt; 15 Menit</span>
                          <span className="text-[11px] font-medium bg-[#EEF4F0] text-[#163D2B] px-2 py-0.5 rounded-md border border-[#BDD3C5]">
                            Free reschedule
                          </span>
                        </div>
                        <p className="text-xs text-[#525652] leading-relaxed">
                          Coach melapor dan Admin memverifikasi di sistem. <strong>Sistem otomatis mengembalikan kuota paket hari itu</strong> sehingga member dapat menjadwalkan ulang secara free di web.
                        </p>
                      </div>

                      <div className="bg-[#F7F6F2] p-3.5 rounded-lg border border-[rgba(24,26,24,0.08)] space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#181A18] text-xs">2. Hujan 15 - 30 Menit</span>
                          <span className="text-[11px] font-medium bg-[#FFFBEB] text-[#92400E] px-2 py-0.5 rounded-md border border-[#E5CFA0]">
                            Bayar 1/2 via Admin
                          </span>
                        </div>
                        <p className="text-xs text-[#525652] leading-relaxed">
                          Coach melaporkan hujan di menit ke-15 sampai 30, lalu Admin memverifikasi manual. Member <strong>membayar setengah (1/2) iuran paket per hari melalui Admin</strong> agar kuota dikembalikan utuh.
                        </p>
                      </div>

                      <div className="bg-[#F7F6F2] p-3.5 rounded-lg border border-[rgba(24,26,24,0.08)] space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#181A18] text-xs">3. Hujan &gt; 30 - 60 Menit</span>
                          <span className="text-[11px] font-medium bg-[#F0EEE8] text-[#525652] px-2 py-0.5 rounded-md border border-[rgba(24,26,24,0.12)]">
                            Paket hangus
                          </span>
                        </div>
                        <p className="text-xs text-[#525652] leading-relaxed">
                          Jika hujan turun setelah latihan berjalan di atas 30 hingga 60 menit, <strong>paket sesi per hari yang dipakai otomatis terpakai penuh / hangus</strong> tanpa pengembalian kuota.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-[#525652] bg-[#F0F7FF] p-2.5 rounded-lg border border-[#0369A1]/20">
                      <span className="font-semibold text-[#075985] shrink-0">Bebas Risiko Hujan:</span>
                      <span>Pilih <strong>Indoor Karya</strong> untuk berlatih dengan nyaman tanpa terganggu cuaca hujan.</span>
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

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => goToScheduleStep(2)}
                  className="w-full sm:w-auto px-6 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-xl text-xs sm:text-sm shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Lanjut: Tentukan Jadwal Sesi</span>
                  <HiArrowRight className="w-4 h-4" />
                </button>
              </div>
            </>
            )}

            {/* ========================================================
                PAGE 3: PILIH PELATIH (COACH), CATATAN & KONFIRMASI
                ======================================================== */}
            {scheduleStep === 3 && (
            <>
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                    3. Pelatih (Coach) Sesi Latihan
                  </span>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {isHeadCoachPackage
                      ? 'Paket Anda didampingi langsung secara eksklusif oleh Coach Abdi (Head Coach Volta Tennis Club).'
                      : isJuniorGroupPackage
                      ? 'Khusus Junior Non-Private (Group Class), pelatih ditentukan langsung oleh Admin Volta (member tidak dapat memilih pelatih).'
                      : 'Pilih coach yang tersedia sesuai lapangan dan jadwal sesi yang telah Anda tentukan.'}
                  </p>
                </div>
                {!isJuniorGroupPackage && !isHeadCoachPackage && (
                  <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-3 py-1 rounded-xl border border-emerald-100 self-start sm:self-auto">
                    {availableCoachesForSelection.length} Pelatih Tersedia
                  </span>
                )}
              </div>

              {isHeadCoachPackage ? (
                /* Card Khusus Terkunci: Head Coach Abdi */
                <div className="rounded-xl p-5 border border-[#23543D] bg-[#163D2B] text-white relative">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 rounded-lg overflow-hidden border border-white/20 shrink-0 bg-black/30">
                        <img
                          src="/images/ratecard-headcoach.jpg"
                          alt="Coach Abdi"
                          className="w-full h-full object-cover object-top"
                        />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-medium px-2 py-0.5 rounded-md bg-white/10 text-[#DCE7E0] border border-white/15">
                            Head Coach resmi Volta
                          </span>
                          <span className="text-xs font-medium text-[#FDF3D7] bg-white/10 px-2 py-0.5 rounded-md border border-white/15">
                            Juara Selekda PON Sumut
                          </span>
                        </div>
                        <h4 className="text-base sm:text-lg font-medium text-white mt-1.5">
                          Coach Abdi (Head Coach)
                        </h4>
                        <p className="text-xs text-[#DCE7E0] mt-0.5">
                          Eks Peringkat #27 Ganda Putra &amp; #53 Tunggal Putra Indonesia · Termasuk bola, raket &amp; ballboy
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-2 self-start sm:self-auto">
                      <span className="px-3 py-1.5 rounded-lg bg-[#FAF8F3] text-[#163D2B] font-medium text-xs flex items-center gap-1.5">
                        <HiCheck className="w-4 h-4 stroke-[2.5]" />
                        <span>Head Coach Terpilih</span>
                      </span>
                    </div>
                  </div>
                </div>
              ) : isJuniorGroupPackage ? (
                /* Card Khusus Terkunci: Junior Non-Private -> Ditentukan oleh Admin */
                <div className="rounded-xl p-5 border border-[#0369A1]/30 bg-[#102A3A] text-white relative">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start sm:items-center gap-3.5">
                      <div className="w-11 h-11 rounded-lg bg-white/10 border border-white/15 text-[#BAE6FD] flex items-center justify-center shrink-0 text-xs font-medium">
                        Junior
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-medium text-sm sm:text-base text-white">
                            Pelatih Ditentukan oleh Admin Volta
                          </h4>
                          <span className="text-xs font-medium px-2 py-0.5 rounded-md bg-white/15 text-[#FAF8F3]">
                            Junior Group Class
                          </span>
                        </div>
                        <p className="text-xs text-[#E0F2FE]/90 mt-1 max-w-2xl leading-relaxed">
                          Untuk program <strong>Junior Non-Private</strong>, member tidak memilih pelatih. Manajemen Admin Volta akan menentukan dan menugaskan pelatih berlisensi klub pada jadwal yang dipilih.
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-2 self-start sm:self-auto">
                      <span className="px-3 py-1.5 rounded-lg bg-white text-[#102A3A] font-medium text-xs flex items-center gap-1.5">
                        <HiCheck className="w-4 h-4 stroke-[2.5]" />
                        <span>Ditugaskan Admin</span>
                      </span>
                    </div>
                  </div>
                </div>
              ) : availableCoachesForSelection.length === 0 ? (
                <div className="py-8 px-4 text-center text-[#7C5314] text-xs bg-[#FFFBEB] rounded-xl border border-[#E5CFA0] space-y-1">
                  <p className="font-semibold text-sm">Belum Ada Pelatih yang Disediakan Admin</p>
                  <p className="text-[#92400E]">
                    {selectedCourtType === 'basecamp'
                      ? `Admin belum memasukkan daftar pelatih untuk ${selectedBasecampCourt?.locationName || 'Basecamp ini'} di menu Operasional Basecamp.`
                      : 'Admin belum memasukkan daftar pelatih di menu Operasional Basecamp sehingga belum ada pelatih yang tersedia untuk dipesan.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {/* Opsi Khusus: Ditentukan oleh Admin Volta */}
                  <div
                    onClick={() => setSelectedCoachForSession(AUTO_ADMIN_COACH)}
                    className={`col-span-1 sm:col-span-2 lg:col-span-3 rounded-xl p-4 border cursor-pointer transition-colors duration-150 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      selectedCoachForSession?.id === 'auto_by_admin'
                        ? 'border-[#163D2B] bg-[#163D2B] text-white'
                        : 'border-[#BDD3C5] bg-[#EEF4F0] hover:bg-[#E4EFE8] text-[#181A18]'
                    }`}
                  >
                    <div className="flex items-start sm:items-center gap-3.5">
                      <div
                        className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                          selectedCoachForSession?.id === 'auto_by_admin'
                            ? 'bg-white/15 text-white'
                            : 'bg-[#163D2B] text-white'
                        }`}
                      >
                        <HiAcademicCap className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4
                            className={`font-semibold text-xs sm:text-sm ${
                              selectedCoachForSession?.id === 'auto_by_admin' ? 'text-white' : 'text-[#181A18]'
                            }`}
                          >
                            Ditentukan oleh Admin Volta
                          </h4>
                          <span
                            className={`text-[11px] font-medium px-2 py-0.5 rounded-md ${
                              selectedCoachForSession?.id === 'auto_by_admin'
                                ? 'bg-white/15 text-[#DCE7E0]'
                                : 'bg-white text-[#163D2B] border border-[#BDD3C5]'
                            }`}
                          >
                            Rekomendasi klub
                          </span>
                        </div>
                        <p
                          className={`text-xs mt-0.5 leading-relaxed ${
                            selectedCoachForSession?.id === 'auto_by_admin' ? 'text-[#DCE7E0]' : 'text-[#525652]'
                          }`}
                        >
                          Manajemen Volta akan memilihkan pelatih berlisensi yang tersedia sesuai dengan jadwal latihan Anda.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                      <span
                        className={`text-xs font-medium px-3 py-1 rounded-lg transition-colors ${
                          selectedCoachForSession?.id === 'auto_by_admin'
                            ? 'bg-[#FAF8F3] text-[#163D2B]'
                            : 'bg-white text-[#163D2B] border border-[#BDD3C5]'
                        }`}
                      >
                        {selectedCoachForSession?.id === 'auto_by_admin' ? 'Coach Terpilih' : 'Pilih Opsi Ini'}
                      </span>
                    </div>
                  </div>

                  {/* Kartu Daftar Pelatih Resmi Klub yang Disediakan Admin */}
                  {availableCoachesForSelection.map((coach) => {
                    const isSelected = selectedCoachForSession?.id === coach.id;
                    return (
                      <div
                        key={coach.id}
                        onClick={() => setSelectedCoachForSession(coach)}
                        className={`rounded-xl p-4 border cursor-pointer transition-colors duration-150 flex flex-col justify-between group ${
                          isSelected
                            ? 'border-[#163D2B] bg-[#EEF4F0]'
                            : 'border-[rgba(24,26,24,0.09)] hover:border-[rgba(24,26,24,0.2)] bg-white'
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
                            {selectedCourtType === 'basecamp' && selectedBasecampCourt && (() => {
                              const locKey = selectedBasecampCourt.locationId || (String(selectedBasecampCourt.id || '').includes('karya') ? 'karya' : String(selectedBasecampCourt.id || '').includes('emerald') ? 'emerald' : 'kosek');
                              const dayMap = basecampConfig?.[locKey]?.daySchedules;
                              if (!dayMap) return null;
                              const cid = coach.uid || coach.id;
                              const dutyEntries = ['1', '2', '3', '4', '5', '6', '0']
                                .filter((k) => dayMap[k]?.isOpen && (
                                  (dayMap[k]?.coachAssignments || []).some((a) => a.coachId === cid) ||
                                  (dayMap[k]?.coachIds || []).includes(cid)
                                ))
                                .map((k) => {
                                  const asg = (dayMap[k]?.coachAssignments || []).find((a) => a.coachId === cid);
                                  const sText = asg?.slots?.length ? ` (${asg.slots.join(', ')})` : '';
                                  return `${dayMap[k].dayName}${sText}`;
                                });
                              if (dutyEntries.length === 0) return null;
                              return (
                                <span className="text-[9px] font-bold text-sky-800 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-md">
                                  Jadwal: {dutyEntries.join(' • ')}
                                </span>
                              );
                            })()}
                          </div>

                          {coach.bio && (
                            <p className="mt-2 text-xs text-[#525652] line-clamp-2 leading-relaxed">
                              {coach.bio}
                            </p>
                          )}
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-[rgba(24,26,24,0.08)]">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedCoachForSession(coach);
                            }}
                            className={`w-full py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#163D2B] text-white'
                                : 'bg-[#F0EEE8] text-[#181A18] hover:bg-[#E4E1D8]'
                            }`}
                          >
                            {isSelected ? 'Coach Terpilih' : 'Pilih Coach Ini'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            </>
            )}

            {/* ========================================================
                PAGE 2: TENTUKAN TANGGAL & JAM LATIHAN
                ======================================================== */}
            {scheduleStep === 2 && (
            <>
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                  2. Tentukan Tanggal &amp; Jam Sesi Latihan
                </span>
                <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                  Lapangan:{' '}
                  <strong>
                    {selectedCourtType === 'basecamp'
                      ? selectedBasecampCourt?.name
                      : (outBasecampName === 'Lainnya' ? customOutBasecampName : outBasecampName) || 'Out Basecamp'}
                  </strong>
                </span>
              </div>

              {/* Input Tanggal */}
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-2">
                  Pilih Tanggal
                </label>
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        const datePicker = datePickerRef.current;
                        if (typeof datePicker?.showPicker === 'function') {
                          datePicker.showPicker();
                        } else {
                          datePicker?.click();
                        }
                      }}
                      aria-label={`Pilih tanggal, ${format(new Date(`${bookingDate}T00:00:00`), 'dd/MM/yy')}`}
                      className="min-w-[166px] px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-700 bg-white flex items-center justify-between gap-4"
                    >
                      <span>{format(new Date(`${bookingDate}T00:00:00`), 'dd/MM/yy')}</span>
                      <HiCalendarDays className="w-4 h-4 text-slate-600" aria-hidden="true" />
                    </button>
                    <input
                      ref={datePickerRef}
                      type="date"
                      min={format(new Date(), 'yyyy-MM-dd')}
                      value={bookingDate}
                      onChange={(e) => setBookingDate(e.target.value)}
                      aria-label="Pilih tanggal booking"
                      tabIndex={-1}
                      className="absolute w-px h-px opacity-0 pointer-events-none"
                    />
                  </div>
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
                <div className="p-4 rounded-xl bg-[#EEF4F0] border border-[#BDD3C5] space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[#163D2B] text-white flex items-center justify-center shrink-0 mt-0.5">
                      <HiClock className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h5 className="text-xs sm:text-sm font-semibold text-[#181A18]">
                          Jadwal Resmi Admin Volta - {selectedBasecampCourt?.name || 'Basecamp'}
                        </h5>
                        <span className="text-xs font-medium px-2 py-0.5 rounded-md bg-white text-[#163D2B] border border-[#BDD3C5]">
                          Ditetapkan admin
                        </span>
                      </div>
                      <p className="text-xs text-[#525652] mt-0.5 leading-relaxed">
                        Admin Volta telah menentukan jadwal hari dan jam latihan resmi di Basecamp. Pilih slot jam yang tersedia di bawah ini.
                      </p>
                    </div>
                  </div>

                  {/* Rincian Aturan Jadwal Lokasi */}
                  {activeBasecampSchedule?.allRules && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#BDD3C5] text-xs">
                      {activeBasecampSchedule.allRules.map((rule, idx) => (
                        <div key={idx} className="bg-white p-2.5 rounded-lg border border-[rgba(24,26,24,0.09)] flex items-center gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#163D2B] shrink-0" />
                          <div>
                            <span className="font-semibold text-[#181A18]">{rule.daysText}:</span>{' '}
                            <span className="text-[#163D2B] font-mono tabular-nums font-medium">{rule.timeText}</span>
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
                    <label className="text-xs font-semibold text-[#181A18] block">
                      Pilih jam sesi latihan (1 sesi = 1 jam)
                    </label>
                    <p className="text-xs text-[#666B66] mt-0.5">
                      {selectedCourtType === 'basecamp'
                        ? activeBasecampSchedule?.isOpen
                          ? `Jadwal operasional ${activeBasecampSchedule.dayName}: pilih jam yang disediakan admin di bawah ini.`
                          : `Lapangan ${activeBasecampSchedule?.locName} tidak beroperasi pada ${activeBasecampSchedule?.dayName} (${formatDate(bookingDate)}).`
                        : 'Pilih rentang jam sesi latihan Anda (durasi 60 menit per sesi).'}
                    </p>
                  </div>
                  {activeBasecampSchedule?.isOpen && (
                    <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
                      <span className="flex items-center gap-1.5 text-[#163D2B]">
                        <span className="w-2 h-2 rounded-full bg-[#163D2B]" />
                        Tersedia
                      </span>
                      <span className="flex items-center gap-1.5 text-[#075985]">
                        <span className="w-2 h-2 rounded-full bg-[#0369A1]" />
                        1 terisi, 1 tersedia
                      </span>
                      <span className="flex items-center gap-1.5 text-[#92400E]">
                        <span className="w-2 h-2 rounded-full bg-[#D97706]" />
                        Beda lapangan
                      </span>
                      <span className="flex items-center gap-1.5 text-[#B91C1C]">
                        <span className="w-2 h-2 rounded-full bg-[#DC2626]" />
                        Penuh / sibuk
                      </span>
                    </div>
                  )}
                </div>

                {/* Jika Basecamp Tutup pada Hari yang Dipilih */}
                {selectedCourtType === 'basecamp' && !activeBasecampSchedule?.isOpen ? (
                  <div className="p-6 rounded-xl bg-[#FFFBEB] border border-[#E5CFA0] text-center space-y-2.5">
                    <div className="w-10 h-10 rounded-lg bg-[#FDF3D7] text-[#92400E] flex items-center justify-center mx-auto">
                      <HiCalendarDays className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-sm font-semibold text-[#7C5314]">
                        Tidak Ada Jadwal Latihan pada Hari {activeBasecampSchedule?.dayName || 'Terpilih'} ({formatDate(bookingDate)})
                      </h4>
                      <p className="text-xs text-[#92400E] max-w-lg mx-auto leading-relaxed">
                        {activeBasecampSchedule?.closedReason}
                      </p>
                    </div>
                    <div className="pt-1">
                      <span className="text-xs font-medium text-[#525652] bg-white px-3 py-1.5 rounded-lg border border-[#E5CFA0] inline-block">
                        Silakan ubah tanggal di atas ke hari operasional yang tersedia.
                      </span>
                    </div>
                  </div>
                ) : visibleAvailableSlots.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                    {visibleAvailableSlots.map((slot) => {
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
                              ? `${status.reason} - Klik untuk opsi ganti pelatih lain di jam ini`
                              : status.reason
                          }
                          className={`py-3 px-3 rounded-lg text-xs font-medium transition-colors duration-150 border flex flex-col items-center justify-center gap-1 text-center cursor-pointer ${
                            !isAvailable
                              ? isDifferentCourt
                                ? 'bg-[#FFFBEB] border-[#E5CFA0] text-[#92400E] hover:bg-[#FEF3C7]'
                                : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C] hover:bg-[#FEE2E2]'
                              : isSelected
                              ? 'bg-[#163D2B] text-white border-[#163D2B]'
                              : isShared
                              ? 'bg-[#F0F7FF] text-[#075985] border-[#0369A1]/25 hover:bg-[#E0F2FE]'
                              : 'bg-white border-[rgba(24,26,24,0.12)] text-[#181A18] hover:border-[#163D2B] hover:bg-[#F7F6F2]'
                          }`}
                        >
                          <div className="flex items-center gap-1.5">
                            <HiClock
                              className={`w-3.5 h-3.5 shrink-0 ${
                                !isAvailable
                                  ? isDifferentCourt
                                    ? 'text-[#D97706]'
                                    : 'text-[#DC2626]'
                                  : isSelected
                                  ? 'text-[#DCE7E0]'
                                  : 'text-[#163D2B]'
                              }`}
                            />
                            <span
                              className={`text-xs sm:text-sm font-mono tabular-nums font-medium ${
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
                  ) : (
                    <p className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-600">
                      Tidak ada jam yang dapat dipesan untuk tanggal ini. Pilih tanggal atau jam lain.
                    </p>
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

              <div className="pt-4 border-t border-[rgba(24,26,24,0.08)] flex flex-col-reverse sm:flex-row items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => goToScheduleStep(1)}
                  className="w-full sm:w-auto px-5 h-10 bg-white hover:bg-[#F0EEE8] text-[#181A18] border border-[rgba(24,26,24,0.14)] font-medium rounded-lg text-xs sm:text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <HiArrowLeft className="w-4 h-4" />
                  <span>Kembali ke Lapangan</span>
                </button>
                <button
                  type="button"
                  onClick={() => goToScheduleStep(3)}
                  className="w-full sm:w-auto px-5 h-10 bg-[#163D2B] hover:bg-[#112F21] text-white font-medium rounded-lg text-xs sm:text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Lanjut: Pilih Pelatih</span>
                  <HiArrowRight className="w-4 h-4" />
                </button>
              </div>
            </>
            )}

            {/* ========================================================
                CATATAN TAMBAHAN & KONFIRMASI (TAMPIL DI PAGE 3 - PELATIH)
                ======================================================== */}
            {scheduleStep === 3 && (
            <>
            <div className="pt-4 border-t border-[rgba(24,26,24,0.08)]">
              <label className="block text-xs font-semibold text-[#181A18] mb-2">
                Catatan / Fokus Latihan untuk Coach (Opsional)
              </label>
              <textarea
                rows={2}
                value={memberNotes}
                onChange={(e) => setMemberNotes(e.target.value)}
                placeholder="Contoh: Fokus perbaiki footwork, forehand top-spin, atau simulasi rally matchplay"
                className="w-full px-4 py-2.5 rounded-lg border border-[rgba(24,26,24,0.14)] text-xs sm:text-sm text-[#181A18] focus:outline-none focus:border-[#163D2B] bg-white"
              />
            </div>

            {!isCoachAllowedAtBasecampOnDate && (
              <div className="p-3.5 rounded-xl bg-[#FFFBEB] border border-[#E5CFA0] text-xs text-[#7C5314] flex items-start gap-2">
                <HiExclamationTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#92400E]" />
                <span>
                  Coach <strong>{selectedCoachForSession?.displayName}</strong> tidak dijadwalkan melatih di{' '}
                  <strong>{activeBasecampSchedule?.locName}</strong> pada hari{' '}
                  <strong>{activeBasecampSchedule?.dayName}</strong>. Silakan pilih Coach lain yang bertugas pada hari tersebut atau kembali ke Jadwal Sesi untuk memilih hari/jam lain.
                </span>
              </div>
            )}

            {/* Tombol Submit Jadwal */}
            <div className="pt-4 border-t border-[rgba(24,26,24,0.08)] flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-xs text-[#525652]">
                <span>Lokasi: </span>
                <strong className="text-[#181A18] font-medium">
                  {selectedCourtType === 'basecamp'
                    ? selectedBasecampCourt?.name
                    : (outBasecampName === 'Lainnya' ? customOutBasecampName : outBasecampName) || 'Out Basecamp'}
                </strong>
                {selectedCourtType === 'basecamp' && (
                  <span className={`ml-1 font-medium ${selectedBasecampCourt?.isIndoor ? 'text-[#075985]' : 'text-[#92400E]'}`}>
                    ({selectedBasecampCourt?.isIndoor ? 'Indoor' : 'Outdoor'})
                  </span>
                )}
                <span> · Coach: </span>
                <strong className="text-[#163D2B] font-medium">
                  {selectedCoachForSession?.displayName || 'Ditentukan Admin'}
                </strong>
                {selectedSlot && (
                  <>
                    <span> · Sesi: </span>
                    <strong className="text-[#163D2B] font-mono tabular-nums font-medium">
                      {selectedSlot} - {calculateEndTime(selectedSlot)}
                    </strong>
                  </>
                )}
                <span> · 1 kuota sesi akan digunakan.</span>
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-center gap-3 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => goToScheduleStep(2)}
                  className="w-full sm:w-auto px-5 h-10 bg-white hover:bg-[#F0EEE8] text-[#181A18] border border-[rgba(24,26,24,0.14)] font-medium rounded-lg text-xs sm:text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <HiArrowLeft className="w-4 h-4" />
                  <span>Kembali</span>
                </button>
                <button
                  type="submit"
                  disabled={scheduleLoading || !selectedSlot || isSlotBooked(selectedSlot) || !selectedCoachForSession || !isCoachAllowedAtBasecampOnDate}
                  className="w-full sm:w-auto min-h-10 px-6 py-2 bg-[#163D2B] hover:bg-[#112F21] text-white font-medium rounded-lg text-xs sm:text-sm leading-snug transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {scheduleLoading ? (
                    <>
                      <Spinner size="sm" />
                      <span>Menjadwalkan Sesi...</span>
                    </>
                  ) : (
                    <>
                      <HiCheckCircle className="w-5 h-5" />
                      <span className="text-center">
                        Gunakan 1 sesi &amp; jadwalkan bersama{' '}
                        {selectedCoachForSession?.displayName?.split('-')[0]?.trim() || 'Coach Volta'}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
            </>
            )}
          </form>
          </>
          )}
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#181A18]/50 animate-overlay"
        >
          <div className="relative max-w-lg w-full bg-white rounded-2xl p-6 sm:p-8 shadow-[0_16px_40px_rgba(24,26,24,0.16)] border border-[rgba(24,26,24,0.1)] text-[#181A18] text-center animate-in">
            <div className="w-12 h-12 rounded-xl bg-[#FFFBEB] border border-[#E5CFA0] text-[#92400E] mx-auto flex items-center justify-center mb-4">
              <HiClock className="w-6 h-6" />
            </div>

            <span className="text-xs font-medium text-[#92400E] bg-[#FFFBEB] border border-[#E5CFA0] px-2.5 py-0.5 rounded-md">
              Menunggu konfirmasi admin
            </span>

            <h3 className="text-xl font-medium text-[#181A18] tracking-tight mt-3">
              Pemesanan Paket Terkirim
            </h3>
            <p className="text-xs text-[#666B66] mt-1.5 max-w-sm mx-auto leading-relaxed">
              Pembayaran Anda via Virtual Account {successReceipt.paymentBank} sedang diproses Admin. Setelah terverifikasi lunas, formulir penjadwalan sesi akan langsung aktif.
            </p>

            {/* Rincian Resi */}
            <div className="mt-5 p-4 rounded-xl bg-[#F7F6F2] border border-[rgba(24,26,24,0.09)] text-left text-xs space-y-2">
              <div className="flex justify-between items-center py-1 border-b border-[rgba(24,26,24,0.08)]">
                <span className="text-[#666B66]">Paket pelatihan</span>
                <span className="font-medium text-[#181A18] text-right">{successReceipt.packageName}</span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-[rgba(24,26,24,0.08)]">
                <span className="text-[#666B66]">Sistem pelatih</span>
                <span className="font-medium text-[#163D2B]">Dipilih saat atur jadwal</span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-[rgba(24,26,24,0.08)]">
                <span className="text-[#666B66]">Jumlah kuota</span>
                <span className="font-mono tabular-nums font-medium text-[#181A18]">{successReceipt.sessionCount} sesi latihan</span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-[rgba(24,26,24,0.08)]">
                <span className="text-[#666B66]">Total nominal</span>
                <span className="font-mono tabular-nums font-semibold text-[#163D2B]">{formatCurrency(successReceipt.paidAmount)}</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="text-[#666B66]">No. Virtual Account</span>
                <span className="font-mono tabular-nums font-medium text-[#181A18]">{successReceipt.vaNumber}</span>
              </div>
            </div>

            {/* Aksi Resi */}
            <div className="mt-6 flex flex-col gap-2.5">
              <a
                href={`https://wa.me/6282176938986?text=${encodeURIComponent(
                  `Halo Admin Volta Tennis Club, saya ingin mengirimkan bukti transfer pembayaran paket latihan:\n\n- Nama: ${userProfile?.displayName || 'Member'}\n- Paket: ${successReceipt.packageName}\n- Nominal: ${formatCurrency(successReceipt.paidAmount)}\n- Bank: ${successReceipt.paymentBank}\n- No. VA: ${successReceipt.vaNumber}\n\nBerikut saya kirimkan bukti pembayarannya. Mohon dibantu verifikasi. Terima kasih.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-10 bg-[#163D2B] hover:bg-[#112F21] text-white font-medium text-xs sm:text-sm rounded-lg transition-colors flex items-center justify-center gap-2"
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
                  className="w-full h-9 bg-[#F0EEE8] hover:bg-[#E4E1D8] text-[#181A18] font-medium text-xs sm:text-sm rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <HiCheckBadge className="w-4 h-4 text-[#163D2B]" />
                  <span>Lihat Status Pemesanan</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSuccessReceipt(null);
                    navigate('/dashboard/my-bookings');
                  }}
                  className="w-full h-9 bg-white text-[#525652] hover:bg-[#F7F6F2] border border-[rgba(24,26,24,0.12)] font-medium text-xs sm:text-sm rounded-lg transition-colors cursor-pointer"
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
        <div className="fixed inset-0 z-50 bg-[#181A18]/50 flex items-center justify-center p-4 overflow-y-auto animate-overlay">
          <div className="bg-white rounded-2xl max-w-xl w-full shadow-[0_16px_40px_rgba(24,26,24,0.16)] border border-[rgba(24,26,24,0.1)] overflow-hidden my-8 animate-in">
            {/* Modal Header */}
            <div className="bg-[#163D2B] text-white p-6 relative">
              <button
                type="button"
                onClick={() => setAlternativeModal(null)}
                className="absolute top-5 right-5 w-8 h-8 rounded-lg text-white/75 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
                title="Tutup"
              >
                <HiXMark className="w-5 h-5" />
              </button>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-white/10 text-[#DCE7E0] text-xs font-mono tabular-nums font-medium mb-2">
                <HiClock className="w-3.5 h-3.5" />
                <span>Pukul {alternativeModal.slot} - {calculateEndTime(alternativeModal.slot)}</span>
              </div>
              <h3 className="text-xl font-medium tracking-tight text-white">
                Tetap Ingin Main Jam {alternativeModal.slot}?
              </h3>
              <p className="text-xs sm:text-sm text-[#DCE7E0] mt-1">
                {selectedCoachForSession?.displayName || 'Coach pilihan Anda'}{' '}
                {alternativeModal.status.badgeText === 'Beda Lapangan'
                  ? 'sedang bertugas di lapangan berbeda pada jam berdekatan.'
                  : 'sedang melatih member lain di jam ini.'}{' '}
                Pilih pelatih lain yang tersedia untuk jam tersebut.
              </p>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-5 max-h-[65vh] overflow-y-auto">
              {/* Alert Status Coach Saat Ini */}
              <div className="p-3.5 rounded-xl bg-[#FFFBEB] border border-[#E5CFA0] flex items-start gap-3 text-xs text-[#7C5314]">
                <HiExclamationTriangle className="w-4 h-4 text-[#92400E] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">
                    {alternativeModal.status.badgeText === 'Beda Lapangan'
                      ? 'Kendala Kontinuitas Lapangan'
                      : 'Jadwal Coach Sudah Terisi'}
                  </p>
                  <p className="text-[#92400E] mt-0.5">
                    {alternativeModal.status.reason}
                  </p>
                </div>
              </div>

              {/* Opsi Pelatih Alternatif yang Kosong */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-xs font-semibold text-[#525652]">
                    Pelatih siap melatih jam {alternativeModal.slot}
                  </h4>
                  <span className="text-xs font-mono tabular-nums font-medium text-[#163D2B] bg-[#EEF4F0] px-2.5 py-0.5 rounded-md border border-[#BDD3C5]">
                    {alternativeModal.alternatives.length} tersedia
                  </span>
                </div>

                {alternativeModal.alternatives.length > 0 ? (
                  <div className="space-y-2.5">
                    {alternativeModal.alternatives.map((altCoach) => {
                      const coachKey = altCoach.id || altCoach.uid;
                      return (
                        <div
                          key={coachKey}
                          className="p-3.5 rounded-xl border border-[rgba(24,26,24,0.09)] hover:border-[#163D2B]/40 bg-[#F7F6F2] transition-colors flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <Avatar
                              src={altCoach.photoURL}
                              name={altCoach.displayName || altCoach.name}
                              size="md"
                              className="shrink-0"
                            />
                            <div className="min-w-0">
                              <h5 className="text-sm font-semibold text-[#181A18] truncate">
                                {altCoach.displayName || altCoach.name}
                              </h5>
                              <p className="text-xs text-[#666B66] truncate">
                                {altCoach.specialty || altCoach.experience || 'Pelatih Berlisensi Volta'}
                              </p>
                              <div className="flex items-center gap-1.5 mt-1">
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#163D2B] bg-[#EEF4F0] px-2 py-0.5 rounded-md">
                                  <HiCheckCircleSolid className="w-3 h-3 text-[#163D2B]" />
                                  Kosong jam {alternativeModal.slot}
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
                                `Berhasil beralih ke ${altCoach.displayName || altCoach.name} untuk sesi pukul ${alternativeModal.slot} - ${calculateEndTime(alternativeModal.slot)}. Silakan simpan jadwal latihan Anda.`
                              );
                              setAlternativeModal(null);
                            }}
                            className="shrink-0 h-9 px-3.5 bg-[#163D2B] hover:bg-[#112F21] text-white rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer"
                          >
                            <span>Pilih Coach Ini</span>
                            <HiArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-[#F0EEE8] border border-[rgba(24,26,24,0.09)] text-center text-xs text-[#525652]">
                    {isHeadCoachPackage
                      ? 'Paket Head Coach hanya dapat dijadwalkan bersama Coach Abdi. Silakan pilih jam atau lapangan lain.'
                      : 'Tidak ada pelatih spesifik yang kosong di jam ini. Anda dapat memilih opsi Rekomendasi Admin di bawah.'}
                  </div>
                )}
              </div>

              {/* Opsi Rekomendasi Admin Volta */}
              {!isHeadCoachPackage && (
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
              )}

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
