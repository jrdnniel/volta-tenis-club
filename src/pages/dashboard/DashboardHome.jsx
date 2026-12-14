import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { BOOKING_STATUS, DUES_STATUS } from '../../utils/constants';
import { getAllBookings, getCoachBookings, getMyBookings } from '../../services/bookingService';
import { getAllMembers, getAllCoaches } from '../../services/memberService';
import { getDuesByStatus } from '../../services/duesService';
import { formatCurrency, formatDate } from '../../utils/formatters';
import Card from '../../components/common/Card';
import StatusChip from '../../components/common/StatusChip';
import Spinner from '../../components/common/Spinner';
import {
  HiCalendarDays,
  HiCheckCircle,
  HiClock,
  HiBellAlert,
  HiExclamationTriangle,
  HiChevronLeft,
  HiChevronRight,
  HiMapPin,
  HiAcademicCap,
  HiPlus,
} from 'react-icons/hi2';
import {
  getAllPackageOrders,
  getMemberActivePackages,
} from '../../services/memberPackageService';

const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const DAY_NAMES = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

const toDateStr = (d) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getTodayStr = () => toDateStr(new Date());

const formatIndoDateLong = (dateStr) => {
  if (!dateStr) return '-';
  try {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
      return `${days[d.getDay()]}, ${d.getDate()} ${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
    }
    return formatDate(dateStr);
  } catch {
    return formatDate(dateStr);
  }
};

const StatCard = ({ label, value, subtext, accent = false }) => (
  <Card className="flex flex-col justify-between h-full">
    <p className="text-xs font-medium text-[#525652]">{label}</p>
    <p
      className={`text-2xl sm:text-[30px] font-mono tabular-nums font-medium tracking-tight mt-2 ${
        accent ? 'text-[#8E2A2A]' : 'text-[#181A18]'
      }`}
    >
      {value}
    </p>
    {subtext && <p className="text-xs text-[#666B66] mt-1.5">{subtext}</p>}
  </Card>
);

const DashboardHome = () => {
  const { userProfile, isAdmin, isCoach } = useAuth();
  const [stats, setStats] = useState({
    totalMembers: 0,
    totalBookings: 0,
    todayBookings: 0,
    unpaidDues: 0,
    activeCoaches: 0,
  });
  const [adminAllBookings, setAdminAllBookings] = useState([]);
  const [coachAllBookings, setCoachAllBookings] = useState([]);
  const [recentBookings, setRecentBookings] = useState([]);
  const [recentDues, setRecentDues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expiringPackagesCount, setExpiringPackagesCount] = useState(0);
  const [memberExpiringPkg, setMemberExpiringPkg] = useState(null);

  // State Kalender Mini Interaktif untuk Member
  const [memberAllBookings, setMemberAllBookings] = useState([]);
  const [calendarDate, setCalendarDate] = useState(() => new Date());
  const [selectedCalendarDay, setSelectedCalendarDay] = useState(getTodayStr());

  useEffect(() => {
    if (!userProfile) return;

    const uid = userProfile.uid || userProfile.id;
    const today = getTodayStr();
    let active = true;

    const loadDashboardData = async () => {
      if (isAdmin) {
        try {
          const allBookings = await getAllBookings();
          if (!active) return;

          const confirmedBookings = allBookings.filter(
            (b) => b.status === BOOKING_STATUS.CONFIRMED
          );
          const todayBookings = allBookings.filter(
            (b) => b.date === today && b.status !== BOOKING_STATUS.CANCELLED
          );

          const sorted = [...allBookings].sort((a, b) => {
            const dateDiff = (b.date || '').localeCompare(a.date || '');
            if (dateDiff !== 0) return dateDiff;
            return (b.startTime || '').localeCompare(a.startTime || '');
          });

          setAdminAllBookings(allBookings);
          setStats((prev) => ({
            ...prev,
            totalBookings: confirmedBookings.length,
            todayBookings: todayBookings.length,
          }));
          setCoachAllBookings(sorted);
          setRecentBookings(sorted.slice(0, 6));
          setLoading(false);
        } catch (err) {
          console.error('Error loading bookings (admin):', err);
          if (active) setLoading(false);
        }

        try {
          const [membersList, coachesList, unpaidDuesList, allPackages] = await Promise.all([
            getAllMembers(true),
            getAllCoaches(false),
            getDuesByStatus([DUES_STATUS.UNPAID, DUES_STATUS.PARTIAL]),
            getAllPackageOrders(),
          ]);
          if (!active) return;

          setStats((prev) => ({
            ...prev,
            totalMembers: membersList.length,
            activeCoaches: coachesList.length,
            unpaidDues: unpaidDuesList.length,
          }));
          setRecentDues(unpaidDuesList.slice(0, 6));

          const expCount = allPackages.filter(
            (p) =>
              p.status === 'active' &&
              (p.sessionCount || 1) >= 10 &&
              (p.remainingSessions ?? p.sessionCount ?? 1) <= 2 &&
              (p.remainingSessions ?? 1) > 0
          ).length;
          setExpiringPackagesCount(expCount);
        } catch (e) {
          console.error('Error fetching admin extra stats:', e);
        }
      } else if (isCoach) {
        try {
          const myCoachBookings = await getCoachBookings(uid);
          if (!active) return;

          const activeBookings = myCoachBookings.filter(
            (b) => b.status === BOOKING_STATUS.CONFIRMED
          );
          const todayBookings = myCoachBookings.filter(
            (b) => b.date === today && b.status !== BOOKING_STATUS.CANCELLED
          );

          const sorted = [...myCoachBookings].sort((a, b) => {
            const dateDiff = (b.date || '').localeCompare(a.date || '');
            if (dateDiff !== 0) return dateDiff;
            return (b.startTime || '').localeCompare(a.startTime || '');
          });

          setStats((prev) => ({
            ...prev,
            totalBookings: activeBookings.length,
            todayBookings: todayBookings.length,
            totalMembers: 0,
            unpaidDues: 0,
            activeCoaches: 0,
          }));
          setCoachAllBookings(sorted);
          setRecentBookings(sorted.slice(0, 6));
          setRecentDues([]);
          setLoading(false);
        } catch (err) {
          console.error('Error loading bookings (coach):', err);
          if (active) setLoading(false);
        }
      } else {
        try {
          const myMemberBookings = await getMyBookings(uid);
          if (!active) return;

          const todayBookings = myMemberBookings.filter(
            (b) => b.date === today && b.status !== BOOKING_STATUS.CANCELLED
          );

          const sorted = [...myMemberBookings].sort((a, b) => {
            const dateDiff = (b.date || '').localeCompare(a.date || '');
            if (dateDiff !== 0) return dateDiff;
            return (b.startTime || '').localeCompare(a.startTime || '');
          });

          setMemberAllBookings(myMemberBookings);
          setStats({
            totalMembers: 0,
            totalBookings: myMemberBookings.length,
            todayBookings: todayBookings.length,
            unpaidDues: 0,
            activeCoaches: 0,
          });
          setRecentBookings(sorted.slice(0, 5));
          setRecentDues([]);
          setLoading(false);
        } catch (err) {
          console.error('Error loading bookings (member):', err);
          if (active) setLoading(false);
        }

        try {
          const myActivePkgs = await getMemberActivePackages(uid);
          if (!active) return;
          const foundExpiring = myActivePkgs.find(
            (p) =>
              (p.sessionCount || 1) >= 10 &&
              (p.remainingSessions ?? 1) <= 2 &&
              (p.remainingSessions ?? 1) > 0
          );
          setMemberExpiringPkg(foundExpiring || null);
        } catch (e) {
          console.error('Error fetching member packages:', e);
        }
      }
    };

    loadDashboardData();
    const intervalId = setInterval(loadDashboardData, 15000);

    return () => {
      active = false;
      clearInterval(intervalId);
    };
  }, [userProfile, isAdmin, isCoach]);

  // 7-day booking chart data (H-3 to H+3 from live bookings)
  const [chartBaseDate] = useState(() => new Date());
  const weeklyChartData = useMemo(() => {
    const base = chartBaseDate;
    const todayIso = toDateStr(base);
    const shortDays = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    const result = [];

    for (let offset = -3; offset <= 3; offset++) {
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset);
      const iso = toDateStr(d);
      const count = adminAllBookings.filter(
        (b) => b.date === iso && b.status !== BOOKING_STATUS.CANCELLED
      ).length;

      result.push({
        iso,
        dayLabel: shortDays[d.getDay()],
        dateNum: d.getDate(),
        count,
        isToday: iso === todayIso,
      });
    }
    return result;
  }, [adminAllBookings, chartBaseDate]);

  const maxWeeklyCount = Math.max(4, ...weeklyChartData.map((d) => d.count));

  // Kalkulasi Kalender Mini Member
  const currentYear = calendarDate.getFullYear();
  const currentMonth = calendarDate.getMonth();
  const todayStr = getTodayStr();

  const handlePrevMonth = () => {
    setCalendarDate(new Date(currentYear, currentMonth - 1, 1));
  };

  const handleNextMonth = () => {
    setCalendarDate(new Date(currentYear, currentMonth + 1, 1));
  };

  const handleCurrentMonth = () => {
    const now = new Date();
    setCalendarDate(now);
    setSelectedCalendarDay(getTodayStr());
  };

  const firstDayRaw = new Date(currentYear, currentMonth, 1).getDay();
  const firstDay = firstDayRaw === 0 ? 6 : firstDayRaw - 1;
  const daysInCurrentMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const daysInPrevMonth = new Date(currentYear, currentMonth, 0).getDate();

  const calendarDays = [];

  for (let i = firstDay - 1; i >= 0; i--) {
    const day = daysInPrevMonth - i;
    const prevDate = new Date(currentYear, currentMonth - 1, day);
    calendarDays.push({ day, dateStr: toDateStr(prevDate), isCurrentMonth: false });
  }

  for (let day = 1; day <= daysInCurrentMonth; day++) {
    const curDate = new Date(currentYear, currentMonth, day);
    calendarDays.push({ day, dateStr: toDateStr(curDate), isCurrentMonth: true });
  }

  const remainingCells = (7 - (calendarDays.length % 7)) % 7;
  for (let day = 1; day <= remainingCells; day++) {
    const nextDate = new Date(currentYear, currentMonth + 1, day);
    calendarDays.push({ day, dateStr: toDateStr(nextDate), isCurrentMonth: false });
  }

  const sessionsOnSelectedDay = memberAllBookings
    .filter((b) => b.date === selectedCalendarDay)
    .sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-4 border-b border-[rgba(24,26,24,0.09)]">
        <div>
          <h1 className="font-serif text-3xl font-normal text-[#181A18] tracking-tight">
            {isAdmin ? 'Operasional Klub' : isCoach ? 'Jadwal Mengajar' : 'Aktivitas Latihan'}
          </h1>
          <p className="text-sm text-[#525652] mt-1">
            {userProfile?.displayName || 'Pengguna'} ·{' '}
            {isAdmin
              ? 'Ringkasan jadwal, anggota, dan pembayaran Volta Tennis Club'
              : isCoach
              ? 'Ringkasan sesi mengajar terkonfirmasi hari ini'
              : 'Kalender sesi latihan dan akses paket aktif Anda'}
          </p>
        </div>
        <span className="text-xs font-mono tabular-nums text-[#666B66]">
          {formatIndoDateLong(todayStr)}
        </span>
      </div>

      {/* Alert Paket Hampir Habis untuk Admin */}
      {isAdmin && expiringPackagesCount > 0 && (
        <div className="bg-[#FDF8EB] border border-[#E5CFA0] rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#F5E8C7] text-[#7C5314] flex items-center justify-center shrink-0">
              <HiBellAlert className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#7C5314]">Pemberitahuan kuota</p>
              <h3 className="text-sm font-medium text-[#181A18] mt-0.5">
                {expiringPackagesCount} paket member tersisa 1–2 sesi
              </h3>
              <p className="text-xs text-[#525652] mt-0.5">
                Anda dapat mengirimkan pengingat perpanjangan paket melalui daftar anggota.
              </p>
            </div>
          </div>
          <Link
            to="/dashboard/members"
            className="inline-flex items-center px-3.5 py-2 rounded-lg text-xs font-medium bg-[#7C5314] hover:bg-[#62400E] text-white transition-colors shrink-0 self-start sm:self-auto"
          >
            Kelola Member &rarr;
          </Link>
        </div>
      )}

      {/* Alert Kuota Paket Hampir Habis untuk Member */}
      {!isAdmin && !isCoach && memberExpiringPkg && (
        <div className="bg-[#FDF8EB] border border-[#E5CFA0] rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#F5E8C7] text-[#7C5314] flex items-center justify-center shrink-0">
              <HiExclamationTriangle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#7C5314]">Pengingat kuota</p>
              <h3 className="text-sm font-medium text-[#181A18] mt-0.5">
                Sisa kuota &ldquo;{memberExpiringPkg.packageName}&rdquo; tersisa {memberExpiringPkg.remainingSessions} sesi
              </h3>
              <p className="text-xs text-[#525652] mt-0.5">
                Pesan atau perpanjang paket baru di Rate Card agar jadwal latihan bersama Coach {memberExpiringPkg.coachName || 'Volta'} berlanjut.
              </p>
            </div>
          </div>
          <Link
            to="/dashboard/rate-card"
            className="inline-flex items-center px-3.5 py-2 rounded-lg text-xs font-medium bg-[#163D2B] hover:bg-[#112F21] text-white transition-colors shrink-0 self-start sm:self-auto"
          >
            Perpanjang Paket &rarr;
          </Link>
        </div>
      )}

      {/* Stat Cards Row */}
      <div className={`grid grid-cols-1 sm:grid-cols-2 ${isAdmin ? 'lg:grid-cols-5' : 'lg:grid-cols-2'} gap-4`}>
        {isAdmin && (
          <StatCard
            label="Anggota aktif"
            value={stats.totalMembers}
            subtext="Member terdaftar"
          />
        )}
        <StatCard
          label={isAdmin ? 'Sesi terjadwal' : isCoach ? 'Sesi mengajar' : 'Total sesi latihan'}
          value={stats.totalBookings}
          subtext={isAdmin ? 'Status aktif' : 'Semua waktu'}
        />
        <StatCard
          label="Sesi hari ini"
          value={stats.todayBookings}
          subtext={formatIndoDateLong(todayStr)}
        />
        {isAdmin && (
          <StatCard
            label="Pembayaran tertunda"
            value={stats.unpaidDues}
            subtext="Menunggu pelunasan"
            accent={stats.unpaidDues > 0}
          />
        )}
        {isAdmin && (
          <StatCard
            label="Pelatih aktif"
            value={stats.activeCoaches}
            subtext="Coach resmi Volta"
          />
        )}
      </div>

      {/* Admin: Chart (2/3) + Dues Summary (1/3), plus Recent Bookings Table */}
      {isAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Chart Jadwal 7 Hari */}
          <Card className="lg:col-span-8 flex flex-col justify-between min-h-[296px]">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h2 className="text-base font-medium text-[#181A18]">
                  Volume Sesi Latihan (7 Hari)
                </h2>
                <p className="text-xs text-[#666B66] mt-0.5">
                  Distribusi sesi aktif H-3 hingga H+3 dari jadwal terkonfirmasi
                </p>
              </div>
              <Link
                to="/dashboard/all-bookings"
                className="text-xs font-medium text-[#163D2B] hover:underline shrink-0"
              >
                Semua Sesi &rarr;
              </Link>
            </div>

            <div className="flex-1 flex items-end gap-3 sm:gap-5 pt-6 pb-2 h-[200px] border-b border-[rgba(24,26,24,0.09)]">
              {weeklyChartData.map((bar) => {
                const heightPct = Math.round((bar.count / maxWeeklyCount) * 100);
                return (
                  <div key={bar.iso} className="flex-1 flex flex-col items-center justify-end h-full gap-2">
                    <span className="text-xs font-mono tabular-nums text-[#525652]">
                      {bar.count}
                    </span>
                    <div className="w-full max-w-[44px] h-[140px] flex items-end justify-center bg-[#F4F2EC] rounded-t-md overflow-hidden">
                      <div
                        className={`w-full rounded-t-md transition-all duration-300 ${
                          bar.isToday ? 'bg-[#163D2B]' : 'bg-[#8CB09A]'
                        }`}
                        style={{ height: `${Math.max(bar.count > 0 ? 10 : 0, heightPct)}%` }}
                      />
                    </div>
                    <div className="text-center leading-tight">
                      <span
                        className={`block text-[11px] font-medium ${
                          bar.isToday ? 'text-[#163D2B]' : 'text-[#666B66]'
                        }`}
                      >
                        {bar.dayLabel}
                      </span>
                      <span className="block text-[11px] font-mono tabular-nums text-[#666B66]">
                        {bar.dateNum}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Pembayaran tertunda (1/3) */}
          <Card className="lg:col-span-4 flex flex-col">
            <Card.Header className="mb-3">
              <Card.Title>Pembayaran tertunda</Card.Title>
              <Link to="/dashboard/dues" className="text-xs font-medium text-[#163D2B] hover:underline">
                Kelola &rarr;
              </Link>
            </Card.Header>

            {recentDues.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center py-8 text-center">
                <HiCheckCircle className="w-8 h-8 text-[#163D2B]/40 mb-2" />
                <p className="text-xs text-[#666B66]">Semua pembayaran telah diverifikasi</p>
              </div>
            ) : (
              <div className="divide-y divide-[rgba(24,26,24,0.08)]">
                {recentDues.map((dues) => (
                  <div key={dues.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#181A18] truncate">{dues.userName}</p>
                      <p className="text-xs font-mono tabular-nums text-[#666B66]">
                        {formatCurrency(dues.amount)}
                      </p>
                    </div>
                    <StatusChip status={dues.status} />
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Banner Pelatih atau Member */}
      {isCoach ? (
        <div className="bg-[#163D2B] rounded-xl p-6 sm:p-7 text-[#FAF8F3] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="max-w-xl">
            <p className="text-xs font-medium text-[#B8D1C2] mb-1">
              Portal pelatih
            </p>
            <h2 className="font-serif text-2xl font-normal text-white tracking-tight mb-1.5">
              Kelola Sesi Latihan &amp; Laporan Lapangan
            </h2>
            <p className="text-xs sm:text-sm text-[#DCE7E0] leading-relaxed">
              Pantau jadwal sesi mengajar murid yang telah terkonfirmasi dan kirimkan laporan penyelesaian atau kondisi hujan secara langsung.
            </p>
          </div>
          <Link
            to="/dashboard/coach-sessions"
            className="inline-flex items-center px-4 py-2.5 bg-[#FAF8F3] text-[#163D2B] hover:bg-[#EAE7DE] rounded-lg text-xs font-medium transition-colors shrink-0 self-start md:self-auto"
          >
            Buka Sesi Mengajar &rarr;
          </Link>
        </div>
      ) : !isAdmin && (
        <div className="bg-[#163D2B] rounded-xl p-6 sm:p-7 text-[#FAF8F3] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="max-w-xl">
            <p className="text-xs font-medium text-[#B8D1C2] mb-1">
              Pelatihan tenis Volta
            </p>
            <h2 className="font-serif text-2xl font-normal text-white tracking-tight mb-1.5">
              Jadwalkan Sesi Latihan Bersama Coach Resmi
            </h2>
            <p className="text-xs sm:text-sm text-[#DCE7E0] leading-relaxed">
              Lihat profil pelatih Volta dan pilih paket latihan sesuai kebutuhan Anda (dewasa maupun junior).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              to="/dashboard/coaches-list"
              className="px-4 py-2.5 bg-[#FAF8F3] text-[#163D2B] hover:bg-[#EAE7DE] rounded-lg text-xs font-medium transition-colors"
            >
              Daftar Pelatih
            </Link>
            <Link
              to="/dashboard/booking"
              className="px-4 py-2.5 bg-transparent hover:bg-white/10 text-white border border-white/25 rounded-lg text-xs font-medium transition-colors"
            >
              Pesan Sesi Latihan
            </Link>
          </div>
        </div>
      )}

      {/* BAGIAN KHUSUS MEMBER: KALENDER MINI JADWAL INTERAKTIF */}
      {!isAdmin && !isCoach && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Kolom Kiri: Kalender Mini Bulanan */}
          <Card className="lg:col-span-7">
            <div className="flex items-center justify-between pb-3.5 border-b border-[rgba(24,26,24,0.08)] mb-4">
              <div className="flex items-center gap-2.5">
                <HiCalendarDays className="w-5 h-5 text-[#163D2B] shrink-0" />
                <div>
                  <h2 className="text-base font-medium text-[#181A18]">
                    {MONTH_NAMES[currentMonth]} {currentYear}
                  </h2>
                  <p className="text-xs text-[#666B66]">
                    Pilih tanggal untuk melihat jadwal latihan
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleCurrentMonth}
                  className="px-2.5 py-1 text-xs font-medium text-[#525652] hover:text-[#163D2B] hover:bg-[#F4F2EC] rounded-md transition-colors mr-1"
                >
                  Hari ini
                </button>
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  className="p-1.5 rounded-lg border border-[rgba(24,26,24,0.12)] text-[#525652] hover:bg-[#F4F2EC] hover:text-[#181A18] transition-colors"
                  title="Bulan sebelumnya"
                >
                  <HiChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  className="p-1.5 rounded-lg border border-[rgba(24,26,24,0.12)] text-[#525652] hover:bg-[#F4F2EC] hover:text-[#181A18] transition-colors"
                  title="Bulan berikutnya"
                >
                  <HiChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center mb-2">
              {DAY_NAMES.map((name) => (
                <div key={name} className="text-xs font-medium text-[#666B66] py-1">
                  {name}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {calendarDays.map((cell, idx) => {
                const isSelected = cell.dateStr === selectedCalendarDay;
                const isToday = cell.dateStr === todayStr;
                const dayBookings = memberAllBookings.filter(
                  (b) => b.date === cell.dateStr
                );
                const hasSession = dayBookings.length > 0;
                const hasActive = dayBookings.some(
                  (b) =>
                    b.status === BOOKING_STATUS.CONFIRMED ||
                    (!b.status && b.status !== BOOKING_STATUS.CANCELLED)
                );

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedCalendarDay(cell.dateStr)}
                    className={`min-h-[50px] sm:min-h-[56px] p-1.5 rounded-lg flex flex-col items-center justify-between transition-colors ${
                      !cell.isCurrentMonth
                        ? 'text-[#B2B7B2] hover:bg-[#F7F6F2]'
                        : isSelected
                        ? 'bg-[#163D2B] text-white font-medium'
                        : isToday
                        ? 'bg-[#FDF8EB] text-[#7C5314] font-medium border border-[#E5CFA0]'
                        : 'text-[#181A18] hover:bg-[#F4F2EC]'
                    }`}
                  >
                    <span className="text-xs font-mono tabular-nums leading-none">{cell.day}</span>

                    {hasSession ? (
                      <div className="flex items-center gap-1 mt-1">
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            hasActive
                              ? isSelected
                                ? 'bg-[#FAF8F3]'
                                : 'bg-[#163D2B]'
                              : isSelected
                              ? 'bg-white/60'
                              : 'bg-[#8A908A]'
                          }`}
                        />
                        {dayBookings.length > 1 && (
                          <span
                            className={`text-[10px] font-mono tabular-nums leading-none ${
                              isSelected ? 'text-[#DCE7E0]' : 'text-[#525652]'
                            }`}
                          >
                            {dayBookings.length}
                          </span>
                        )}
                      </div>
                    ) : isToday ? (
                      <span className="text-[10px] text-[#7C5314] leading-none mt-1">
                        Hari ini
                      </span>
                    ) : (
                      <span className="w-1.5 h-1.5 opacity-0" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-5 pt-3.5 mt-4 border-t border-[rgba(24,26,24,0.08)] text-xs text-[#666B66]">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#163D2B]" />
                <span>Sesi aktif</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#8A908A]" />
                <span>Sesi selesai</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#D7A241]" />
                <span>Hari ini</span>
              </div>
            </div>
          </Card>

          {/* Kolom Kanan: Detail Hari Terpilih */}
          <Card className="lg:col-span-5 h-full flex flex-col justify-between">
            <div>
              <div className="pb-3 border-b border-[rgba(24,26,24,0.08)] mb-4">
                <p className="text-xs text-[#666B66]">Jadwal tanggal terpilih</p>
                <h3 className="text-base font-medium text-[#181A18] mt-0.5">
                  {formatIndoDateLong(selectedCalendarDay)}
                </h3>
              </div>

              {sessionsOnSelectedDay.length === 0 ? (
                <div className="py-8 text-center bg-[#F7F6F2] rounded-xl border border-[rgba(24,26,24,0.06)] p-4">
                  <HiCalendarDays className="w-8 h-8 text-[#9FA49F] mx-auto mb-2" />
                  <p className="text-sm font-medium text-[#181A18]">
                    Belum ada sesi pada tanggal ini
                  </p>
                  <p className="text-xs text-[#666B66] mt-1 max-w-xs mx-auto leading-relaxed">
                    Anda dapat memesan sesi latihan baru dengan slot waktu yang tersedia.
                  </p>
                  <div className="mt-4">
                    <Link
                      to={`/dashboard/booking?date=${selectedCalendarDay}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#163D2B] hover:bg-[#112F21] text-white rounded-lg text-xs font-medium transition-colors"
                    >
                      <HiPlus className="w-3.5 h-3.5" />
                      <span>Pesan Sesi Tanggal Ini</span>
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {sessionsOnSelectedDay.map((b) => {
                    const isBasecamp =
                      b.courtType === 'basecamp' ||
                      (!b.courtType && b.courtId !== 'out_basecamp' && b.courtId !== 'member_court');

                    return (
                      <div
                        key={b.id}
                        className="p-3.5 rounded-xl border border-[rgba(24,26,24,0.09)] bg-[#F7F6F2] space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-white border border-[rgba(24,26,24,0.09)] text-[#163D2B] text-xs font-mono tabular-nums font-medium">
                            <HiClock className="w-3.5 h-3.5" />
                            {b.startTime} - {b.endTime} WIB
                          </span>
                          <StatusChip status={b.status} />
                        </div>

                        <div className="text-xs space-y-1 pt-0.5">
                          <p className="font-medium text-[#181A18] flex items-center gap-1.5">
                            <HiAcademicCap className="w-3.5 h-3.5 text-[#163D2B] shrink-0" />
                            <span>Pelatih: {b.coachName || 'Pelatih Volta'}</span>
                          </p>
                          <p className="text-[#525652] flex items-center gap-1.5">
                            <HiMapPin className="w-3.5 h-3.5 text-[#666B66] shrink-0" />
                            <span>{(b.courtName || (isBasecamp ? 'Basecamp Volta' : 'Out Basecamp'))?.replace(/—/g, '-')}</span>
                          </p>
                          <p className="text-xs text-[#666B66] pl-5">
                            Paket: {b.packageName || 'Sesi Pelatihan'}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[rgba(24,26,24,0.08)] mt-4 flex items-center justify-between text-xs">
              <span className="font-mono tabular-nums text-[#666B66]">
                Total {memberAllBookings.length} sesi terdaftar
              </span>
              <Link
                to="/dashboard/my-bookings"
                className="font-medium text-[#163D2B] hover:underline"
              >
                Lihat Semua Riwayat &rarr;
              </Link>
            </div>
          </Card>
        </div>
      )}

      {/* Daftar Peserta Latihan In Basecamp untuk Coach */}
      {isCoach && (() => {
        const inBasecampList = coachAllBookings.filter(
          (b) =>
            b.courtType !== 'out_basecamp' &&
            b.courtType !== 'member_court' &&
            b.courtId !== 'out_basecamp' &&
            b.status !== BOOKING_STATUS.CANCELLED
        );
        const grouped = new Map();
        inBasecampList.forEach((b) => {
          const court = b.courtName || 'Basecamp Volta';
          const key = `${b.date || ''}|${b.startTime || ''}|${b.endTime || ''}|${court}`;
          if (!grouped.has(key)) {
            grouped.set(key, {
              key,
              date: b.date,
              startTime: b.startTime,
              endTime: b.endTime,
              courtName: court,
              participants: [],
            });
          }
          grouped.get(key).participants.push(b);
        });
        const groups = Array.from(grouped.values()).slice(0, 8);

        return (
          <Card>
            <Card.Header>
              <div>
                <Card.Title>Daftar Peserta Latihan In Basecamp</Card.Title>
                <p className="text-xs text-[#666B66] mt-0.5">
                  Peserta, paket/kelas, dan waktu latihan sesi In Basecamp yang ditugaskan kepada Anda
                </p>
              </div>
              <Link
                to="/dashboard/coach-sessions"
                className="text-xs font-medium text-[#163D2B] hover:underline shrink-0"
              >
                Kelola Sesi &rarr;
              </Link>
            </Card.Header>

            {groups.length === 0 ? (
              <p className="text-xs text-[#666B66] py-6 text-center">
                Belum ada peserta latihan In Basecamp yang ditugaskan.
              </p>
            ) : (
              <div className="space-y-3">
                {groups.map((grp) => (
                  <div
                    key={grp.key}
                    className="p-3.5 rounded-xl border border-[rgba(24,26,24,0.09)] bg-[#F7F6F2] space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-md bg-white border border-[rgba(24,26,24,0.09)] font-medium text-[#181A18] tabular-nums">
                          {formatIndoDateLong(grp.date)}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-md bg-white border border-[rgba(24,26,24,0.09)] font-medium text-[#163D2B] tabular-nums">
                          {grp.startTime} - {grp.endTime} WIB
                        </span>
                        <span className="px-2.5 py-0.5 rounded-md bg-[#EEF4F0] text-[#163D2B] font-medium">
                          {grp.courtName}
                        </span>
                      </div>
                      <span className="font-semibold text-[#181A18] tabular-nums">
                        {grp.participants.length} Peserta
                      </span>
                    </div>

                    <div className="divide-y divide-[rgba(24,26,24,0.08)] bg-white rounded-lg border border-[rgba(24,26,24,0.08)]">
                      {grp.participants.map((p, idx) => (
                        <div
                          key={p.id}
                          className="px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-5 h-5 rounded-full bg-[#EEF4F0] text-[#163D2B] font-semibold flex items-center justify-center shrink-0 tabular-nums">
                              {idx + 1}
                            </span>
                            <span className="font-semibold text-[#181A18] truncate">
                              {p.userName || 'Member Volta'}
                            </span>
                            {(p.userPhone || p.userEmail) && (
                              <span className="text-[11px] text-[#666B66] truncate">
                                ({p.userPhone || p.userEmail})
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="px-2 py-0.5 rounded bg-[#F0EEE8] text-[#181A18] font-medium">
                              {p.packageName || 'Sesi Pelatihan'}
                            </span>
                            <StatusChip status={p.status} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        );
      })()}

      {/* ADMIN & COACH VIEW: RECENT BOOKINGS */}
      {(isAdmin || isCoach) && (
        <Card>
          <Card.Header>
            <Card.Title>
              {isCoach ? 'Sesi Mengajar Terbaru' : 'Sesi Latihan Klub Terbaru'}
            </Card.Title>
            <Link
              to={isCoach ? '/dashboard/coach-sessions' : '/dashboard/all-bookings'}
              className="text-xs font-medium text-[#163D2B] hover:underline"
            >
              Lihat Semua &rarr;
            </Link>
          </Card.Header>

          {recentBookings.length === 0 ? (
            <div className="text-center py-8">
              <HiCalendarDays className="w-8 h-8 text-[#9FA49F] mx-auto mb-2" />
              <p className="text-xs text-[#666B66]">
                {isCoach ? 'Belum ada sesi mengajar yang terdaftar' : 'Belum ada sesi latihan'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[rgba(24,26,24,0.08)]">
              {recentBookings.map((booking) => (
                <div
                  key={booking.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#181A18] truncate">
                      {isCoach
                        ? `${booking.userName || 'Member Volta'}`
                        : `${booking.userName || 'Member'} · Coach ${booking.coachName || 'Volta'}`}
                    </p>
                    <p className="text-xs text-[#666B66] mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-mono tabular-nums">
                        {formatDate(booking.date)} · {booking.startTime} - {booking.endTime}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-[#163D2B]">
                        {(booking.courtName || 'Basecamp Volta')?.replace(/—/g, '-')}
                      </span>
                    </p>
                  </div>
                  <div className="shrink-0">
                    <StatusChip status={booking.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
};

export default DashboardHome;
