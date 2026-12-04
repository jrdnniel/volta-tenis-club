import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { getMyBookings, cancelBooking, memberConfirmBooking } from '../../services/bookingService';
import { getMemberActivePackages } from '../../services/memberPackageService';
import BookingCard from '../../components/booking/BookingCard';
import Spinner from '../../components/common/Spinner';
import { BOOKING_STATUS } from '../../utils/constants';
import {
  HiClipboardDocumentList,
  HiClock,
  HiCheckBadge,
  HiXCircle,
  HiPlus,
  HiCalendarDays,
  HiAcademicCap,
  HiDocumentText,
  HiBookmarkSquare,
} from 'react-icons/hi2';

const MyBookingsPage = () => {
  const { userProfile } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [activePackages, setActivePackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState(null);
  const [confirmingId, setConfirmingId] = useState(null);
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'calendar'
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [filter, setFilter] = useState('all'); // 'all' | 'confirmed' | 'completed' | 'cancelled'
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const fetchBookings = async () => {
    if (!userProfile?.uid) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [bookingsData, packagesData] = await Promise.all([
        getMyBookings(userProfile.uid),
        getMemberActivePackages(userProfile.uid),
      ]);
      setBookings(bookingsData);
      setActivePackages(packagesData);
    } catch (err) {
      console.error('Error fetching bookings:', err);
      setError(err?.message || 'Gagal memuat data booking.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, [userProfile]);

  const handleCancel = async (bookingId) => {
    if (!window.confirm('Apakah Anda yakin ingin membatalkan booking ini? Pembatalan mandiri hanya berlaku maksimal H-24 jam sebelum sesi dimulai.')) return;

    setCancellingId(bookingId);
    setError('');
    try {
      await cancelBooking(bookingId);
      setSuccess('Booking berhasil dibatalkan dan kuota sesi telah dikembalikan ke paket aktif.');
      await fetchBookings();
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      setError(err?.message || 'Gagal membatalkan booking. Silakan coba lagi.');
    } finally {
      setCancellingId(null);
    }
  };

  const handleMemberConfirm = async (bookingId) => {
    setConfirmingId(bookingId);
    setError('');
    try {
      await memberConfirmBooking(bookingId);
      setSuccess('Terima kasih! Konfirmasi berakhirnya sesi latihan berhasil dicatat.');
      await fetchBookings();
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      setError(err?.message || 'Gagal mengonfirmasi sesi berakhir.');
    } finally {
      setConfirmingId(null);
    }
  };

  const filteredBookings = bookings.filter((b) => {
    if (filter === 'confirmed') return b.status === BOOKING_STATUS.CONFIRMED;
    if (filter === 'completed')
      return (
        b.status === BOOKING_STATUS.COMPLETED ||
        b.status === BOOKING_STATUS.COMPLETED_BY_COACH
      );
    if (filter === 'cancelled') return b.status === BOOKING_STATUS.CANCELLED;
    return true;
  });

  // Stats
  const confirmedCount = bookings.filter((b) => b.status === BOOKING_STATUS.CONFIRMED).length;
  const completedCount = bookings.filter(
    (b) =>
      b.status === BOOKING_STATUS.COMPLETED ||
      b.status === BOOKING_STATUS.COMPLETED_BY_COACH
  ).length;
  const cancelledCount = bookings.filter((b) => b.status === BOOKING_STATUS.CANCELLED).length;

  const statCards = [
    {
      key: 'all',
      label: 'Total Sesi',
      value: bookings.length,
      subtext: 'Semua riwayat latihan',
      icon: HiClipboardDocumentList,
      iconBg: 'bg-slate-100 text-slate-700 group-hover:bg-slate-200',
      borderActive: 'border-slate-800 ring-2 ring-slate-800/10 shadow-md bg-white',
      borderInactive: 'border-stone-200/90 bg-white hover:border-slate-300 hover:shadow-xs',
    },
    {
      key: 'confirmed',
      label: 'Belum Selesai',
      value: confirmedCount,
      subtext: 'Menunggu jadwal latihan',
      icon: HiClock,
      iconBg: 'bg-emerald-50 text-emerald-700 group-hover:bg-emerald-100',
      borderActive: 'border-emerald-600 ring-2 ring-emerald-600/15 shadow-md bg-emerald-50/20',
      borderInactive: 'border-stone-200/90 bg-white hover:border-emerald-300 hover:shadow-xs',
    },
    {
      key: 'completed',
      label: 'Selesai',
      value: completedCount,
      subtext: 'Latihan tuntas',
      icon: HiCheckBadge,
      iconBg: 'bg-blue-50 text-blue-700 group-hover:bg-blue-100',
      borderActive: 'border-blue-600 ring-2 ring-blue-600/15 shadow-md bg-blue-50/20',
      borderInactive: 'border-stone-200/90 bg-white hover:border-blue-300 hover:shadow-xs',
    },
    {
      key: 'cancelled',
      label: 'Dibatalkan',
      value: cancelledCount,
      subtext: 'Sesi tidak terlaksana',
      icon: HiXCircle,
      iconBg: 'bg-rose-50 text-rose-600 group-hover:bg-rose-100',
      borderActive: 'border-rose-500 ring-2 ring-rose-500/15 shadow-md bg-rose-50/20',
      borderInactive: 'border-stone-200/90 bg-white hover:border-rose-300 hover:shadow-xs',
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Sesi Latihan Saya
          </h1>
          <p className="text-sm text-slate-500 mt-1 max-w-xl">
            Pantau jadwal aktif, status penugasan lapangan, dan riwayat sesi latihan Anda bersama tim pelatih berlisensi.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1 self-start">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              viewMode === 'list' ? 'bg-emerald-800 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Tampilan Daftar
          </button>
          <button
            type="button"
            onClick={() => setViewMode('calendar')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              viewMode === 'calendar' ? 'bg-emerald-800 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Kalender Bulanan
          </button>
        </div>
      </div>

      {/* Banner Status Paket Latihan Aktif */}
      {activePackages.length > 0 ? (
        <div className="p-4 sm:p-5 rounded-xl bg-gradient-to-r from-emerald-900 to-emerald-950 text-white shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                Paket Aktif & Lunas
              </span>
              <span className="text-xs text-emerald-200">
                Total Sisa: {activePackages.reduce((acc, p) => acc + (p.remainingSessions ?? 1), 0)} Sesi
              </span>
            </div>
            <h3 className="text-sm sm:text-base font-bold text-white">
              {activePackages[0].packageName} bersama Coach {activePackages[0].coachName}
            </h3>
            <p className="text-xs text-emerald-100/80">
              Sisa kuota: <span className="font-bold text-emerald-300">{activePackages[0].remainingSessions} sesi</span> dapat langsung Anda jadwalkan.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/dashboard/booking"
              className="px-4 py-2 bg-white text-emerald-950 hover:bg-emerald-50 rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5"
            >
              <HiCalendarDays className="w-4 h-4 text-emerald-700" />
              <span>Jadwalkan Sesi</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="p-4 sm:p-5 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
              <HiBookmarkSquare className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-bold text-slate-900">
                Belum Memiliki Paket Latihan Aktif
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Pilih paket dari Rate Card resmi dan selesaikan pembayaran untuk mulai berlatih bersama coach pilihan Anda.
              </p>
            </div>
          </div>

          <Link
            to="/dashboard/rate-card"
            className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition-all shrink-0 self-start sm:self-auto shadow-xs flex items-center gap-1.5"
          >
            <HiDocumentText className="w-4 h-4" />
            <span>Lihat Rate Card & Pesan Paket</span>
          </Link>
        </div>
      )}

      {/* Interactive Stats Bar / Filter Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {statCards.map((c) => {
          const isActive = filter === c.key;
          const Icon = c.icon;
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => setFilter(c.key)}
              className={`group relative text-left p-4 sm:p-5 rounded-xl border transition-all duration-200 cursor-pointer ${
                isActive ? c.borderActive : c.borderInactive
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${c.iconBg}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
              </div>
              <p className="text-xs font-bold tracking-wider uppercase text-slate-500">
                {c.label}
              </p>
              <p className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mt-0.5">
                {c.value}
              </p>
              <p className="text-xs text-slate-400 mt-1 truncate">
                {c.subtext}
              </p>
            </button>
          );
        })}
      </div>

      {/* Alerts */}
      {success && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-sm font-medium shadow-2xs">
          {success}
        </div>
      )}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm font-medium shadow-2xs">
          {error}
        </div>
      )}

      {/* Kalender Bulanan */}
      {viewMode === 'calendar' && (() => {
        const year = calendarMonth.getFullYear();
        const month = calendarMonth.getMonth();
        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const bookingsByDate = bookings.reduce((acc, b) => {
          if (!acc[b.date]) acc[b.date] = [];
          acc[b.date].push(b);
          return acc;
        }, {});
        const cells = Array.from({ length: firstDay }, () => null).concat(
          Array.from({ length: daysInMonth }, (_, i) => i + 1)
        );
        return (
          <div className="bg-white rounded-xl border border-stone-200/90 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setCalendarMonth(new Date(year, month - 1, 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50"
              >
                &larr; Bulan Lalu
              </button>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                {calendarMonth.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}
              </h3>
              <button
                type="button"
                onClick={() => setCalendarMonth(new Date(year, month + 1, 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50"
              >
                Bulan Depan &rarr;
              </button>
            </div>
            <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold text-slate-400">
              {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((d) => (
                <div key={d} className="py-1">{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {cells.map((day, idx) => {
                if (!day) return <div key={`empty-${idx}`} className="h-20 rounded-lg bg-slate-50/40" />;
                const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const dayBookings = bookingsByDate[dateStr] || [];
                return (
                  <div
                    key={dateStr}
                    className={`min-h-[84px] p-1.5 rounded-lg border text-left ${
                      dayBookings.length > 0 ? 'bg-emerald-50/50 border-emerald-200' : 'bg-white border-slate-100'
                    }`}
                  >
                    <span className="text-xs font-bold text-slate-700 block mb-1">{day}</span>
                    <div className="space-y-1">
                      {dayBookings.map((b) => (
                        <div
                          key={b.id}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold truncate ${
                            b.status === BOOKING_STATUS.CANCELLED
                              ? 'bg-red-100 text-red-700 line-through'
                              : b.status === BOOKING_STATUS.COMPLETED
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-900'
                          }`}
                          title={`${b.startTime} - ${b.coachName || 'Coach'} (${b.courtName || 'Basecamp'})`}
                        >
                          {b.startTime} {b.coachName || 'Sesi'}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Booking List */}
      {filteredBookings.length === 0 ? (
        <div className="bg-white rounded-xl border border-stone-200/90 p-10 sm:p-14 text-center shadow-xs">
          <div className="w-16 h-16 bg-emerald-50 text-emerald-700 rounded-xl mx-auto flex items-center justify-center mb-4 border border-emerald-100">
            <HiClipboardDocumentList className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 mb-1.5">
            {filter === 'all' ? 'Belum Ada Sesi Latihan' : 'Tidak Ditemukan Sesi Latihan'}
          </h3>
          <p className="text-slate-500 text-sm max-w-md mx-auto mb-6 leading-relaxed">
            {filter === 'all'
              ? 'Anda belum memiliki riwayat pemesanan sesi latihan bersama pelatih. Mulai latihan tenis pertama Anda sekarang!'
              : `Tidak ditemukan sesi latihan dengan status filter "${filter}". Silakan pilih filter lain.`}
          </p>
          {filter === 'all' && (
            <Link
              to="/dashboard/booking"
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-sm font-bold shadow-md shadow-emerald-900/15 transition-all hover:-translate-y-0.5"
            >
              <HiPlus className="w-4 h-4 stroke-[2]" />
              <span>Pesan Sesi Latihan Baru</span>
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredBookings.map((booking) => (
            <BookingCard
              key={booking.id}
              booking={booking}
              onCancel={handleCancel}
              onMemberConfirm={handleMemberConfirm}
              cancelLoading={cancellingId === booking.id}
              confirmLoading={confirmingId === booking.id}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default MyBookingsPage;
