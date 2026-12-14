import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { getCoachBookings, reportBookingCompleted } from '../../services/bookingService';
import { BOOKING_STATUS } from '../../utils/constants';
import { formatDate } from '../../utils/formatters';
import Spinner from '../../components/common/Spinner';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import {
  HiCalendarDays,
  HiClock,
  HiMapPin,
  HiCheckCircle,
  HiCheck,
  HiDocumentCheck,
  HiCloud,
  HiUserGroup,
} from 'react-icons/hi2';

const RAIN_REPORT_OPTIONS = {
  full: {
    value: 'full',
    completeTitle: 'Selesai Penuh / Hujan > 30–60 Menit (Paket Hangus)',
    rainTitle: 'Hujan > 30–60 Menit (Paket Hangus)',
    desc: 'Latihan berjalan tuntas, indoor, atau hujan turun di atas 30–60 menit. Setelah verifikasi Admin, kuota paket per hari terpakai penuh.',
  },
  half_rain: {
    value: 'half_rain',
    completeTitle: 'Hujan 15–30 Menit (Bayar 1/2 Harga Paket via Admin)',
    rainTitle: 'Hujan 15–30 Menit (Bayar 1/2 Harga Paket via Admin)',
    desc: 'Hujan turun antara menit ke-15 sampai 30. Member membayar setengah (1/2) harga paket per hari via Admin, dan kuota sesi dikembalikan utuh setelah verifikasi Admin.',
  },
  free_rain: {
    value: 'free_rain',
    completeTitle: 'Hujan < 15 Menit (Free Reschedule)',
    rainTitle: 'Hujan < 15 Menit (Free Reschedule)',
    desc: 'Hujan turun sebelum menit ke-15. Setelah Admin memverifikasi laporan ini, sistem otomatis mengembalikan kuota sesi hari itu agar Member dapat reschedule di web.',
  },
};

