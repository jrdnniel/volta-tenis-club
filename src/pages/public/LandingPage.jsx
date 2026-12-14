import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import useScrollReveal from '../../hooks/useScrollReveal';
import VisualShowcase from '../../components/landing/VisualShowcase';
import NewsSection from '../../components/landing/NewsSection';
import BrandMark from '../../components/common/BrandMark';
import { apiRequest } from '../../config/api';
import {
  HiArrowRight,
  HiBars3,
  HiXMark,
} from 'react-icons/hi2';

const CURRENT_YEAR = new Date().getFullYear();

const NAV_LINKS = [
  { label: 'Galeri', href: '#galeri' },
  { label: 'Rate Card', href: '#ratecard' },
  { label: 'Berita', href: '#berita' },
  { label: 'Tentang', href: '#tentang' },
  { label: 'Kontak', href: '#kontak' },
];

const DAY_LABELS = [
  { id: 1, short: 'Sen' },
  { id: 2, short: 'Sel' },
  { id: 3, short: 'Rab' },
  { id: 4, short: 'Kam' },
  { id: 5, short: 'Jum' },
  { id: 6, short: 'Sab' },
  { id: 0, short: 'Min' },
];

const formatLocScheduleLines = (loc) => {
  if (!loc) return ['Sesuai jadwal basecamp'];

  if (loc.daySchedules && typeof loc.daySchedules === 'object') {
    const openDays = DAY_LABELS.filter(
      (d) => loc.daySchedules[String(d.id)]?.isOpen && loc.daySchedules[String(d.id)]?.slots?.length > 0
    );
    if (openDays.length === 0) return ['Tutup / Libur'];

    const groups = new Map();
    for (const d of openDays) {
      const slots = [...loc.daySchedules[String(d.id)].slots].sort();
      const sig = slots.join(',');
      if (!groups.has(sig)) groups.set(sig, { days: [], slots });
      groups.get(sig).days.push(d.short);
    }

    return Array.from(groups.values()).map((g) => {
      const daysText = g.days.length === 7 ? 'Setiap Hari' : g.days.join(', ');
      const first = g.slots[0].replace(':', '.');
      const [h, m] = g.slots[g.slots.length - 1].split(':').map(Number);
      const end = `${String((h + 1) % 24).padStart(2, '0')}.${String(m || 0).padStart(2, '0')}`;
      return `${daysText}: ${first} - ${end} WIB`;
    });
  }

  if (Array.isArray(loc.scheduleDescriptions) && loc.scheduleDescriptions.length > 0) {
    return loc.scheduleDescriptions.map((s) => `${s.daysText}: ${s.timeText}`);
  }

  return [loc.scheduleBadge || 'Sesuai jadwal basecamp'];
};

