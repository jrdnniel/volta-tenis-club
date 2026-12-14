import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  HiClock,
  HiCalendarDays,
  HiArrowRight,
  HiXMark,
  HiBookmarkSquare,
  HiPlus,
  HiPencilSquare,
  HiTrash,
} from 'react-icons/hi2';
import { useAuth } from '../../contexts/AuthContext';
import { useDialog } from '../../contexts/DialogContext';
import { apiRequest, resolveAssetUrl } from '../../config/api';
import Modal from '../common/Modal';

const newsArticles = [
  {
    id: 1,
    title: 'Volta Internal Tournament 2026: Pendaftaran Tunggal & Ganda Resmi Dibuka',
    category: 'Turnamen',
    date: '24 Okt 2026',
    readTime: '3 mnt baca',
    image:
      'https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?auto=format&fit=crop&w=1200&q=80',
    excerpt:
      'Ajang kompetisi tahunan antar member Volta Tenis Club. Hadir dengan format round-robin di Basecamp Kosek Polonia dan The Racket Club.',
    author: 'Rama Daniswara',
    authorRole: 'Head Coach & Ketua Turnamen',
    fullContent: {
      lead: 'Volta Tenis Club kembali menggelar ajang turnamen internal tahun ini. Turnamen dirancang ramah bagi seluruh tingkat kemahiran, mulai dari pemula yang baru menyelesaikan paket 10 sesi hingga pemain berpengalaman.',
      sections: [
        {
          heading: 'Kategori Pertandingan',
          text: 'Tersedia 3 kategori utama: Tunggal Putra/Putri Pemula (Beginner), Ganda Campuran Open, dan Kategori Master. Seluruh pertandingan menggunakan sistem bola baru standar ITF dan dipimpin oleh wasit serta ballboy resmi Volta.',
        },
        {
          heading: 'Lokasi & Penugasan Lapangan',
          text: 'Babak penyisihan berlangsung di Basecamp Kosek Polonia & Karya, sedangkan babak semifinal dan final akan dihelat di Lapangan Emerald untuk menjaga kenyamanan kompetisi.',
        },
        {
          heading: 'Hadiah & Perlengkapan Pemenang',
          text: 'Pemenang akan mendapatkan piala bergilir Volta Club, voucher paket coaching gratis, raket tenis edisi khusus, dan jersey resmi Volta 2026.',
        },
      ],
      coachTip:
        'Kunci utama turnamen bukan memukul bola sekeras mungkin, melainkan menjaga konsistensi deep balls di baseline dan mengurangi unforced error saat reli panjang.',
      actionTo: '/dashboard/booking',
      actionLabel: 'Pesan Sesi Latihan',
    },
  },
  {
    id: 2,
    title: '5 Prinsip Memaksimalkan Topspin Forehand & Footwork Cepat',
    category: 'Tips & Teknik',
    date: '20 Okt 2026',
    readTime: '4 mnt baca',
    image:
      'https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=1200&q=80',
    excerpt:
      'Pelajari teknik transfer berat badan, postur semi-western grip, dan pentingnya split-step sebelum memukul agar bola melewati net dengan putaran tajam.',
    author: 'Bayu Pratama',
    authorRole: 'Senior Coach Volta',
    fullContent: {
      lead: 'Banyak petenis pemula mengeluh bola pukulan mereka sering menyangkut di net atau terbang keluar garis belakang. Solusinya terletak pada topspin modern dan persiapan footwork yang teratur.',
      sections: [
        {
          heading: '1. Split-Step Tepat Saat Lawan Memukul',
          text: 'Lakukan lompatan kecil seimbang saat raket lawan menyentuh bola. Ini mengaktifkan otot betis dan paha Anda untuk bergerak ke segala arah dengan respons cepat.',
        },
        {
          heading: '2. Ayunan Low to High (Bawah ke Atas)',
          text: 'Jatuhkan kepala raket lebih rendah dari level datangnya bola (drop racquet head), lalu sikat bola dari jam 6 ke jam 12 dengan putaran pergelangan tangan yang rileks.',
        },
        {
          heading: '3. Semi-Western Grip untuk Rotasi Stabil',
          text: 'Genggaman ini memberikan keseimbangan antara tenaga dorong dan sudut penutupan raket untuk menghasilkan topspin yang konsisten.',
        },
      ],
      coachTip:
        'Jangan terburu-buru mengayun raket sebelum posisi kaki berhenti kokoh (athletic base). Stabilitas kaki menghasilkan 70% tenaga pukulan Anda.',
      actionTo: '/dashboard/coaches',
      actionLabel: 'Latih Teknik Bersama Coach',
    },
  },
  {
    id: 3,
    title: 'Update Jadwal Latihan Basecamp Kosek Polonia & The Racket Club',
    category: 'Info Basecamp',
    date: '18 Okt 2026',
    readTime: '2 mnt baca',
    image:
      'https://images.unsplash.com/photo-1622279457486-62dcc4a431d6?auto=format&fit=crop&w=1200&q=80',
    excerpt:
      'Informasi penambahan slot sore dan malam hari untuk sesi Coaching Basecamp & Out Basecamp di klub Volta minggu ini.',
    author: 'Tim Manajemen Volta',
    authorRole: 'Operasional Lapangan & Jadwal',
    fullContent: {
      lead: 'Menanggapi tingginya kebutuhan member yang berlatih setelah jam kerja, manajemen Volta menambah kuota sesi pelatihan pada jam 18:00 - 21:00 WIB.',
      sections: [
        {
          heading: 'Pemilihan Lapangan Langsung Oleh Member',
          text: 'Member dapat langsung menentukan lapangan basecamp yang diinginkan atau opsi Out Basecamp saat memesan jadwal latihan.',
        },
        {
          heading: 'Jadwal Basecamp & Out Basecamp',
          text: 'Basecamp Volta buka setiap hari mulai pukul 06:00 hingga 22:00. Tersedia juga opsi Out Basecamp jika Anda ingin berlatih di lapangan pilihan Anda sendiri.',
        },
        {
          heading: 'Kebijakan Hujan Lapangan Terbuka',
          text: 'Di Basecamp outdoor (Kosek & Emerald), Coach melaporkan kondisi hujan dan Admin memverifikasinya secara manual: jika hujan < 15 menit murid dapat reschedule gratis di web dan sistem otomatis mengembalikan kuota sesi hari itu; jika hujan 15-30 menit member membayar setengah (1/2) harga paket per hari secara manual melalui Admin agar kuota paket tetap utuh; dan jika hujan > 30-60 menit kuota paket per hari otomatis hangus / terpakai penuh. Lapangan Karya merupakan indoor bebas hujan.',
        },
      ],
      coachTip:
        'Pesan slot Anda minimal H-2 untuk mendapatkan jam favorit malam hari di basecamp pilihan.',
      actionTo: '/dashboard/rate-card',
      actionLabel: 'Lihat Daftar Rate Card Resmi',
    },
  },
  {
    id: 4,
    title: 'Mengenal Program Young Coach Volta: Pilihan Terjangkau untuk Pemula',
    category: 'Info Basecamp',
    date: '15 Okt 2026',
    readTime: '3 mnt baca',
    image:
      'https://images.unsplash.com/photo-1542144582-1ba00456b5e3?auto=format&fit=crop&w=1200&q=80',
    excerpt:
      'Opsi pelatihan terstruktur dengan tarif hemat mulai Rp 175.000/sesi (60 menit). Dirancang membantu pemula membangun dasar pukulan tenis.',
    author: 'Dimas Wicaksono',
    authorRole: 'Koordinator Pembinaan Muda',
    fullContent: {
      lead: 'Volta Tenis Club menghadirkan program Young Coach: pelatih muda binaan klub yang telah mengantongi standar sertifikasi pengajaran modern.',
      sections: [
        {
          heading: 'Karakteristik & Pendekatan Latihan',
          text: 'Young Coach membawa ketelitian dalam ball feeding repetitif dan metode latihan yang terstruktur serta interaktif untuk segala usia.',
        },
        {
          heading: 'Tarif Sesuai Rate Card Resmi',
          text: 'Tersedia tarif Rp 175.000 untuk 1 sesi (60 menit) dan paket 10 sesi Rp 1.500.000 (hemat Rp 250.000) yang berlaku selama 1 tahun penuh.',
        },
        {
          heading: 'Cocok untuk Pemula & Latihan Anak-Anak',
          text: 'Direkomendasikan bagi pemula yang membutuhkan repetisi pukulan dasar seperti forehand, backhand, serta servis dasar secara bertahap.',
        },
      ],
      coachTip:
        'Latihan rutin 2 kali seminggu bersama Young Coach membantu mempercepat penguasaan reli dasar dalam 4 minggu pertama.',
      actionTo: '/dashboard/coaches',
      actionLabel: 'Lihat Daftar Pelatih',
    },
  },
];

