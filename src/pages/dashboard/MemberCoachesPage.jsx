import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getAllCoaches } from '../../services/memberService';
import Avatar from '../../components/common/Avatar';
import Badge from '../../components/common/Badge';
import Spinner from '../../components/common/Spinner';
import { formatCurrency } from '../../utils/formatters';
import {
  HiAcademicCap,
  HiCalendarDays,
    HiMagnifyingGlass,
  HiPhone,
  HiCheckBadge,
  HiChatBubbleLeftRight,
  HiBanknotes,
} from 'react-icons/hi2';

const MemberCoachesPage = () => {
  const navigate = useNavigate();
  const [coaches, setCoaches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedTag, setSelectedTag] = useState('all');

  useEffect(() => {
    const fetchCoachesData = async () => {
      setLoading(true);
      try {
        const data = await getAllCoaches();
        setCoaches(data);
      } catch (err) {
        console.error('Error fetching coaches list:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchCoachesData();
  }, []);

  // Filter pencarian berdasarkan nama, spesialisasi, atau bio
  const filteredCoaches = coaches.filter((coach) => {
    const matchSearch =
      coach.displayName?.toLowerCase().includes(search.toLowerCase()) ||
      coach.specialty?.toLowerCase().includes(search.toLowerCase()) ||
      coach.bio?.toLowerCase().includes(search.toLowerCase());

    if (!matchSearch) return false;

    if (selectedTag === 'active') {
      return coach.isActive === true;
    }
    return true;
  });

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-12">
      {/* ========================================================
          HEADER UTAMA
          ======================================================== */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Daftar Pelatih Volta
          </h1>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl leading-relaxed">
            Temui jajaran coach bersertifikasi Volta Tenis Club. Pelajari latar belakang, keahlian khusus, dan pilih coach yang paling cocok untuk mendampingi sesi latihan Anda.
          </p>
        </div>

        {/* Shortcut Pesan Latihan */}
        <Link
          to="/dashboard/booking"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs hover:shadow-md transition-all self-start md:self-auto"
        >
          <HiCalendarDays className="w-4 h-4 stroke-[2]" />
          <span>Jadwalkan Latihan</span>
        </Link>
      </div>

      {/* Search & Filter Chips */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-xl border border-[rgba(24,26,24,0.09)] shadow-[0_1px_2px_rgba(24,26,24,0.04)]">
        <div className="relative w-full sm:w-80">
          <input
            type="text"
            placeholder="Cari nama atau spesialisasi pelatih"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3.5 h-9 rounded-lg border border-[rgba(24,26,24,0.14)] bg-[#F7F6F2] text-xs sm:text-sm text-[#181A18] placeholder-[#666B66] focus:outline-none focus:border-[#163D2B] focus:bg-white transition-colors"
          />
          <HiMagnifyingGlass className="w-4 h-4 text-[#666B66] absolute left-3 top-2.5" />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
          {[
            { id: 'all', label: 'Semua Pelatih' },
            { id: 'active', label: 'Siap Menerima Latihan' },
          ].map((tag) => (
            <button
              key={tag.id}
              type="button"
              onClick={() => setSelectedTag(tag.id)}
              className={`px-3 h-9 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                selectedTag === tag.id
                  ? 'bg-[#163D2B] text-white'
                  : 'bg-[#F0EEE8] text-[#525652] hover:bg-[#E4E1D8]'
              }`}
            >
              {tag.label}
            </button>
          ))}
        </div>
      </div>

      {/* Grid Card Pelatih */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20">
          <Spinner size="lg" />
          <p className="text-xs text-[#666B66] mt-3">Memuat profil pelatih</p>
        </div>
      ) : filteredCoaches.length === 0 ? (
        <div className="bg-white rounded-xl border border-[rgba(24,26,24,0.09)] p-12 text-center max-w-lg mx-auto">
          <div className="w-12 h-12 bg-[#F0EEE8] text-[#666B66] rounded-xl flex items-center justify-center mx-auto mb-4">
            <HiAcademicCap className="w-6 h-6" />
          </div>
          <h3 className="text-base font-medium text-[#181A18] mb-1">
            {search ? 'Pelatih Tidak Ditemukan' : 'Belum Ada Pelatih Terdaftar'}
          </h3>
          <p className="text-xs text-[#666B66] max-w-sm mx-auto leading-relaxed mb-5">
            {search
              ? `Tidak ada pelatih yang cocok dengan kata kunci "${search}".`
              : 'Daftar pelatih aktif akan ditampilkan di sini.'}
          </p>
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSelectedTag('all');
              }}
              className="text-xs font-medium text-[#163D2B] hover:underline underline-offset-4 cursor-pointer"
            >
              Reset pencarian
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCoaches.map((coach) => {
            const specialty = coach.specialty || 'Pelatih Tenis Resmi Volta';
            const bio =
              coach.bio ||
              'Pelatih profesional berdedikasi membimbing siswa dari penguasaan teknik dasar pukulan, koordinasi footwork, hingga simulasi strategi tanding di lapangan.';

            return (
              <div
                key={coach.uid}
                className="group bg-white rounded-xl border border-[rgba(24,26,24,0.09)] hover:border-[rgba(24,26,24,0.2)] shadow-[0_1px_2px_rgba(24,26,24,0.04)] transition-colors flex flex-col justify-between overflow-hidden relative"
              >
                <div>
                  <div className="h-24 bg-[#F0EEE8] border-b border-[rgba(24,26,24,0.08)] relative p-4 flex justify-end items-start">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EEF4F0] text-xs font-medium text-[#163D2B] border border-[#BDD3C5]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#163D2B]" />
                      <span>Tersedia</span>
                    </span>
                  </div>

                  {/* Foto Profil Avatar */}
                  <div className="px-6 -mt-10 flex items-end gap-3.5">
                    <div className="relative">
                      <Avatar
                        src={coach.photoURL}
                        name={coach.displayName}
                        size="xl"
                        className="w-20 h-20 rounded-xl ring-4 ring-white object-cover bg-white"
                      />
                      <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#163D2B] text-white flex items-center justify-center border-2 border-white">
                        <HiCheckBadge className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  </div>

                  {/* Identitas Coach */}
                  <div className="px-6 pt-3.5 pb-2">
                    <h3 className="text-lg font-medium text-[#181A18] tracking-tight">
                      {coach.displayName}
                    </h3>

                    <p className="text-xs font-medium text-[#163D2B] mt-0.5">
                      {specialty}
                    </p>

                    <div className="mt-3 bg-[#EEF4F0] border border-[#BDD3C5] rounded-lg px-3 py-2 flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-xs text-[#525652]">
                        <HiBanknotes className="w-3.5 h-3.5 text-[#163D2B]" />
                        <span>Sistem pelatihan</span>
                      </div>
                      <span className="text-xs font-medium text-[#163D2B]">
                        Paket Resmi Klub
                      </span>
                    </div>

                    <div className="mt-3 bg-[#F7F6F2] rounded-lg p-3.5 border border-[rgba(24,26,24,0.08)]">
                      <p className="text-xs text-[#525652] leading-relaxed line-clamp-4">
                        {bio}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-1.5 mt-3.5">
                      <span className="px-2 py-0.5 rounded-md bg-[#EEF4F0] text-[#163D2B] text-xs font-medium">
                        Pelatihan Umum
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-semibold">
                        Dewasa & Anak-anak
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-semibold">
                        Sedia Paket Latihan
                      </span>
                    </div>
                  </div>
                </div>

                {/* Footer Kontainer Card: Tombol Booking & Kontak */}
                <div className="p-6 pt-3 border-t border-slate-100/80 mt-4 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => navigate(`/dashboard/booking?coachId=${coach.id || coach.uid}`)}
                    className="flex-1 py-2.5 px-4 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold shadow-xs hover:shadow-sm active:scale-[0.98] transition-all flex items-center justify-center gap-1.5"
                  >
                    <HiCalendarDays className="w-4 h-4 stroke-[2]" />
                    <span>Pesan Latihan</span>
                  </button>

                  {coach.phone && (
                    <a
                      href={`https://wa.me/${coach.phone.replace(/[^0-9]/g, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Konsultasi via WhatsApp"
                      className="p-2.5 rounded-xl border border-slate-200 hover:border-emerald-600/40 text-slate-600 hover:text-emerald-800 bg-white hover:bg-emerald-50/50 transition-colors"
                    >
                      <HiChatBubbleLeftRight className="w-4 h-4" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MemberCoachesPage;