const LandingPage = () => {
  const revealRef = useScrollReveal();
  const [mobileMenu, setMobileMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [liveSchedule, setLiveSchedule] = useState(null);

  const [rateCardModal, setRateCardModal] = useState({
    isOpen: false,
    imageSrc: '',
    title: '',
  });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    let active = true;
    const fetchLandingData = async () => {
      try {
        const schedRes = await apiRequest('/api/courts/basecamp-schedule').catch(() => null);
        if (!active) return;
        if (schedRes?.config) setLiveSchedule(schedRes.config);
      } catch {
        // Fallback otomatis ke data statis jika backend offline
      }
    };
    fetchLandingData();
    return () => {
      active = false;
    };
  }, []);

  const handleOpenRateCard = (imageSrc, title) => {
    setRateCardModal({
      isOpen: true,
      imageSrc,
      title,
    });
  };

  const handleCloseRateCard = () => {
    setRateCardModal({
      isOpen: false,
      imageSrc: '',
      title: '',
    });
  };

  return (
    <div
      ref={revealRef}
      className="min-h-screen bg-[#F7F6F2] text-[#181A18] overflow-x-hidden font-sans selection:bg-[#163D2B] selection:text-[#FAF8F3]"
    >
      {/* NAVBAR */}
      <nav
        className={`fixed top-0 w-full z-50 transition-colors duration-200 ${
          scrolled
            ? 'bg-[#F7F6F2] border-b border-[rgba(24,26,24,0.09)] py-3'
            : 'bg-[#111914]/90 border-b border-white/10 py-3.5'
        }`}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4">
            <Link to="/" className="shrink-0">
              <BrandMark
                size="sm"
                tone={scrolled ? 'light' : 'dark'}
                subtitle="Training Club"
              />
            </Link>

            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center gap-7">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  className={`text-[13px] font-medium transition-colors py-1 ${
                    scrolled
                      ? 'text-[#525652] hover:text-[#163D2B]'
                      : 'text-[#FAF8F3]/80 hover:text-white'
                  }`}
                >
                  {item.label}
                </a>
              ))}
            </div>

            {/* CTA Buttons */}
            <div className="hidden md:flex items-center gap-2.5">
              <Link
                to="/login"
                className={`text-[13px] font-medium px-3.5 py-2 rounded-lg transition-colors ${
                  scrolled
                    ? 'text-[#181A18] hover:bg-[#EDEBE4]'
                    : 'text-[#FAF8F3] hover:bg-white/10'
                }`}
              >
                Masuk
              </Link>
              <Link
                to="/register"
                className={`px-4 py-2 rounded-lg text-[13px] font-medium transition-colors ${
                  scrolled
                    ? 'bg-[#163D2B] hover:bg-[#112F21] text-white'
                    : 'bg-[#FAF8F3] hover:bg-[#EAE7DE] text-[#163D2B]'
                }`}
              >
                Daftar
              </Link>
            </div>

            {/* Mobile Toggle */}
            <button
              type="button"
              onClick={() => setMobileMenu(!mobileMenu)}
              className={`md:hidden p-2 rounded-lg transition-colors ${
                scrolled
                  ? 'text-[#181A18] hover:bg-[#EDEBE4]'
                  : 'text-[#FAF8F3] hover:bg-white/10'
              }`}
              aria-label="Toggle menu navigasi"
            >
              {mobileMenu ? <HiXMark className="w-6 h-6" /> : <HiBars3 className="w-6 h-6" />}
            </button>
          </div>

          {/* Mobile Dropdown */}
          {mobileMenu && (
            <div className="md:hidden mt-3 p-3 bg-white rounded-xl shadow-[0_8px_24px_rgba(0,0,0,0.08)] border border-[rgba(24,26,24,0.09)] space-y-1 animate-in">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileMenu(false)}
                  className="block px-3 py-2.5 rounded-lg text-sm font-medium text-[#181A18] hover:bg-[#F4F2EC] transition-colors"
                >
                  {item.label}
                </a>
              ))}
              <div className="pt-2 mt-2 border-t border-[rgba(24,26,24,0.09)] flex flex-col gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileMenu(false)}
                  className="text-center py-2.5 text-sm font-medium text-[#181A18] hover:bg-[#F4F2EC] rounded-lg transition-colors"
                >
                  Masuk
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenu(false)}
                  className="text-center py-2.5 bg-[#163D2B] text-white text-sm font-medium rounded-lg hover:bg-[#112F21] transition-colors"
                >
                  Daftar
                </Link>
              </div>
            </div>
          )}
        </div>
      </nav>

      {/* HERO SECTION */}
      <section className="relative pt-28 pb-24 sm:pt-36 sm:pb-32 lg:pt-40 lg:pb-36 overflow-hidden bg-[#111914]">
        {/* Layer 0: Foto Lapangan & Scrim */}
        <div className="absolute inset-0 z-0 pointer-events-none">
          <img
            src="/images/hero-tennis.jpg"
            alt="Lapangan tenis Volta Tennis Club Medan"
            className="w-full h-full object-cover object-center"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(16, 25, 19, 0.72) 0%, rgba(16, 25, 19, 0.78) 55%, rgba(16, 25, 19, 0.55) 100%)',
            }}
          />
          {/* Gradasi penyatu bagian bawah hero ke background #F7F6F2 */}
          <div
            className="absolute inset-x-0 bottom-0 h-28 sm:h-36"
            style={{
              background:
                'linear-gradient(to bottom, rgba(247, 246, 242, 0) 0%, rgba(247, 246, 242, 0.50) 58%, #F7F6F2 100%)',
            }}
          />
        </div>

        {/* Layer 1: Headline & Copy (Centered) */}
        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mx-auto text-center">
            <p className="reveal text-xs sm:text-[13px] font-medium text-[#B8D1C2] mb-4 flex items-center justify-center gap-2">
            </p>

            <h1 className="reveal delay-100 font-serif text-4xl sm:text-6xl lg:text-[64px] font-normal text-[#FAF8F3] tracking-[-0.025em] leading-[1.05]">
              Kuasai lapangan, sempurnakan teknik bersama Volta Tennis Club
            </h1>

            <p className="reveal delay-150 mt-5 text-base sm:text-lg text-[#E4ECE7]/90 leading-relaxed max-w-2xl mx-auto font-normal">
              Pelatihan tenis terstruktur bersama pelatih berlisensi. Pilih basecamp resmi atau lapangan pilihan Anda, atur jadwal sesi kelipatan 30 menit, dan pantau perkembangan latihan dalam satu portal.
            </p>
          </div>
        </div>
      </section>

      {/* GALERI & SUASANA KLUB */}
      <section id="galeri" className="relative z-20 bg-[#F7F6F2] pt-6 sm:pt-8 scroll-mt-20">
        <VisualShowcase />
      </section>

      {/* RATE CARD RESMI */}
      <section id="ratecard" className="py-16 sm:py-20 bg-white border-t border-[rgba(24,26,24,0.09)] scroll-mt-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="reveal flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-[#163D2B] text-xs font-medium mb-1.5">
                Rate card resmi klub
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-normal text-[#181A18] tracking-tight">
                Tarif &amp; Paket Pelatihan
              </h2>
            </div>
            <p className="text-sm text-[#525652] max-w-md leading-relaxed">
              Pilih paket coaching bersama Head Coach, pelatihan di basecamp resmi Volta, atau sesi Out Basecamp di lapangan pilihan Anda.
            </p>
          </div>

          {/* Grid 3 Kartu Rate Card */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
            {/* Kartu 1: Head Coach (Coach Abdi) */}
            <div className="rounded-2xl bg-[#163D2B] text-[#FAF8F3] p-6 flex flex-col justify-between border border-[#23543D]">
              <div>
                <div className="pb-4 border-b border-white/15">
                  <p className="text-xs font-medium text-[#B8D1C2] mb-1">
                    Head Coach Volta
                  </p>
                  <h3 className="font-serif text-2xl font-normal text-white">
                    Coach Abdi
                  </h3>
                  <p className="text-xs text-white/75 mt-1">Bebas menentukan lapangan</p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    handleOpenRateCard(
                      '/images/ratecard-headcoach.jpg',
                      'Rate Card: Head Coach Abdi - Bebas Tentukan Lapangan'
                    )
                  }
                  className="my-4 w-full h-44 rounded-lg overflow-hidden bg-black/30 border border-white/15 relative shrink-0 group block text-left"
                  title="Klik untuk melihat brosur asli Coach Abdi"
                >
                  <img
                    src="/images/ratecard-headcoach.jpg"
                    alt="Rate Card Coach Abdi"
                    className="w-full h-full object-cover object-top"
                  />
                  <div className="absolute inset-0 bg-[#181A18]/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <span className="px-3 py-1.5 rounded-md bg-white text-[#181A18] text-xs font-medium">
                      Buka brosur
                    </span>
                  </div>
                </button>

                <div className="space-y-3 text-xs sm:text-[13px] text-[#E6EFE9] leading-relaxed my-4">
                  <p className="font-medium text-white">Rincian paket &amp; tarif</p>
                  <div className="divide-y divide-white/10">
                    <div className="flex justify-between items-center py-2 gap-2">
                      <span>1 Player 1 Coach</span>
                      <span className="font-mono tabular-nums font-medium text-white text-right">350k / 3.250k (10x)</span>
                    </div>
                    <div className="flex justify-between items-center py-2 gap-2">
                      <span>2 Players 1 Coach</span>
                      <span className="font-mono tabular-nums font-medium text-white text-right">400k / 3.750k (10x)</span>
                    </div>
                    <div className="flex justify-between items-center py-2 gap-2">
                      <span>Paket Prestasi (30x)</span>
                      <span className="font-mono tabular-nums font-medium text-white text-right">9.000k (1P) / 10.500k (2P)</span>
                    </div>
                    <div className="flex justify-between items-center py-2 gap-2 text-[#C8DDD0]">
                      <span>Perf Class (Kosek)</span>
                      <span className="font-mono tabular-nums font-medium text-white text-right">225k (Jr) / 300k (Sr)</span>
                    </div>
                  </div>
                  <ul className="pt-3 text-xs text-[#B8D1C2] space-y-1 border-t border-white/10">
                    <li>Member bebas menentukan lapangan sendiri</li>
                    <li>Khusus Performance Class bertempat di Kosek</li>
                    <li>Termasuk bola, raket pinjam, dan ballboy</li>
                  </ul>
                </div>
              </div>

              <div className="pt-4 border-t border-white/15 shrink-0">
                <Link
                  to="/dashboard/booking"
                  className="w-full block text-center py-2.5 rounded-lg bg-[#FAF8F3] text-[#163D2B] font-medium text-sm hover:bg-[#EAE7DE] transition-colors"
                >
                  Pilih Sesi Head Coach
                </Link>
              </div>
            </div>

            {/* Kartu 2: Coaching Basecamp */}
            <div className="rounded-2xl bg-[#224030] text-[#FAF8F3] p-6 flex flex-col justify-between border border-[#325743]">
              <div>
                <div className="pb-4 border-b border-white/15">
                  <p className="text-xs font-medium text-[#D6C3BA] mb-1">
                    Our Basecamp
                  </p>
                  <h3 className="font-serif text-2xl font-normal text-white">
                    Coaching Basecamp
                  </h3>
                  <p className="text-xs text-white/75 mt-1">Kosek, Emerald &amp; Karya</p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    handleOpenRateCard(
                      '/images/ratecard-basecamp.png',
                      'Rate Card: Basecamp Kosek Polonia, Karya & Emerald'
                    )
                  }
                  className="my-4 w-full h-44 rounded-lg overflow-hidden bg-black/30 border border-white/15 relative shrink-0 group block text-left"
                  title="Klik untuk melihat dokumen tarif asli"
                >
                  <img
                    src="/images/ratecard-basecamp.png"
                    alt="Rate Card Basecamp"
                    className="w-full h-full object-cover object-top"
                  />
                  <div className="absolute inset-0 bg-[#181A18]/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <span className="px-3 py-1.5 rounded-md bg-white text-[#181A18] text-xs font-medium">
                      Buka brosur
                    </span>
                  </div>
                </button>

                <div className="space-y-3 text-xs sm:text-[13px] text-[#E6EFE9] leading-relaxed my-4">
                  <p className="font-medium text-white">Rincian paket &amp; tarif</p>
                  <div className="divide-y divide-white/10">
                    <div className="flex justify-between items-center py-2 gap-2">
                      <span>1 Player 1 Coach</span>
                      <span className="font-mono tabular-nums font-medium text-white text-right">285k / 2.650k (10x)</span>
                    </div>
                    <div className="flex justify-between items-center py-2 gap-2">
                      <span>2 Players 1 Coach</span>
                      <span className="font-mono tabular-nums font-medium text-white text-right">350k / 3.300k (10x)</span>
                    </div>
                    <div className="flex justify-between items-center py-2 gap-2">
                      <span>3 Players 2 Coaches</span>
                      <span className="font-mono tabular-nums font-medium text-white text-right">575k / 5.550k (10x)</span>
                    </div>
                    <div className="flex justify-between items-center py-2 gap-2 text-[#C8DDD0]">
                      <span>Young Coach (60 mnt)</span>
                      <span className="font-mono tabular-nums font-medium text-white text-right">175k / sesi</span>
                    </div>
                  </div>
                  <ul className="pt-3 text-xs text-[#D6E2DA] space-y-1 border-t border-white/10">
                    <li>Tersedia di Kosek, Emerald, maupun Karya</li>
                    <li>Rain Policy: &lt;15 mnt reschedule gratis, 15&ndash;30 mnt 1/2 harga via Admin, &gt;30&ndash;60 mnt sesi terpakai penuh</li>
                  </ul>
                </div>
              </div>

              <div className="pt-4 border-t border-white/15 shrink-0">
                <Link
                  to="/dashboard/coaches-list"
                  className="w-full block text-center py-2.5 rounded-lg bg-[#FAF8F3] text-[#163D2B] font-medium text-sm hover:bg-[#EAE7DE] transition-colors"
                >
                  Pilih Pelatih Basecamp
                </Link>
              </div>
            </div>

            {/* Kartu 3: Coaching Out Basecamp (Clay Terracotta — matching physical ratecard) */}
            <div className="rounded-2xl bg-[#5C412B] text-[#FAF8F3] p-6 flex flex-col justify-between border border-[#735339]">
              <div>
                <div className="pb-4 border-b border-white/15">
                  <p className="text-xs font-medium text-[#E8D4C4] mb-1">
                    Coaching Rate Card
                  </p>
                  <h3 className="font-serif text-2xl font-normal text-white">
                    Out Basecamp
                  </h3>
                  <p className="text-xs text-[#E8D4C4]/85 mt-1">Lapangan pilihan member</p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    handleOpenRateCard(
                      '/images/ratecard-racketclub.png',
                      'Rate Card: Coaching Out Basecamp'
                    )
                  }
                  className="my-4 w-full h-44 rounded-lg overflow-hidden bg-black/30 border border-white/15 relative shrink-0 group block text-left"
                  title="Klik untuk melihat dokumen tarif asli"
                >
                  <img
                    src="/images/ratecard-racketclub.png"
                    alt="Rate Card Out Basecamp"
                    className="w-full h-full object-cover object-top"
                  />
                  <div className="absolute inset-0 bg-[#181A18]/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <span className="px-3 py-1.5 rounded-md bg-white text-[#181A18] text-xs font-medium">
                      Buka brosur
                    </span>
                  </div>
                </button>

                <div className="space-y-3 text-xs sm:text-[13px] text-[#F5EAE1] leading-relaxed my-4">
                  <p className="font-medium text-white">Fullcourt Out Basecamp</p>
                  <div className="divide-y divide-white/10">
                    <div className="flex justify-between items-center py-2 gap-2">
                      <span>1 Player 1 Coach</span>
                      <span className="font-mono tabular-nums font-medium text-white text-right">250k / 2.300k (10x)</span>
                    </div>
                    <div className="flex justify-between items-center py-2 gap-2">
                      <span>2 Players 1 Coach</span>
                      <span className="font-mono tabular-nums font-medium text-white text-right">300k / 2.800k (10x)</span>
                    </div>
                    <div className="flex justify-between items-center py-2 gap-2">
                      <span>3 Players 2 Coaches</span>
                      <span className="font-mono tabular-nums font-medium text-white text-right">550k / 5.300k (10x)</span>
                    </div>
                    <div className="flex justify-between items-center py-2 gap-2 text-[#E8D4C4]">
                      <span>Young Coach (60 mnt)</span>
                      <span className="font-mono tabular-nums font-medium text-white text-right">175k / 1.500k (10x)</span>
                    </div>
                  </div>
                  <ul className="pt-3 text-xs text-[#E8D4C4] space-y-1 border-t border-white/10">
                    <li>Coach hadir ke lapangan pilihan member</li>
                    <li>Biaya sewa lapangan di luar tarif coaching Volta</li>
                  </ul>
                </div>
              </div>

              <div className="pt-4 border-t border-white/15 shrink-0">
                <Link
                  to="/dashboard/booking"
                  className="w-full block text-center py-2.5 rounded-lg bg-[#FAF8F3] text-[#493322] font-medium text-sm hover:bg-[#EFE8E1] transition-colors"
                >
                  Pesan Sesi Out Basecamp
                </Link>
              </div>
            </div>
          </div>

          {/* JUNIOR CLASS HIGHLIGHT */}
          <div className="mt-10 reveal">
            <div className="rounded-2xl bg-[#132B1F] text-[#FAF8F3] p-6 sm:p-8 border border-[#244635]">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-white/15">
                <div>
                  <p className="text-xs font-medium text-[#B8D1C2] mb-1">
                    Junior Tennis Class · Usia 5/6+ tahun
                  </p>
                  <h3 className="font-serif text-2xl sm:text-3xl font-normal text-white">
                    Volta Junior Class Program
                  </h3>
                  <p className="text-xs sm:text-sm text-[#D6E2DA] mt-1.5 max-w-xl leading-relaxed">
                    Kelas pembinaan tenis anak usia 5/6+ tahun dengan kurikulum terarah bersama pelatih resmi Volta Tenis Club.
                  </p>
                </div>

                <span className="px-3 py-1 rounded-md bg-white/10 text-[#E5EDE8] text-xs font-medium border border-white/15 shrink-0 tabular-nums self-start md:self-auto">
                  Kapasitas maksimal 13 slot
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-6">
                {/* Group Class */}
                <div className="bg-white/5 rounded-xl p-5 border border-white/12 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-xs text-[#B8D1C2] font-medium mb-2">
                      <span>With Coach Volta</span>
                      <span className="px-2 py-0.5 rounded-md bg-[#1D4330] text-[#E5EDE8]">Non-Private</span>
                    </div>
                    <h4 className="text-lg font-medium text-white">Junior Group Class</h4>
                    <div className="mt-2 font-mono tabular-nums text-2xl font-medium text-[#FAF8F3]">
                      Rp 200.000 <span className="font-sans text-xs text-[#B8D1C2] font-normal">/ anak (120 menit)</span>
                    </div>
                    <ul className="mt-4 space-y-1.5 text-xs text-[#D6E2DA]">
                      <li>Pelatih ditentukan langsung oleh Admin Volta</li>
                      <li>Jadwal, tempat, dan coach ditentukan oleh Admin Volta</li>
                      <li>Durasi 120 menit · maksimal 13 anak per sesi</li>
                    </ul>
                  </div>
                  <div className="mt-5 pt-4 border-t border-white/10">
                    <Link
                      to="/dashboard/booking?action=order&packageId=rc_junior_group"
                      className="w-full block text-center py-2.5 rounded-lg bg-[#FAF8F3] hover:bg-[#EAE7DE] text-[#163D2B] font-medium text-xs sm:text-sm transition-colors"
                    >
                      Daftar Junior Group (Rp 200.000)
                    </Link>
                  </div>
                </div>

                {/* Private 1 on 1 */}
                <div className="bg-white/5 rounded-xl p-5 border border-white/12 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-xs text-[#B8D1C2] font-medium mb-2">
                      <span>With Coach Volta Private</span>
                      <span className="px-2 py-0.5 rounded-md bg-[#1D4330] text-[#E5EDE8]">1 on 1</span>
                    </div>
                    <h4 className="text-lg font-medium text-white">Junior Private 1 on 1</h4>
                    <div className="mt-2 font-mono tabular-nums text-2xl font-medium text-[#FAF8F3]">
                      Rp 250.000 <span className="font-sans text-xs text-[#B8D1C2] font-normal">/ anak (60 menit)</span>
                    </div>
                    <ul className="mt-4 space-y-1.5 text-xs text-[#D6E2DA]">
                      <li>Bebas memilih pelatih resmi Volta</li>
                      <li>Jadwal fleksibel Senin hingga Minggu sesuai permintaan</li>
                      <li>Lokasi bebas: In Basecamp maupun Out Basecamp</li>
                      <li>Format intensif 1 anak 1 pelatih (60 menit)</li>
                    </ul>
                  </div>
                  <div className="mt-5 pt-4 border-t border-white/10">
                    <Link
                      to="/dashboard/booking?action=order&packageId=rc_junior_private"
                      className="w-full block text-center py-2.5 rounded-lg bg-[#FAF8F3] hover:bg-[#EAE7DE] text-[#163D2B] font-medium text-xs sm:text-sm transition-colors"
                    >
                      Daftar Private 1 on 1 (Rp 250.000)
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* BERITA & KEGIATAN KLUB */}
      <NewsSection />

      {/* TENTANG KAMI */}
      <section id="tentang" className="py-16 sm:py-20 bg-[#F7F6F2] border-t border-[rgba(24,26,24,0.09)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-start">
            <div className="reveal">
              <p className="text-[#163D2B] text-xs font-medium mb-1.5">
                Tentang Volta
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-normal text-[#181A18] tracking-tight leading-tight">
                Pusat Pelatihan Tenis Terstruktur di Medan
              </h2>
              <p className="text-[#525652] mt-4 leading-relaxed text-sm sm:text-base">
                Volta Tenis Club menyelenggarakan program latihan tenis untuk pemula hingga pemain kompetitif dengan pelatih berlisensi dan penjadwalan lapangan yang terkelola oleh manajemen klub.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-7">
                {[
                  {
                    title: 'Lapangan terkelola manajemen',
                    desc: 'Penugasan lapangan di Kosek, Emerald, atau Karya diatur langsung sesuai ketersediaan sesi.',
                  },
                  {
                    title: 'Pelatih berlisensi resmi',
                    desc: 'Dibimbing oleh tim pelatih Volta dengan metode ball feeding dan koreksi teknik terukur.',
                  },
                  {
                    title: 'Rate card transparan',
                    desc: 'Pilihan kunjungan tunggal maupun paket 10 sesi dan 30 sesi dengan masa berlaku jelas.',
                  },
                  {
                    title: 'Kebijakan hujan tertulis',
                    desc: 'Aturan cuaca lapangan outdoor terverifikasi transparan oleh pelatih dan admin.',
                  },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="p-4 bg-white rounded-xl border border-[rgba(24,26,24,0.09)]"
                  >
                    <p className="font-medium text-[#181A18] text-sm">
                      {item.title}
                    </p>
                    <p className="text-xs text-[#666B66] mt-1 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Jam Operasional & Basecamp */}
            <div className="reveal delay-150 bg-[#181A18] text-[#FAF8F3] rounded-2xl p-6 sm:p-8 border border-[rgba(255,255,255,0.08)]">
              <div className="mb-6">
                <h3 className="font-medium text-white text-base">Jam Operasional Pelatihan</h3>
                <p className="text-xs text-[#A3ABA5] mt-1">Tersedia setiap hari di seluruh basecamp resmi</p>
              </div>

              <div className="space-y-3 border-b border-white/10 pb-6 mb-6">
                {liveSchedule
                  ? Object.values(liveSchedule).map((loc) => {
                      const lines = formatLocScheduleLines(loc);
                      return (
                        <div key={loc.locationId || loc.name} className="flex flex-col sm:flex-row sm:items-start justify-between gap-1.5 text-xs sm:text-sm">
                          <span className="text-[#DCE2DE] pt-0.5 shrink-0">{loc.name}</span>
                          <div className="flex flex-col items-start sm:items-end gap-1">
                            {lines.map((line, i) => (
                              <span key={i} className="text-[#FAF8F3] tabular-nums text-xs bg-white/10 px-2.5 py-1 rounded-md border border-white/10">
                                {line}
                              </span>
                            ))}
                          </div>
                        </div>
                      );
                    })
                  : [
                      { day: 'Senin - Jumat', time: '06:00 - 22:00 WIB' },
                      { day: 'Sabtu', time: '06:00 - 21:00 WIB' },
                      { day: 'Minggu', time: '06:00 - 18:00 WIB' },
                    ].map((row) => (
                      <div key={row.day} className="flex items-center justify-between text-xs sm:text-sm gap-2">
                        <span className="text-[#DCE2DE]">{row.day}</span>
                        <span className="text-[#FAF8F3] font-mono tabular-nums text-xs bg-white/10 px-2.5 py-1 rounded-md border border-white/10">
                          {row.time}
                        </span>
                      </div>
                    ))}
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-medium text-[#A3ABA5]">
                  Basecamp &amp; venue latihan
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs text-[#FAF8F3]">
                  <span className="bg-white/5 px-3 py-2 rounded-lg border border-white/10">
                    Kosek Polonia
                  </span>
                  <span className="bg-white/5 px-3 py-2 rounded-lg border border-white/10">
                    Basecamp Karya
                  </span>
                  <span className="bg-white/5 px-3 py-2 rounded-lg border border-white/10">
                    Emerald Garden
                  </span>
                  <span className="bg-white/5 px-3 py-2 rounded-lg border border-white/10">
                    Out Basecamp (TRC &amp; lainnya)
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* KONTAK KAMI & GOOGLE MAPS */}
      <section id="kontak" className="py-16 sm:py-20 bg-white border-t border-[rgba(24,26,24,0.09)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="reveal flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-[#163D2B] text-xs font-medium mb-1.5">
                Hubungi kami
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-normal text-[#181A18] tracking-tight">
                Kontak &amp; Lokasi Basecamp
              </h2>
            </div>
            <p className="text-sm text-[#525652] max-w-md leading-relaxed">
              Konsultasikan jadwal latihan, konfirmasi pembayaran paket, atau kunjungi basecamp latihan kami di Medan.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-center gap-4">
              <a
                href="https://wa.me/6282176938986?text=Halo%20Volta%20Tenis%20Club,%20saya%20ingin%20bertanya%20tentang%20jadwal%20latihan%20dan%20paket%20coaching."
                target="_blank"
                rel="noopener noreferrer"
                className="p-5 sm:p-6 bg-[#F7F6F2] rounded-xl border border-[rgba(24,26,24,0.09)] hover:border-[#163D2B]/50 transition-colors flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-1.5 gap-2">
                    <h3 className="font-medium text-[#181A18] text-base">WhatsApp Resmi</h3>
                    <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-[#E5EDE8] text-[#163D2B]">
                      Admin klub
                    </span>
                  </div>
                  <p className="text-xs text-[#666B66] font-mono tabular-nums">0821 7693 8986</p>
                  <p className="text-xs text-[#525652] mt-2.5 leading-relaxed">
                    Konsultasi jadwal coaching, verifikasi transfer paket, dan informasi keanggotaan klub.
                  </p>
                </div>
                <span className="text-xs font-medium text-[#163D2B] mt-4 inline-flex items-center gap-1.5">
                  <span>Chat WhatsApp</span>
                  <HiArrowRight className="w-3.5 h-3.5" />
                </span>
              </a>

              <a
                href="https://instagram.com/voltatennisclub"
                target="_blank"
                rel="noopener noreferrer"
                className="p-5 sm:p-6 bg-[#F7F6F2] rounded-xl border border-[rgba(24,26,24,0.09)] hover:border-[#163D2B]/50 transition-colors flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-1.5 gap-2">
                    <h3 className="font-medium text-[#181A18] text-base">Instagram Resmi</h3>
                    <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-[#EDEBE4] text-[#525652]">
                      Media sosial
                    </span>
                  </div>
                  <p className="text-xs text-[#666B66] font-mono">@voltatennisclub</p>
                  <p className="text-xs text-[#525652] mt-2.5 leading-relaxed">
                    Dokumentasi turnamen internal, tips teknik tenis, dan informasi kegiatan komunitas.
                  </p>
                </div>
                <span className="text-xs font-medium text-[#163D2B] mt-4 inline-flex items-center gap-1.5">
                  <span>Buka Instagram</span>
                  <HiArrowRight className="w-3.5 h-3.5" />
                </span>
              </a>
            </div>

            <div className="lg:col-span-7 flex flex-col justify-center">
              <div className="w-full h-[280px] sm:h-[320px] lg:h-full lg:min-h-[320px] rounded-2xl overflow-hidden border border-[rgba(24,26,24,0.09)] relative bg-[#F0EEE8]">
                <iframe
                  title="Peta Lokasi Basecamp Volta Tenis Club Medan"
                  src="https://maps.google.com/maps?q=Lapangan+Tenis+Kosek+Polonia+Medan&t=&z=15&ie=UTF8&iwloc=&output=embed"
                  className="w-full h-full border-0 min-h-[280px]"
                  allowFullScreen=""
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* BANNER AJAKAN DAFTAR */}
      <section className="py-16 bg-[#163D2B] text-[#FAF8F3]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <p className="text-[#B8D1C2] text-xs font-medium mb-2">
            Mulai latihan
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-normal text-white tracking-tight">
            Siap memulai latihan tenis Anda?
          </h2>
          <p className="text-[#DCE7E0] text-sm sm:text-base mt-3 max-w-xl mx-auto leading-relaxed">
            Daftarkan akun member, pilih pelatih, dan jadwalkan sesi latihan terstruktur di lapangan Volta.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 mt-8">
            <Link
              to="/register"
              className="px-5 py-2.5 bg-[#FAF8F3] text-[#163D2B] font-medium rounded-lg text-sm hover:bg-[#EAE7DE] transition-colors"
            >
              Daftar Member
            </Link>
            <Link
              to="/login"
              className="px-5 py-2.5 bg-transparent hover:bg-white/10 text-white font-medium rounded-lg text-sm border border-white/25 transition-colors"
            >
              Masuk Akun
            </Link>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-[#141715] text-[#FAF8F3] py-12 border-t border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-8 border-b border-white/10">
            <BrandMark tone="dark" subtitle="Tennis Training & Sparring Club" />

            <div className="flex flex-wrap items-center gap-6 text-xs text-[#A3ABA5]">
              {NAV_LINKS.map((item) => (
                <a key={item.label} href={item.href} className="hover:text-white transition-colors">
                  {item.label}
                </a>
              ))}
              <Link to="/login" className="text-[#FAF8F3] hover:text-[#B8D1C2] font-medium transition-colors">
                Portal Member &rarr;
              </Link>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-6 text-xs text-[#8A928C]">
            <p>&copy; {CURRENT_YEAR} Volta Tenis Club. Hak cipta dilindungi undang-undang.</p>
            <p>
              Penugasan lapangan resmi diatur oleh manajemen Volta Tenis Club.
            </p>
          </div>
        </div>
      </footer>

      {/* LIGHTBOX MODAL RATE CARD */}
      {rateCardModal.isOpen && typeof document !== 'undefined' && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          onClick={handleCloseRateCard}
          className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-black/75 cursor-zoom-out"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-lg sm:max-w-xl max-h-[90vh] flex flex-col bg-[#181A18] rounded-2xl overflow-hidden shadow-[0_16px_40px_rgba(0,0,0,0.35)] border border-white/15 animate-in cursor-default mx-auto"
          >
            <div className="px-4 py-3 bg-[#141715] border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
              <p className="font-medium text-white text-xs sm:text-sm truncate">
                {rateCardModal.title}
              </p>
              <button
                type="button"
                onClick={handleCloseRateCard}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors shrink-0"
                aria-label="Tutup"
              >
                <HiXMark className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-black flex-1 min-h-0 flex items-center justify-center p-2 sm:p-3 overflow-hidden">
              <img
                src={rateCardModal.imageSrc}
                alt={rateCardModal.title}
                className="max-h-[66vh] sm:max-h-[70vh] w-auto h-auto max-w-full object-contain rounded-lg block mx-auto"
              />
            </div>

            <div className="px-4 py-3 bg-[#141715] border-t border-white/10 flex items-center justify-between gap-3 shrink-0">
              <span className="text-xs text-[#A3ABA5]">
                Dokumen tarif resmi Volta Tenis Club
              </span>
              <Link
                to="/dashboard/booking"
                className="px-4 py-1.5 bg-[#FAF8F3] hover:bg-[#EAE7DE] text-[#163D2B] font-medium text-xs rounded-lg transition-colors shrink-0"
              >
                Pesan Latihan
              </Link>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default LandingPage;