const MAX_MEDIA_BYTES = 25 * 1024 * 1024; // 25MB

const resolveMediaSrc = (url = '') =>
  String(url).startsWith('/uploads/') ? resolveAssetUrl(url) : url;

const emptyArticleForm = () => ({
  title: '',
  category: 'Info Basecamp',
  date: new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }),
  readTime: '3 mnt baca',
  image: 'https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?auto=format&fit=crop&w=1200&q=80',
  excerpt: '',
  author: 'Tim Manajemen Volta',
  authorRole: 'Manajemen Volta',
  lead: '',
  sectionsText: '',
  coachTip: '',
});

const serializeSections = (sections = []) =>
  (sections || [])
    .map((s) => `${s.heading || ''}\n${s.text || ''}`.trim())
    .filter(Boolean)
    .join('\n\n');

const parseSectionsText = (text = '') =>
  String(text)
    .split(/\n\s*\n/)
    .map((block) => {
      const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
      if (lines.length === 0) return null;
      if (lines.length === 1) return { heading: 'Detail Informasi', text: lines[0] };
      return { heading: lines[0], text: lines.slice(1).join(' ') };
    })
    .filter(Boolean);

export default function NewsSection() {
  const { isAdmin } = useAuth();
  const { showAlert } = useDialog();
  const [articles, setArticles] = useState(newsArticles);
  const [selectedArticle, setSelectedArticle] = useState(null);
  const readerRef = useRef(null);

  // Admin CRUD state
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(emptyArticleForm);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    apiRequest('/api/news')
      .then((res) => {
        if (active && Array.isArray(res?.articles)) {
          setArticles(res.articles);
        }
      })
      .catch(() => {
        // Fallback ke default articles jika offline
      });
    return () => {
      active = false;
    };
  }, []);

  const handleOpenAdd = () => {
    setEditingId(null);
    setFormData(emptyArticleForm());
    setFormError('');
    setFormModalOpen(true);
  };

  const handleOpenEdit = (article, e) => {
    e?.stopPropagation();
    setEditingId(article.id);
    setFormData({
      title: article.title || '',
      category: article.category || 'Info Basecamp',
      date: article.date || '',
      readTime: article.readTime || '3 mnt baca',
      image: article.image || '',
      excerpt: article.excerpt || '',
      author: article.author || 'Tim Manajemen Volta',
      authorRole: article.authorRole || 'Manajemen Volta',
      lead: article.fullContent?.lead || article.excerpt || '',
      sectionsText: serializeSections(article.fullContent?.sections || []),
      coachTip: article.fullContent?.coachTip || '',
    });
    setFormError('');
    setFormModalOpen(true);
  };

  const handleImageFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_MEDIA_BYTES) {
      setFormError('Ukuran gambar maksimal 25MB.');
      e.target.value = '';
      return;
    }
    setFormError('');
    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiRequest('/api/gallery/upload', {
        method: 'POST',
        body: fd,
      });
      if (res?.url) {
        setFormData((prev) => ({ ...prev, image: res.url }));
      }
    } catch (err) {
      setFormError(err?.message || 'Gagal mengunggah gambar berita.');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleSaveArticle = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      setFormError('Judul berita wajib diisi.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      const payload = {
        title: formData.title.trim(),
        category: formData.category.trim() || 'Info Klub',
        date: formData.date.trim() || '-',
        readTime: formData.readTime.trim() || '3 mnt baca',
        image: formData.image.trim(),
        excerpt: formData.excerpt.trim() || formData.lead.trim(),
        author: formData.author.trim() || 'Tim Volta',
        authorRole: formData.authorRole.trim() || 'Manajemen Volta',
        fullContent: {
          lead: formData.lead.trim() || formData.excerpt.trim(),
          sections: parseSectionsText(formData.sectionsText),
          coachTip: formData.coachTip.trim(),
          actionTo: '/dashboard/booking',
          actionLabel: 'Pesan Sesi Latihan',
        },
      };

      const res = editingId
        ? await apiRequest(`/api/news/${editingId}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : await apiRequest('/api/news', {
            method: 'POST',
            body: JSON.stringify(payload),
          });

      if (Array.isArray(res?.articles)) {
        setArticles(res.articles);
      }
      if (selectedArticle && editingId && String(selectedArticle.id) === String(editingId) && res?.article) {
        setSelectedArticle(res.article);
      }
      setFormModalOpen(false);
    } catch (err) {
      setFormError(err?.message || 'Gagal menyimpan berita.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await apiRequest(`/api/news/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      if (Array.isArray(res?.articles)) {
        setArticles(res.articles);
      } else {
        setArticles((prev) => prev.filter((a) => String(a.id) !== String(deleteTarget.id)));
      }
      if (selectedArticle && String(selectedArticle.id) === String(deleteTarget.id)) {
        setSelectedArticle(null);
      }
      setDeleteTarget(null);
    } catch (err) {
      await showAlert(err?.message || 'Gagal menghapus berita.', { title: 'Gagal', variant: 'danger' });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section id="berita" className="py-16 sm:py-20 bg-[#F7F6F2] border-t border-[rgba(24,26,24,0.09)]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="reveal flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-[#163D2B] text-xs font-medium mb-1.5">
              Kabar &amp; artikel klub
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-normal text-[#181A18] tracking-tight">
              Berita &amp; Kegiatan Volta
            </h2>
          </div>
          <div className="flex flex-col sm:items-end gap-3">
            <p className="text-sm text-[#525652] max-w-md leading-relaxed">
              Agenda turnamen internal, panduan teknik dari pelatih berlisensi, serta pembaruan jadwal basecamp resmi.
            </p>
            {isAdmin && (
              <button
                type="button"
                onClick={handleOpenAdd}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#163D2B] hover:bg-[#112F21] text-white text-xs font-semibold transition-colors self-start sm:self-end cursor-pointer"
              >
                <HiPlus className="w-4 h-4" />
                <span>Tambah Berita</span>
              </button>
            )}
          </div>
        </div>

        {/* Grid Kartu Berita */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {articles.map((article) => {
            const isSelected = selectedArticle?.id === article.id;
            return (
              <article
                key={article.id}
                onClick={() => {
                  if (isSelected) {
                    setSelectedArticle(null);
                  } else {
                    setSelectedArticle(article);
                    setTimeout(() => {
                      readerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                    }, 50);
                  }
                }}
                className={`group cursor-pointer bg-white rounded-xl overflow-hidden border transition-colors flex flex-col justify-between ${
                  isSelected
                    ? 'border-[#163D2B] ring-1 ring-[#163D2B] shadow-[0_2px_8px_rgba(22,61,43,0.10)]'
                    : 'border-[rgba(24,26,24,0.09)] shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:border-[#163D2B]/45'
                }`}
              >
                <div>
                  {/* Thumbnail Image */}
                  <div className="relative aspect-16/10 overflow-hidden bg-[#F0EEE8]">
                    <img
                      src={resolveMediaSrc(article.image)}
                      alt={article.title}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-3 left-3 px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#181A18]/85 text-[#FAF8F3]">
                      {article.category}
                    </span>
                    {isAdmin && (
                      <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => handleOpenEdit(article, e)}
                          title="Edit berita"
                          className="p-1.5 rounded-md bg-white/95 hover:bg-white text-[#181A18] border border-[rgba(24,26,24,0.12)] transition-colors cursor-pointer"
                        >
                          <HiPencilSquare className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteTarget(article);
                          }}
                          title="Hapus berita"
                          className="p-1.5 rounded-md bg-white/95 hover:bg-[#FEF2F2] text-[#B91C1C] border border-[rgba(24,26,24,0.12)] transition-colors cursor-pointer"
                        >
                          <HiTrash className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Body Content */}
                  <div className="p-4 sm:p-5">
                    <div className="flex items-center gap-2 text-xs text-[#666B66] tabular-nums mb-2">
                      <span className="flex items-center gap-1">
                        <HiCalendarDays className="w-3.5 h-3.5 shrink-0" />
                        {article.date}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="flex items-center gap-1">
                        <HiClock className="w-3.5 h-3.5 shrink-0" />
                        {article.readTime}
                      </span>
                    </div>

                    <h3 className="text-[15px] font-semibold text-[#181A18] group-hover:text-[#163D2B] transition-colors line-clamp-2 leading-snug">
                      {article.title}
                    </h3>

                    <p className="text-xs text-[#525652] mt-2 line-clamp-3 leading-relaxed">
                      {article.excerpt}
                    </p>
                  </div>
                </div>

                {/* Card Footer */}
                <div className="px-4 sm:px-5 pb-4 pt-3 border-t border-[rgba(24,26,24,0.06)] flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#525652] truncate">
                    {article.author}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#163D2B] shrink-0">
                    {isSelected ? 'Sedang Dibuka' : 'Baca'}
                    <HiArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </article>
            );
          })}
        </div>

        {/* Inline Reader Artikel Lengkap (muncul langsung di tempat saat diklik) */}
        {selectedArticle && (
          <div
            ref={readerRef}
            className="mt-8 bg-white rounded-2xl border border-[rgba(24,26,24,0.12)] shadow-[0_4px_16px_rgba(24,26,24,0.06)] overflow-hidden"
          >
            {/* Header Hero Image Inline */}
            <div className="relative w-full h-56 sm:h-72 overflow-hidden bg-[#181A18]">
              <img
                src={resolveMediaSrc(selectedArticle.image)}
                alt={selectedArticle.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#181A18]/90 via-[#181A18]/45 to-transparent" />

              <button
                type="button"
                onClick={() => setSelectedArticle(null)}
                aria-label="Tutup artikel"
                className="absolute top-4 right-4 w-9 h-9 rounded-lg bg-[#181A18]/75 hover:bg-[#181A18] text-[#FAF8F3] flex items-center justify-center transition-colors border border-white/15"
              >
                <HiXMark className="w-5 h-5" />
              </button>

              <div className="absolute bottom-4 left-6 right-6">
                <div className="flex items-center gap-2.5 mb-2">
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#163D2B] text-[#FAF8F3]">
                    {selectedArticle.category}
                  </span>
                  <span className="text-xs text-[#FAF8F3]/80 tabular-nums">
                    {selectedArticle.date} · {selectedArticle.readTime}
                  </span>
                </div>
                <h3 className="font-serif text-xl sm:text-2xl font-normal text-white leading-snug">
                  {selectedArticle.title}
                </h3>
              </div>
            </div>

            {/* Konten Artikel */}
            <div className="p-6 sm:p-8 space-y-6 text-[#525652] text-sm sm:text-base leading-relaxed">
              {/* Author Byline */}
              <div className="flex items-center gap-3 pb-4 border-b border-[rgba(24,26,24,0.09)]">
                <div className="w-9 h-9 rounded-lg bg-[#E5EDE8] text-[#163D2B] flex items-center justify-center font-semibold text-sm shrink-0">
                  {selectedArticle.author.charAt(0)}
                </div>
                <div>
                  <p className="font-medium text-[#181A18] text-sm">
                    {selectedArticle.author}
                  </p>
                  <p className="text-xs text-[#666B66]">
                    {selectedArticle.authorRole}
                  </p>
                </div>
              </div>

              {/* Lead Paragraph */}
              <p className="font-medium text-[#181A18] text-base leading-relaxed">
                {selectedArticle.fullContent.lead}
              </p>

              {/* Sections Breakdown */}
              <div className="space-y-4">
                {selectedArticle.fullContent.sections.map((sec, i) => (
                  <div key={i} className="space-y-1.5">
                    <h4 className="font-medium text-[#181A18] text-sm sm:text-base flex items-center gap-2">
                      <HiBookmarkSquare className="w-4 h-4 text-[#163D2B] shrink-0" />
                      <span>{sec.heading}</span>
                    </h4>
                    <p className="text-[#525652] text-sm pl-6 leading-relaxed">
                      {sec.text}
                    </p>
                  </div>
                ))}
              </div>

              {/* Coach Tip Box */}
              {selectedArticle.fullContent?.coachTip && (
                <div className="bg-[#F4F2EC] border-l-2 border-[#163D2B] p-4 rounded-r-lg">
                  <p className="text-xs font-medium text-[#163D2B] mb-1">
                    Catatan pelatih Volta
                  </p>
                  <p className="text-sm text-[#181A18] font-normal leading-relaxed">
                    &ldquo;{selectedArticle.fullContent.coachTip}&rdquo;
                  </p>
                </div>
              )}
            </div>

            {/* Bottom Footer */}
            <div className="px-6 py-4 border-t border-[rgba(24,26,24,0.09)] bg-[#F7F6F2] flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setSelectedArticle(null)}
                className="px-4 py-2 rounded-lg border border-[rgba(24,26,24,0.14)] bg-white text-[#525652] hover:bg-[#F0EEE8] text-xs font-medium transition-colors"
              >
                Tutup artikel
              </button>

              <Link
                to={selectedArticle.fullContent.actionTo}
                className="px-4 py-2 rounded-lg bg-[#163D2B] hover:bg-[#112F21] text-white text-xs sm:text-sm font-medium transition-colors flex items-center gap-2"
              >
                <span>{selectedArticle.fullContent.actionLabel}</span>
                <HiArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Modal Tambah / Edit Berita (Khusus Admin) */}
      {isAdmin && (
        <Modal
          isOpen={formModalOpen}
          onClose={() => setFormModalOpen(false)}
          title={editingId ? 'Edit Berita & Kegiatan' : 'Tambah Berita & Kegiatan'}
          size="lg"
        >
          <form onSubmit={handleSaveArticle} className="space-y-4">
            {formError && (
              <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C] font-medium">
                {formError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#181A18] mb-1">Judul Berita</label>
              <input
                type="text"
                required
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="Contoh: Volta Internal Tournament 2026"
                className="w-full px-3 py-2 rounded-lg border border-[rgba(24,26,24,0.14)] text-sm text-[#181A18] focus:outline-none focus:border-[#163D2B]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#181A18] mb-1">Kategori</label>
                <input
                  type="text"
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  placeholder="Turnamen / Tips & Teknik / Info Basecamp"
                  className="w-full px-3 py-2 rounded-lg border border-[rgba(24,26,24,0.14)] text-xs text-[#181A18] focus:outline-none focus:border-[#163D2B]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#181A18] mb-1">Tanggal</label>
                <input
                  type="text"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  placeholder="24 Okt 2026"
                  className="w-full px-3 py-2 rounded-lg border border-[rgba(24,26,24,0.14)] text-xs text-[#181A18] focus:outline-none focus:border-[#163D2B]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#181A18] mb-1">Waktu Baca</label>
                <input
                  type="text"
                  value={formData.readTime}
                  onChange={(e) => setFormData({ ...formData, readTime: e.target.value })}
                  placeholder="3 mnt baca"
                  className="w-full px-3 py-2 rounded-lg border border-[rgba(24,26,24,0.14)] text-xs text-[#181A18] focus:outline-none focus:border-[#163D2B]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#181A18] mb-1">Penulis</label>
                <input
                  type="text"
                  value={formData.author}
                  onChange={(e) => setFormData({ ...formData, author: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[rgba(24,26,24,0.14)] text-xs text-[#181A18] focus:outline-none focus:border-[#163D2B]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#181A18] mb-1">Jabatan Penulis</label>
                <input
                  type="text"
                  value={formData.authorRole}
                  onChange={(e) => setFormData({ ...formData, authorRole: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[rgba(24,26,24,0.14)] text-xs text-[#181A18] focus:outline-none focus:border-[#163D2B]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#181A18] mb-1">
                Upload Gambar Berita (JPG/PNG/WebP, maks 25MB)
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleImageFileChange}
                disabled={uploadingImage}
                className="block w-full text-xs text-[#525652] file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#163D2B] file:text-white hover:file:bg-[#112F21] cursor-pointer"
              />
              {uploadingImage && (
                <p className="text-xs text-[#163D2B] mt-1.5 font-medium">Mengunggah gambar...</p>
              )}
              {formData.image && !uploadingImage && (
                <div className="mt-2 rounded-lg overflow-hidden border border-[rgba(24,26,24,0.12)] max-h-36">
                  <img
                    src={resolveMediaSrc(formData.image)}
                    alt="Preview berita"
                    className="w-full max-h-36 object-cover"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#181A18] mb-1">Ringkasan Singkat (Kartu)</label>
              <textarea
                rows={2}
                value={formData.excerpt}
                onChange={(e) => setFormData({ ...formData, excerpt: e.target.value })}
                placeholder="Ringkasan berita yang tampil di kartu depan"
                className="w-full px-3 py-2 rounded-lg border border-[rgba(24,26,24,0.14)] text-xs text-[#181A18] focus:outline-none focus:border-[#163D2B] resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#181A18] mb-1">Paragraf Pembuka</label>
              <textarea
                rows={2}
                value={formData.lead}
                onChange={(e) => setFormData({ ...formData, lead: e.target.value })}
                placeholder="Paragraf utama saat berita dibuka"
                className="w-full px-3 py-2 rounded-lg border border-[rgba(24,26,24,0.14)] text-xs text-[#181A18] focus:outline-none focus:border-[#163D2B] resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#181A18] mb-1">
                Isi Bagian Artikel (pisahkan tiap bagian dengan baris kosong; baris pertama = subjudul)
              </label>
              <textarea
                rows={4}
                value={formData.sectionsText}
                onChange={(e) => setFormData({ ...formData, sectionsText: e.target.value })}
                placeholder={"Judul Bagian 1\nIsi penjelasan bagian 1\n\nJudul Bagian 2\nIsi penjelasan bagian 2"}
                className="w-full px-3 py-2 rounded-lg border border-[rgba(24,26,24,0.14)] text-xs text-[#181A18] focus:outline-none focus:border-[#163D2B]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#181A18] mb-1">Catatan Pelatih (Opsional)</label>
              <input
                type="text"
                value={formData.coachTip}
                onChange={(e) => setFormData({ ...formData, coachTip: e.target.value })}
                placeholder="Tips singkat dari pelatih Volta"
                className="w-full px-3 py-2 rounded-lg border border-[rgba(24,26,24,0.14)] text-xs text-[#181A18] focus:outline-none focus:border-[#163D2B]"
              />
            </div>

            <div className="pt-3 border-t border-[rgba(24,26,24,0.08)] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFormModalOpen(false)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-[#525652] hover:bg-[#F0EEE8] transition-colors"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-[#163D2B] hover:bg-[#112F21] text-white text-xs font-semibold transition-colors disabled:opacity-50"
              >
                {saving ? 'Menyimpan' : 'Simpan Berita'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal Konfirmasi Hapus Berita (Khusus Admin) */}
      {isAdmin && deleteTarget && (
        <Modal
          isOpen={Boolean(deleteTarget)}
          onClose={() => setDeleteTarget(null)}
          title="Hapus Berita & Kegiatan"
          size="sm"
        >
          <div className="space-y-4">
            <p className="text-xs text-[#525652] leading-relaxed">
              Apakah Anda yakin ingin menghapus berita <strong className="text-[#181A18]">&ldquo;{deleteTarget.title}&rdquo;</strong>?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-[#525652] hover:bg-[#F0EEE8] transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold transition-colors disabled:opacity-50"
              >
                {deleting ? 'Menghapus' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