export default function CoachSessionsPage() {
  const { userProfile } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [selectedSession, setSelectedSession] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [reportMode, setReportMode] = useState('complete');
  const [coachNotes, setCoachNotes] = useState('');
  const [rainCondition, setRainCondition] = useState('full');
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const coachId = userProfile?.uid;
  const coachName = userProfile?.displayName || 'Pelatih';

  const fetchSessions = async () => {
    if (!coachId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await getCoachBookings(coachId);
      setSessions(data);
    } catch (err) {
      console.error('Error fetching coach sessions:', err);
      setErrorMsg('Gagal memuat jadwal sesi mengajar.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    if (!coachId) {
      Promise.resolve().then(() => {
        if (active) setLoading(false);
      });
      return () => {
        active = false;
      };
    }
    getCoachBookings(coachId)
      .then((data) => {
        if (active) setSessions(data);
      })
      .catch((err) => {
        console.error('Error fetching coach sessions:', err);
        if (active) setErrorMsg('Gagal memuat jadwal sesi mengajar.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [coachId]);

  const handleOpenReportModal = (session, mode = 'complete') => {
    setSelectedSession(session);
    setReportMode(mode);
    setCoachNotes('');
    setRainCondition(mode === 'rain' ? 'free_rain' : 'full');
    setModalOpen(true);
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    if (!selectedSession) return;

    setSubmitting(true);
    setErrorMsg('');
    try {
      await reportBookingCompleted(selectedSession.id, {
        coachNotes,
        rainCondition,
        coachUid: coachId,
        coachName,
        bookingData: selectedSession,
      });

      const msgByCondition =
        rainCondition === 'free_rain'
          ? `Laporan Rain Rules (< 15 menit - Free Reschedule) untuk ${selectedSession.userName || 'Member'} telah dikirim ke Admin.`
          : rainCondition === 'half_rain'
          ? `Laporan Rain Rules (15–30 menit - Bayar 1/2 Harga via Admin) untuk ${selectedSession.userName || 'Member'} telah dikirim ke Admin.`
          : reportMode === 'rain'
          ? `Laporan Rain Rules (> 30–60 menit - Paket Hangus) untuk ${selectedSession.userName || 'Member'} telah dikirim ke Admin.`
          : `Sesi bersama ${selectedSession.userName || 'Member'} telah dilaporkan selesai. Admin diberitahu bahwa Anda siap melatih sesi berikutnya.`;

      setSuccessMsg(msgByCondition);
      setModalOpen(false);
      await fetchSessions();
      setTimeout(() => setSuccessMsg(''), 6000);
    } catch (err) {
      console.error('Error reporting completed session:', err);
      setErrorMsg('Gagal mengirim laporan. Silakan coba kembali.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredSessions = sessions.filter((s) => {
    if (filter === 'active') return s.status === BOOKING_STATUS.CONFIRMED;
    if (filter === 'reported') return s.status === BOOKING_STATUS.COMPLETED_BY_COACH;
    if (filter === 'completed') return s.status === BOOKING_STATUS.COMPLETED;
    return true;
  });

  const activeCount = sessions.filter((s) => s.status === BOOKING_STATUS.CONFIRMED).length;
  const reportedCount = sessions.filter(
    (s) => s.status === BOOKING_STATUS.COMPLETED_BY_COACH
  ).length;
  const completedCount = sessions.filter((s) => s.status === BOOKING_STATUS.COMPLETED).length;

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
      <div className="pb-4 border-b border-[rgba(24,26,24,0.09)]">
        <h1 className="font-serif text-3xl font-normal text-[#181A18] tracking-tight">
          Sesi Mengajar Saya
        </h1>
        <p className="text-sm text-[#525652] mt-1 max-w-2xl leading-relaxed">
          Pantau sesi latihan murid, lokasi lapangan dari admin, dan kirim laporan selesai atau kondisi hujan outdoor.
        </p>
      </div>

      {successMsg && (
        <div className="p-4 rounded-xl bg-[#EEF4F0] border border-[#BDD3C5] text-[#163D2B] text-xs sm:text-sm font-medium flex items-center gap-3">
          <HiCheckCircle className="w-5 h-5 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-xl bg-[#FCEEEE] border border-[#E7BDBD] text-[#8E2A2A] text-xs sm:text-sm font-medium">
          {errorMsg}
        </div>
      )}

      {/* Ringkasan Statistik */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card>
          <span className="text-xs font-medium text-[#525652]">Total sesi</span>
          <p className="text-2xl sm:text-[30px] font-mono tabular-nums font-medium text-[#181A18] mt-2">
            {sessions.length}
          </p>
        </Card>
        <Card>
          <span className="text-xs font-medium text-[#163D2B]">Perlu dilatih (aktif)</span>
          <p className="text-2xl sm:text-[30px] font-mono tabular-nums font-medium text-[#163D2B] mt-2">
            {activeCount}
          </p>
        </Card>
        <Card>
          <span className="text-xs font-medium text-[#7C5314]">Menunggu verifikasi</span>
          <p className="text-2xl sm:text-[30px] font-mono tabular-nums font-medium text-[#7C5314] mt-2">
            {reportedCount}
          </p>
        </Card>
        <Card>
          <span className="text-xs font-medium text-[#234A6E]">Selesai &amp; terverifikasi</span>
          <p className="text-2xl sm:text-[30px] font-mono tabular-nums font-medium text-[#234A6E] mt-2">
            {completedCount}
          </p>
        </Card>
      </div>

      {/* Daftar Peserta Latihan In Basecamp (Dikelompokkan per Jadwal & Lapangan) */}
      {(() => {
        const isInBasecamp = (b) =>
          b.courtType !== 'out_basecamp' &&
          b.courtType !== 'member_court' &&
          b.courtId !== 'out_basecamp' &&
          b.status !== BOOKING_STATUS.CANCELLED;

        const groupedMap = new Map();
        sessions.filter(isInBasecamp).forEach((s) => {
          const court = s.courtName || 'Basecamp Volta';
          const key = `${s.date || ''}|${s.startTime || ''}|${s.endTime || ''}|${court}`;
          if (!groupedMap.has(key)) {
            groupedMap.set(key, {
              key,
              date: s.date,
              startTime: s.startTime,
              endTime: s.endTime,
              courtName: court,
              participants: [],
            });
          }
          groupedMap.get(key).participants.push(s);
        });
        const inBasecampGroups = Array.from(groupedMap.values());

        return (
          <Card>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3.5 border-b border-[rgba(24,26,24,0.08)] mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#EEF4F0] text-[#163D2B] flex items-center justify-center shrink-0">
                  <HiUserGroup className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-[#181A18]">
                    Daftar Peserta Latihan In Basecamp
                  </h2>
                  <p className="text-xs text-[#666B66]">
                    Daftar lengkap peserta, jenis paket/kelas, dan waktu latihan untuk sesi In Basecamp yang ditugaskan
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-md text-xs font-medium tabular-nums bg-[#EEF4F0] text-[#163D2B] self-start sm:self-auto">
                {inBasecampGroups.length} jadwal · {inBasecampGroups.reduce((acc, g) => acc + g.participants.length, 0)} peserta
              </span>
            </div>

            {inBasecampGroups.length === 0 ? (
              <p className="text-xs text-[#666B66] py-3">
                Belum ada peserta terdaftar untuk sesi In Basecamp yang ditugaskan.
              </p>
            ) : (
              <div className="space-y-3">
                {inBasecampGroups.map((grp) => (
                  <div
                    key={grp.key}
                    className="rounded-xl border border-[rgba(24,26,24,0.09)] bg-[#F7F6F2] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-[rgba(24,26,24,0.09)] text-xs font-medium text-[#163D2B] tabular-nums">
                          <HiCalendarDays className="w-3.5 h-3.5" />
                          {formatDate(grp.date)}
                        </span>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-[rgba(24,26,24,0.09)] text-xs font-medium text-[#181A18] tabular-nums">
                          <HiClock className="w-3.5 h-3.5 text-[#163D2B]" />
                          {grp.startTime} - {grp.endTime} WIB
                        </span>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EEF4F0] text-xs font-medium text-[#163D2B]">
                          <HiMapPin className="w-3.5 h-3.5" />
                          {grp.courtName}
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-[#181A18] tabular-nums">
                        {grp.participants.length} Peserta
                      </span>
                    </div>

                    <div className="divide-y divide-[rgba(24,26,24,0.08)] bg-white rounded-lg border border-[rgba(24,26,24,0.08)]">
                      {grp.participants.map((p, idx) => (
                        <div
                          key={p.id}
                          className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-5 h-5 rounded-full bg-[#EEF4F0] text-[#163D2B] font-semibold flex items-center justify-center shrink-0 tabular-nums">
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <p className="font-semibold text-[#181A18] truncate">
                                {p.userName || 'Member Volta'}
                              </p>
                              <p className="text-[11px] text-[#666B66] truncate">
                                {p.userPhone || p.userEmail || '-'}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                            <span className="px-2 py-0.5 rounded bg-[#F0EEE8] text-[#181A18] font-medium">
                              {p.packageName || 'Sesi Pelatihan'}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded font-medium ${
                                p.status === BOOKING_STATUS.COMPLETED
                                  ? 'bg-[#EDF3F8] text-[#234A6E]'
                                  : p.status === BOOKING_STATUS.COMPLETED_BY_COACH
                                  ? 'bg-[#FDF8EB] text-[#7C5314]'
                                  : 'bg-[#EEF4F0] text-[#163D2B]'
                              }`}
                            >
                              {p.status === BOOKING_STATUS.COMPLETED
                                ? 'Selesai'
                                : p.status === BOOKING_STATUS.COMPLETED_BY_COACH
                                ? 'Menunggu Admin'
                                : 'Terjadwal'}
                            </span>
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

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'all', label: `Semua (${sessions.length})` },
          { key: 'active', label: `Aktif (${activeCount})` },
          { key: 'reported', label: `Menunggu Konfirmasi (${reportedCount})` },
          { key: 'completed', label: `Selesai (${completedCount})` },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              filter === tab.key
                ? 'bg-[#163D2B] text-white border-[#163D2B]'
                : 'bg-white border-[rgba(24,26,24,0.12)] text-[#525652] hover:bg-[#F7F6F2]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Daftar Kartu Sesi */}
      {filteredSessions.length === 0 ? (
        <Card className="text-center py-12">
          <div className="w-12 h-12 rounded-xl bg-[#EEF4F0] text-[#163D2B] flex items-center justify-center mx-auto mb-3">
            <HiCalendarDays className="w-6 h-6" />
          </div>
          <h3 className="text-base font-medium text-[#181A18]">Belum ada sesi pelatihan</h3>
          <p className="text-xs text-[#666B66] mt-1 max-w-sm mx-auto">
            Sesi latihan yang dipesan oleh member akan otomatis muncul di halaman ini setelah jadwal dibuat.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredSessions.map((s) => {
            const isConfirmed = s.status === BOOKING_STATUS.CONFIRMED;
            const isReported = s.status === BOOKING_STATUS.COMPLETED_BY_COACH;
            const isCompleted = s.status === BOOKING_STATUS.COMPLETED;
            const isCancelled = s.status === BOOKING_STATUS.CANCELLED;

            return (
              <div
                key={s.id}
                className="bg-white rounded-xl border border-[rgba(24,26,24,0.09)] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-between"
              >
                <div>
                  {/* Status Badge & Tanggal */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-xs font-mono tabular-nums font-medium text-[#525652] flex items-center gap-1.5">
                      <HiCalendarDays className="w-4 h-4 text-[#163D2B]" />
                      {formatDate(s.date)}
                    </span>

                    {isConfirmed && (
                      <span className="px-2.5 py-0.5 rounded-md text-xs font-medium bg-[#EEF4F0] text-[#163D2B]">
                        Aktif / Terjadwal
                      </span>
                    )}
                    {isReported && (
                      <span className="px-2.5 py-0.5 rounded-md text-xs font-medium bg-[#FDF8EB] text-[#7C5314]">
                        Menunggu Konfirmasi Admin
                      </span>
                    )}
                    {isCompleted && (
                      <span className="px-2.5 py-0.5 rounded-md text-xs font-medium bg-[#EDF3F8] text-[#234A6E] flex items-center gap-1">
                        <HiCheck className="w-3 h-3" />
                        Selesai Terverifikasi
                      </span>
                    )}
                    {isCancelled && (
                      <span className="px-2.5 py-0.5 rounded-md text-xs font-medium bg-[#FCEEEE] text-[#8E2A2A]">
                        Dibatalkan
                      </span>
                    )}
                  </div>

                  {/* Murid / Member */}
                  <div className="flex items-center gap-3 p-3 bg-[#F7F6F2] rounded-lg mb-3 border border-[rgba(24,26,24,0.06)]">
                    <div className="w-9 h-9 rounded-lg bg-[#163D2B] text-white flex items-center justify-center font-medium text-sm shrink-0">
                      {s.userName ? s.userName[0].toUpperCase() : 'M'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-[#666B66]">Murid / anggota</p>
                      <p className="text-sm font-medium text-[#181A18] truncate">
                        {s.userName || 'Member Volta'}
                      </p>
                      <p className="text-xs text-[#666B66] font-mono tabular-nums truncate">
                        {s.userEmail || s.userPhone || '-'}
                      </p>
                    </div>
                  </div>

                  {/* Jam & Lapangan Info */}
                  <div className="grid grid-cols-2 gap-2.5 text-xs mb-3">
                    <div className="p-2.5 rounded-lg bg-[#F7F6F2] border border-[rgba(24,26,24,0.06)]">
                      <span className="text-xs text-[#666B66] block">Jam sesi</span>
                      <span className="font-mono tabular-nums font-medium text-[#181A18] flex items-center gap-1 mt-0.5">
                        <HiClock className="w-3.5 h-3.5 text-[#163D2B]" />
                        {s.startTime} - {s.endTime}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-lg bg-[#F7F6F2] border border-[rgba(24,26,24,0.06)]">
                      <span className="text-xs text-[#666B66] block">Lapangan</span>
                      <span className="font-medium text-[#181A18] flex items-center gap-1 mt-0.5 truncate">
                        <HiMapPin className="w-3.5 h-3.5 text-[#163D2B] shrink-0" />
                        <span className="truncate">{s.courtName || 'Menunggu penugasan'}</span>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#F7F6F2] border border-[rgba(24,26,24,0.06)] text-xs mb-3">
                    <span className="text-[#666B66]">
                      Paket / Kelas: <strong className="font-medium text-[#181A18]">{s.packageName || 'Sesi Pelatihan'}</strong>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                        s.courtType === 'out_basecamp' || s.courtType === 'member_court' || s.courtId === 'out_basecamp'
                          ? 'bg-[#F6EDE7] text-[#5C412B]'
                          : 'bg-[#EEF4F0] text-[#163D2B]'
                      }`}
                    >
                      {s.courtType === 'out_basecamp' || s.courtType === 'member_court' || s.courtId === 'out_basecamp'
                        ? 'Out Basecamp'
                        : 'In Basecamp'}
                    </span>
                  </div>

                  {s.notes && (
                    <div className="p-2.5 rounded-lg bg-[#FDF8EB] border border-[#E5CFA0] text-xs text-[#7C5314] mb-3">
                      <span className="font-medium block mb-0.5">Catatan murid:</span>
                      <span className="text-[#181A18]">{s.notes}</span>
                    </div>
                  )}

                  {s.coachNotes && (
                    <div className="p-2.5 rounded-lg bg-[#EEF4F0] border border-[#BDD3C5] text-xs text-[#163D2B] mb-3">
                      <span className="font-medium block mb-0.5">Evaluasi / catatan Anda:</span>
                      <span className="text-[#181A18]">{s.coachNotes}</span>
                    </div>
                  )}

                  {(isReported || isCompleted) && (s.rainCondition === 'free_rain' || s.rainCondition === 'half_rain') && (
                    <div className="p-2.5 rounded-lg bg-[#EDF3F8] border border-[#C5D8EA] text-xs text-[#234A6E] mb-3 flex items-center gap-2">
                      <HiCloud className="w-4 h-4 shrink-0" />
                      <span className="font-medium">
                        {s.rainCondition === 'free_rain'
                          ? 'Rain Rules dilaporkan: Hujan < 15 menit (Free Reschedule)'
                          : 'Rain Rules dilaporkan: Hujan 15–30 menit (Bayar 1/2 via Admin)'}
                      </span>
                    </div>
                  )}
                </div>

                {/* Tombol Aksi Pelapor */}
                <div className="pt-3 border-t border-[rgba(24,26,24,0.08)]">
                  {isConfirmed && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenReportModal(s, 'complete')}
                        className="w-full h-9 px-3 bg-[#163D2B] hover:bg-[#112F21] text-white rounded-lg text-xs font-medium transition-colors flex items-center justify-center gap-1.5"
                      >
                        <HiCheckCircle className="w-4 h-4 shrink-0" />
                        <span>Laporkan Selesai Melatih</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenReportModal(s, 'rain')}
                        className="w-full h-9 px-3 bg-[#EDF3F8] hover:bg-[#DFECF6] text-[#234A6E] border border-[#C5D8EA] rounded-lg text-xs font-medium transition-colors flex items-center justify-center gap-1.5"
                      >
                        <HiCloud className="w-4 h-4 shrink-0" />
                        <span>Laporkan Rain Rules</span>
                      </button>
                    </div>
                  )}

                  {isReported && (
                    <div className="text-center py-2 px-3 bg-[#FDF8EB] rounded-lg border border-[#E5CFA0]">
                      <p className="text-xs font-medium text-[#7C5314]">
                        Laporan selesai terkirim
                      </p>
                      <p className="text-xs text-[#525652] mt-0.5">
                        Admin telah dinotifikasi. Anda siap menerima jadwal berikutnya.
                      </p>
                    </div>
                  )}

                  {isCompleted && (
                    <div className="text-center py-2 px-3 bg-[#EDF3F8] rounded-lg border border-[#C5D8EA]">
                      <p className="text-xs font-medium text-[#234A6E]">
                        Terverifikasi selesai oleh Admin
                      </p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Lapor Selesai Melatih / Rain Rules */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={reportMode === 'rain' ? 'Laporkan Rain Rules ke Admin' : 'Laporkan Selesai Melatih'}
      >
        {selectedSession && (
          <form onSubmit={handleReportSubmit} className="space-y-4">
            <div
              className={`p-3.5 rounded-lg border ${
                reportMode === 'rain'
                  ? 'bg-[#EDF3F8] border-[#C5D8EA]'
                  : 'bg-[#EEF4F0] border-[#BDD3C5]'
              }`}
            >
              <p
                className={`text-xs font-medium mb-1 ${
                  reportMode === 'rain' ? 'text-[#234A6E]' : 'text-[#163D2B]'
                }`}
              >
                {reportMode === 'rain'
                  ? 'Laporkan kondisi hujan (Rain Rules Outdoor) untuk verifikasi Admin'
                  : 'Konfirmasi penyelesaian sesi latihan'}
              </p>
              <p className="text-xs text-[#525652]">
                Murid: <strong className="text-[#181A18]">{selectedSession.userName}</strong>
              </p>
              <p className="text-xs text-[#525652]">
                Waktu:{' '}
                <strong className="font-mono tabular-nums text-[#181A18]">
                  {formatDate(selectedSession.date)} ({selectedSession.startTime} - {selectedSession.endTime})
                </strong>
              </p>
              <p className="text-xs text-[#525652]">
                Lapangan: <strong className="text-[#181A18]">{selectedSession.courtName}</strong>
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#181A18] mb-1.5">
                {reportMode === 'rain'
                  ? 'Pilih durasi hujan / ketentuan Rain Rules'
                  : 'Kondisi pelaksanaan / kebijakan hujan outdoor'}
              </label>
              <div className="space-y-2">
                {(reportMode === 'rain'
                  ? ['free_rain', 'half_rain', 'full']
                  : ['full', 'half_rain', 'free_rain']
                ).map((key) => {
                  const opt = RAIN_REPORT_OPTIONS[key];
                  const optionTitle = reportMode === 'rain' ? opt.rainTitle : opt.completeTitle;
                  return (
                    <label
                      key={opt.value}
                      className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors ${
                        rainCondition === opt.value
                          ? reportMode === 'rain'
                            ? 'bg-[#EDF3F8] border-[#234A6E] text-[#181A18]'
                            : 'bg-[#EEF4F0] border-[#163D2B] text-[#181A18]'
                          : 'bg-white border-[rgba(24,26,24,0.12)] text-[#525652] hover:bg-[#F7F6F2]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="rainCondition"
                        value={opt.value}
                        checked={rainCondition === opt.value}
                        onChange={(e) => setRainCondition(e.target.value)}
                        className="mt-0.5 text-[#163D2B]"
                      />
                      <div className="text-xs">
                        <p className="font-medium text-[#181A18]">{optionTitle}</p>
                        <p className="text-[#666B66] mt-0.5">{opt.desc}</p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#181A18] mb-1">
                {reportMode === 'rain'
                  ? 'Keterangan waktu hujan / catatan lapangan (opsional)'
                  : 'Catatan / evaluasi latihan (opsional)'}
              </label>
              <textarea
                rows={3}
                value={coachNotes}
                onChange={(e) => setCoachNotes(e.target.value)}
                placeholder={
                  reportMode === 'rain'
                    ? 'Contoh: Hujan deras turun di menit ke-12, lapangan tergenang sehingga sesi dihentikan.'
                    : 'Contoh: Fokus latihan forehand topspin dan servis silang. Murid menunjukkan konsistensi reli.'
                }
                className="w-full p-3 rounded-lg border border-[rgba(24,26,24,0.16)] text-xs text-[#181A18] placeholder-[#8A908A] focus:outline-none focus:border-[#163D2B] focus:ring-1 focus:ring-[#163D2B] resize-y"
              />
            </div>

            <div className="p-3 bg-[#F7F6F2] rounded-lg border border-[rgba(24,26,24,0.08)] text-xs text-[#525652] flex items-start gap-2">
              <HiDocumentCheck className="w-4 h-4 text-[#163D2B] shrink-0 mt-0.5" />
              <span>
                {reportMode === 'rain' ? (
                  <>
                    Laporan kondisi hujan dikirim ke Admin untuk <strong>verifikasi manual</strong> sesuai ketentuan Rain Rules.
                  </>
                ) : (
                  <>
                    Notifikasi akan dikirim ke Admin bahwa sesi selesai dan Anda <strong>siap melatih sesi berikutnya</strong>.
                  </>
                )}
              </span>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[rgba(24,26,24,0.08)]">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-9 px-4 rounded-lg border border-[rgba(24,26,24,0.16)] text-xs font-medium text-[#525652] hover:bg-[#F7F6F2] transition-colors"
              >
                Batal
              </button>
              <Button
                type="submit"
                variant="primary"
                loading={submitting}
                className={reportMode === 'rain' ? '!bg-[#234A6E] hover:!bg-[#1B3A57]' : ''}
              >
                {reportMode === 'rain' ? 'Kirim Rain Rules ke Admin' : 'Kirim Laporan ke Admin'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
