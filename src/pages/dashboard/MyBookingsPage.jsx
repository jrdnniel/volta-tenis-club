import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { getMyBookings, cancelBooking, memberConfirmBooking } from '../../services/bookingService';
import { getMemberActivePackages } from '../../services/memberPackageService';
import BookingCard from '../../components/booking/BookingCard';
import Spinner from '../../components/common/Spinner';
import Modal from '../../components/common/Modal';
import Button from '../../components/common/Button';
import { BOOKING_STATUS } from '../../utils/constants';
import {
  HiClipboardDocumentList,
  HiPlus,
  HiCalendarDays,
  HiDocumentText,
  HiBookmarkSquare,
} from 'react-icons/hi2';

const MyBookingsPage = () => {
  const { userProfile } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [activePackages, setActivePackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState(null);
  const [cancelConfirmationId, setCancelConfirmationId] = useState(null);
  const [confirmingId, setConfirmingId] = useState(null);
  const [viewMode, setViewMode] = useState('list');
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [filter, setFilter] = useState('all');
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
    let active = true;
    const uid = userProfile?.uid;
    if (!uid) {
      Promise.resolve().then(() => {
        if (active) setLoading(false);
      });
      return () => {
        active = false;
      };
    }
    Promise.all([getMyBookings(uid), getMemberActivePackages(uid)])
      .then(([bookingsData, packagesData]) => {
        if (!active) return;
        setBookings(bookingsData);
        setActivePackages(packagesData);
      })
      .catch((err) => {
        console.error('Error fetching bookings:', err);
        if (active) setError(err?.message || 'Gagal memuat data booking.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userProfile?.uid]);

  const handleCancel = async (bookingId) => {
    setCancellingId(bookingId);
    setError('');
    try {
      await cancelBooking(bookingId);
      setCancelConfirmationId(null);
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
      setSuccess('Konfirmasi berakhirnya sesi latihan berhasil dicatat.');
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
    if (filter === 'reported_rain')
      return (
        b.status === BOOKING_STATUS.COMPLETED_BY_COACH &&
        (b.rainCondition === 'free_rain' || b.rainCondition === 'half_rain')
      );
    if (filter === 'free_rain')
      return b.status === BOOKING_STATUS.COMPLETED && b.rainCondition === 'free_rain';
    if (filter === 'half_rain')
      return b.status === BOOKING_STATUS.COMPLETED && b.rainCondition === 'half_rain';
    if (filter === 'completed')
      return (
        b.status === BOOKING_STATUS.COMPLETED ||
        b.status === BOOKING_STATUS.COMPLETED_BY_COACH
      );
    if (filter === 'cancelled') return b.status === BOOKING_STATUS.CANCELLED;
    return true;
  });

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
      label: 'Total sesi',
      value: bookings.length,
      subtext: 'Semua riwayat latihan',
    },
    {
      key: 'confirmed',
      label: 'Belum selesai',
      value: confirmedCount,
      subtext: 'Menunggu jadwal latihan',
    },
    {
      key: 'completed',
      label: 'Selesai',
      value: completedCount,
      subtext: 'Latihan tuntas',
    },
    {
      key: 'cancelled',
      label: 'Dibatalkan',
      value: cancelledCount,
      subtext: 'Sesi tidak terlaksana',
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
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-4 border-b border-[rgba(24,26,24,0.09)]">
        <div>
          <h1 className="font-serif text-3xl font-normal text-[#181A18] tracking-tight">
            Sesi Latihan Saya
          </h1>
          <p className="text-sm text-[#525652] mt-1 max-w-xl">
            Pantau jadwal aktif, lokasi lapangan, kondisi hujan outdoor, dan riwayat sesi latihan Anda bersama tim pelatih Volta.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[rgba(24,26,24,0.12)] bg-white p-1 self-start">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              viewMode === 'list' ? 'bg-[#163D2B] text-white' : 'text-[#525652] hover:bg-[#F7F6F2]'
            }`}
          >
            Tampilan Daftar
          </button>
          <button
            type="button"
            onClick={() => setViewMode('calendar')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              viewMode === 'calendar' ? 'bg-[#163D2B] text-white' : 'text-[#525652] hover:bg-[#F7F6F2]'
            }`}
          >
            Kalender Bulanan
          </button>
        </div>
      </div>

      {/* Banner Status Paket Latihan Aktif */}
      {activePackages.length > 0 ? (
        <div className="p-5 rounded-xl bg-[#163D2B] text-[#FAF8F3] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-white/15 text-[#E5EDE8]">
                Paket aktif
              </span>
              <span className="text-xs font-mono tabular-nums text-[#B8D1C2]">
                Total sisa: {activePackages.reduce((acc, p) => acc + (p.remainingSessions ?? 1), 0)} sesi
              </span>
            </div>
            <h3 className="text-base font-medium text-white">
              {activePackages[0].packageName} · Coach {activePackages[0].coachName}
            </h3>
            <p className="text-xs text-[#DCE7E0] font-mono tabular-nums">
              Sisa kuota: {activePackages[0].remainingSessions} sesi dapat langsung Anda jadwalkan.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/dashboard/booking"
              className="px-4 py-2 bg-[#FAF8F3] text-[#163D2B] hover:bg-[#EAE7DE] rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5"
            >
              <HiCalendarDays className="w-4 h-4" />
              <span>Jadwalkan Sesi</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="p-4 sm:p-5 rounded-xl bg-white border border-[rgba(24,26,24,0.09)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#EEF4F0] text-[#163D2B] flex items-center justify-center shrink-0">
              <HiBookmarkSquare className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-medium text-[#181A18]">
                Belum memiliki paket latihan aktif
              </p>
              <p className="text-xs text-[#666B66] mt-0.5">
                Pilih paket dari Rate Card resmi dan selesaikan pembayaran untuk mulai berlatih bersama pelatih.
              </p>
            </div>
          </div>

          <Link
            to="/dashboard/rate-card"
            className="px-4 py-2 bg-[#163D2B] hover:bg-[#112F21] text-white rounded-lg text-xs font-medium transition-colors shrink-0 self-start sm:self-auto flex items-center gap-1.5"
          >
            <HiDocumentText className="w-4 h-4" />
            <span>Lihat Rate Card &amp; Pesan Paket</span>
          </Link>
        </div>
      )}

      {/* Interactive Stats Bar / Filter Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((c) => {
          const isActive = filter === c.key;
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => setFilter(c.key)}
              className={`text-left p-5 rounded-xl border transition-colors cursor-pointer flex flex-col justify-between ${
                isActive
                  ? 'border-[#163D2B] bg-[#F2F7F4] ring-1 ring-[#163D2B]/20'
                  : 'border-[rgba(24,26,24,0.09)] bg-white hover:border-[rgba(24,26,24,0.22)]'
              }`}
            >
              <p className="text-xs font-medium text-[#525652]">{c.label}</p>
              <p className="text-2xl sm:text-[30px] font-mono tabular-nums font-medium text-[#181A18] tracking-tight mt-2">
                {c.value}
              </p>
              <p className="text-xs text-[#666B66] mt-1.5 truncate">{c.subtext}</p>
            </button>
          );
        })}
      </div>

      {/* Filter Status Tambahan (termasuk Status Hujan) */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: 'all', label: 'Semua' },
          { key: 'confirmed', label: 'Belum Selesai' },
          { key: 'reported_rain', label: 'Dilaporkan Hujan' },
          { key: 'free_rain', label: 'Free Reschedule' },
          { key: 'half_rain', label: 'Hujan 15–30 Menit' },
          { key: 'completed', label: 'Selesai' },
          { key: 'cancelled', label: 'Dibatalkan' },
        ].map((tabItem) => (
          <button
            key={tabItem.key}
            type="button"
            onClick={() => setFilter(tabItem.key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              filter === tabItem.key
                ? 'bg-[#163D2B] text-white border-[#163D2B]'
                : 'bg-white text-[#525652] border-[rgba(24,26,24,0.12)] hover:bg-[#F7F6F2]'
            }`}
          >
            {tabItem.label}
          </button>
        ))}
      </div>

      {/* Alerts */}
      {success && (
        <div className="bg-[#EEF4F0] border border-[#BDD3C5] text-[#163D2B] px-4 py-3 rounded-lg text-sm font-medium">
          {success}
        </div>
      )}
      {error && (
        <div className="bg-[#FCEEEE] border border-[#E7BDBD] text-[#8E2A2A] px-4 py-3 rounded-lg text-sm font-medium">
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
          <div className="bg-white rounded-xl border border-[rgba(24,26,24,0.09)] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setCalendarMonth(new Date(year, month - 1, 1))}
                className="px-3 py-1.5 rounded-lg border border-[rgba(24,26,24,0.14)] text-xs font-medium text-[#525652] hover:bg-[#F7F6F2]"
              >
                &larr; Bulan lalu
              </button>
              <h3 className="text-base font-medium text-[#181A18]">
                {calendarMonth.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}
              </h3>
              <button
                type="button"
                onClick={() => setCalendarMonth(new Date(year, month + 1, 1))}
                className="px-3 py-1.5 rounded-lg border border-[rgba(24,26,24,0.14)] text-xs font-medium text-[#525652] hover:bg-[#F7F6F2]"
              >
                Bulan depan &rarr;
              </button>
            </div>
            <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-medium text-[#666B66]">
              {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((d) => (
                <div key={d} className="py-1">{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {cells.map((day, idx) => {
                if (!day) return <div key={`empty-${idx}`} className="h-20 rounded-lg bg-[#F7F6F2]" />;
                const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const dayBookings = bookingsByDate[dateStr] || [];
                return (
                  <div
                    key={dateStr}
                    className={`min-h-[84px] p-1.5 rounded-lg border text-left ${
                      dayBookings.length > 0
                        ? 'bg-[#F2F7F4] border-[#BDD3C5]'
                        : 'bg-white border-[rgba(24,26,24,0.08)]'
                    }`}
                  >
                    <span className="text-xs font-mono tabular-nums font-medium text-[#181A18] block mb-1">
                      {day}
                    </span>
                    <div className="space-y-1">
                      {dayBookings.map((b) => (
                        <div
                          key={b.id}
                          className={`px-1.5 py-0.5 rounded text-[11px] font-medium truncate ${
                            b.status === BOOKING_STATUS.CANCELLED
                              ? 'bg-[#FCEEEE] text-[#8E2A2A] line-through'
                              : b.status === BOOKING_STATUS.COMPLETED
                              ? 'bg-[#EEF4F0] text-[#163D2B]'
                              : 'bg-[#FDF8EB] text-[#7C5314]'
                          }`}
                          title={`${b.startTime} - ${b.coachName || 'Coach'} (${b.courtName || 'Basecamp'})`}
                        >
                          <span className="font-mono tabular-nums">{b.startTime}</span> {b.coachName || 'Sesi'}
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
        <div className="bg-white rounded-xl border border-[rgba(24,26,24,0.09)] p-10 sm:p-14 text-center">
          <div className="w-12 h-12 bg-[#EEF4F0] text-[#163D2B] rounded-xl mx-auto flex items-center justify-center mb-4">
            <HiClipboardDocumentList className="w-6 h-6" />
          </div>
          <h3 className="text-base font-medium text-[#181A18] mb-1.5">
            {filter === 'all' ? 'Belum ada sesi latihan' : 'Tidak ditemukan sesi latihan'}
          </h3>
          <p className="text-[#666B66] text-sm max-w-md mx-auto mb-6 leading-relaxed">
            {filter === 'all'
              ? 'Anda belum memiliki riwayat pemesanan sesi latihan bersama pelatih.'
              : `Tidak ditemukan sesi latihan dengan status filter "${filter}". Silakan pilih filter lain.`}
          </p>
          {filter === 'all' && (
            <Link
              to="/dashboard/booking"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#163D2B] hover:bg-[#112F21] text-white rounded-lg text-sm font-medium transition-colors"
            >
              <HiPlus className="w-4 h-4" />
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
              onCancel={(id) => setCancelConfirmationId(id)}
              onMemberConfirm={handleMemberConfirm}
              cancelLoading={cancellingId === booking.id}
              confirmLoading={confirmingId === booking.id}
            />
          ))}
        </div>
      )}

      <Modal
        isOpen={Boolean(cancelConfirmationId)}
        onClose={() => !cancellingId && setCancelConfirmationId(null)}
        title="Konfirmasi pembatalan sesi"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Apakah Anda yakin ingin membatalkan sesi ini? Pembatalan hanya dapat dilakukan minimal
            24 jam sebelum sesi dimulai.
          </p>
          {error && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              disabled={Boolean(cancellingId)}
              onClick={() => setCancelConfirmationId(null)}
            >
              Jangan batalkan
            </Button>
            <Button
              variant="danger"
              loading={Boolean(cancellingId)}
              onClick={() => handleCancel(cancelConfirmationId)}
            >
              Ya, batalkan sesi
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default MyBookingsPage;
