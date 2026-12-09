import { useState, useEffect, useRef } from 'react';
import {
  HiChevronLeft,
  HiChevronRight,
  HiCog6Tooth,
  HiPlus,
  HiPencilSquare,
  HiTrash,
  HiPhoto,
  HiVideoCamera,
  HiCalendarDays,
} from 'react-icons/hi2';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest, resolveAssetUrl } from '../../config/api';
import Modal from '../common/Modal';

const DEFAULT_GALLERY_SLIDES = [
  {
    id: 'gal-1',
    type: 'foto',
    title: 'Perlengkapan & Raket Tenis Volta',
    mediaUrl: '/images/gallery-new-1.jpg',
    eventDate: '',
    description: '',
  },
  {
    id: 'gal-2',
    type: 'foto',
    title: 'Sesi Latihan di Lapangan Tenis',
    mediaUrl: '/images/gallery-new-2.jpg',
    eventDate: '',
    description: '',
  },
  {
    id: 'gal-3',
    type: 'foto',
    title: 'Teknik Pegangan Raket & Akurasi Pukulan',
    mediaUrl: '/images/gallery-new-3.jpg',
    eventDate: '',
    description: '',
  },
];

const MAX_MEDIA_BYTES = 25 * 1024 * 1024; // 25MB

const resolveMediaSrc = (url = '') =>
  String(url).startsWith('/uploads/') ? resolveAssetUrl(url) : url;

const TYPE_META = {
  foto: { label: 'Foto', icon: HiPhoto, badgeClass: 'bg-[#163D2B] text-white' },
  video: { label: 'Video', icon: HiVideoCamera, badgeClass: 'bg-[#075985] text-white' },
  acara: { label: 'Acara', icon: HiCalendarDays, badgeClass: 'bg-[#5C412B] text-white' },
};

const getYoutubeEmbedUrl = (url = '') => {
  const str = String(url).trim();
  const match = str.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/
  );
  return match ? `https://www.youtube.com/embed/${match[1]}?rel=0` : null;
};

const isDirectVideoUrl = (url = '') =>
  /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(String(url).trim()) ||
  String(url).startsWith('data:video/');

const emptyForm = () => ({
  type: 'foto',
  title: '',
  mediaUrl: '',
  eventDate: '',
  description: '',
});

export default function VisualShowcase() {
  const { isAdmin } = useAuth();
  const [slides, setSlides] = useState(DEFAULT_GALLERY_SLIDES);
  const [currentIndex, setCurrentIndex] = useState(0);
  const timerRef = useRef(null);

  // Admin modal state
  const [manageOpen, setManageOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    let active = true;
    apiRequest('/api/gallery')
      .then((res) => {
        if (active && Array.isArray(res?.items) && res.items.length > 0) {
          setSlides(res.items);
        }
      })
      .catch(() => {
        // Fallback ke default slides
      });
    return () => {
      active = false;
    };
  }, []);

  const total = slides.length;
  const safeIndex = total > 0 ? currentIndex % total : 0;
  const activeSlide = slides[safeIndex] || DEFAULT_GALLERY_SLIDES[0];

  useEffect(() => {
    if (total <= 1 || activeSlide?.type === 'video' || manageOpen) {
      return undefined;
    }
    timerRef.current = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % total);
    }, 4500);
    return () => clearInterval(timerRef.current);
  }, [total, activeSlide?.type, manageOpen]);

  const handlePrev = () => {
    if (total === 0) return;
    setCurrentIndex((prev) => (prev - 1 + total) % total);
  };

  const handleNext = () => {
    if (total === 0) return;
    setCurrentIndex((prev) => (prev + 1) % total);
  };

  const handleOpenAdd = () => {
    setEditingId(null);
    setFormData(emptyForm());
    setFormError('');
    setShowForm(true);
  };

  const handleOpenEdit = (item) => {
    setEditingId(item.id);
    setFormData({
      type: item.type || 'foto',
      title: item.title || '',
      mediaUrl: item.mediaUrl || item.image || '',
      eventDate: item.eventDate || '',
      description: item.description || '',
    });
    setFormError('');
    setShowForm(true);
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_MEDIA_BYTES) {
      setFormError('Ukuran file maksimal 25MB.');
      e.target.value = '';
      return;
    }
    setFormError('');
    setUploadingFile(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiRequest('/api/gallery/upload', {
        method: 'POST',
        body: fd,
      });
      if (res?.url) {
        setFormData((prev) => ({ ...prev, mediaUrl: res.url }));
      }
    } catch (err) {
      setFormError(err?.message || 'Gagal mengunggah file.');
    } finally {
      setUploadingFile(false);
      e.target.value = '';
    }
  };

  const handleSaveItem = async (e) => {
    e.preventDefault();
    if (!formData.title.trim() || !formData.mediaUrl.trim()) {
      setFormError('Judul dan file media (maks 25MB) wajib diisi.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      const payload = {
        type: formData.type,
        title: formData.title.trim(),
        mediaUrl: formData.mediaUrl.trim(),
        eventDate: formData.type === 'acara' ? formData.eventDate.trim() : '',
        description: formData.description.trim(),
      };
      const res = editingId
        ? await apiRequest(`/api/gallery/${editingId}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : await apiRequest('/api/gallery', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
      if (Array.isArray(res?.items)) {
        setSlides(res.items);
        if (!editingId && res.items.length > 0) {
          setCurrentIndex(res.items.length - 1);
        }
      }
      setShowForm(false);
      setEditingId(null);
    } catch (err) {
      setFormError(err?.message || 'Gagal menyimpan item galeri.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteItem = async (item) => {
    if (slides.length <= 1) {
      setFormError('Minimal harus ada 1 item di galeri.');
      return;
    }
    try {
      const res = await apiRequest(`/api/gallery/${item.id}`, {
        method: 'DELETE',
      });
      if (Array.isArray(res?.items)) {
        setSlides(res.items);
        setCurrentIndex(0);
      }
    } catch (err) {
      setFormError(err?.message || 'Gagal menghapus item galeri.');
    }
  };

  const renderSlideMedia = (slide) => {
    const rawUrl = slide.mediaUrl || slide.image || '';
    const url = resolveMediaSrc(rawUrl);
    const ytEmbed = slide.type === 'video' ? getYoutubeEmbedUrl(rawUrl) : null;

    if (ytEmbed) {
      return (
        <iframe
          src={ytEmbed}
          title={slide.title}
          className="w-full h-full border-0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      );
    }

    if (slide.type === 'video' && isDirectVideoUrl(url)) {
      return (
        <video
          src={url}
          controls
          playsInline
          className="w-full h-full object-cover object-center bg-black"
        />
      );
    }

    return (
      <img
        src={url}
        alt={slide.title}
        className="w-full h-full object-cover object-center"
      />
    );
  };

  return (
    <section className="relative w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-14 sm:pt-4 sm:pb-16">
      {/* Header Galeri */}
      <div className="reveal flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-[#163D2B] text-xs font-medium mb-1.5">
            Suasana &amp; fasilitas lapangan
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-normal text-[#181A18] tracking-tight leading-tight">
            Galeri Lapangan &amp; Latihan Volta
          </h2>
        </div>
        <div className="flex flex-col sm:items-end gap-3">
          <p className="text-sm text-[#525652] max-w-md leading-relaxed">
            Dokumentasi foto, video latihan, serta agenda acara resmi Volta Tenis Club Medan.
          </p>
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setManageOpen(true);
                setShowForm(false);
                setFormError('');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#163D2B] hover:bg-[#112F21] text-white text-xs font-semibold transition-colors self-start sm:self-end cursor-pointer"
            >
              <HiCog6Tooth className="w-4 h-4" />
              <span>Kelola Galeri (Foto / Video / Acara)</span>
            </button>
          )}
        </div>
      </div>

      {/* Frame Utama Slider Media */}
      {total > 0 && (
        <div className="reveal relative rounded-2xl overflow-hidden border border-[rgba(24,26,24,0.09)] bg-[#181A18] select-none group h-[360px] sm:h-[460px] lg:h-[520px] shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
          {slides.map((slide, idx) => (
            <div
              key={slide.id}
              className={`absolute inset-0 transition-opacity duration-500 ${
                idx === safeIndex ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
              }`}
            >
              {renderSlideMedia(slide)}
            </div>
          ))}

          {/* Badge Tipe Media / Acara */}
          <div className="absolute top-4 left-4 z-20 flex items-center gap-2 pointer-events-none">
            <span
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                (TYPE_META[activeSlide.type] || TYPE_META.foto).badgeClass
              }`}
            >
              {(TYPE_META[activeSlide.type] || TYPE_META.foto).label}
            </span>
            {activeSlide.type === 'acara' && activeSlide.eventDate && (
              <span className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#181A18]/85 text-[#FAF8F3] border border-white/15">
                {activeSlide.eventDate}
              </span>
            )}
          </div>

          {/* Tombol Navigasi Panah Kiri */}
          {total > 1 && (
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Slide sebelumnya"
              className="absolute left-4 sm:left-6 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-lg bg-[#181A18]/80 hover:bg-[#181A18] active:scale-[0.98] text-[#FAF8F3] flex items-center justify-center transition-opacity transition-colors duration-150 border border-white/15 opacity-90 sm:opacity-0 group-hover:opacity-100"
            >
              <HiChevronLeft className="w-5 h-5" />
            </button>
          )}

          {/* Tombol Navigasi Panah Kanan */}
          {total > 1 && (
            <button
              type="button"
              onClick={handleNext}
              aria-label="Slide berikutnya"
              className="absolute right-4 sm:right-6 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-lg bg-[#181A18]/80 hover:bg-[#181A18] active:scale-[0.98] text-[#FAF8F3] flex items-center justify-center transition-opacity transition-colors duration-150 border border-white/15 opacity-90 sm:opacity-0 group-hover:opacity-100"
            >
              <HiChevronRight className="w-5 h-5" />
            </button>
          )}

          {/* Bar Bawah: Keterangan & Indikator */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 px-4 sm:px-6 pb-4 sm:pb-5 pt-10 bg-gradient-to-t from-[#181A18]/80 via-[#181A18]/30 to-transparent flex items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-medium text-[#FAF8F3] truncate">
                {activeSlide.title}
              </p>
              {activeSlide.description && (
                <p className="text-[11px] text-[#FAF8F3]/80 truncate mt-0.5">
                  {activeSlide.description}
                </p>
              )}
            </div>
            <div className="pointer-events-auto flex items-center gap-2 bg-[#181A18]/85 px-3 py-1.5 rounded-lg border border-white/15 shrink-0">
              <div className="flex items-center gap-1.5">
                {slides.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    aria-label={`Lihat slide ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-colors duration-150 ${
                      idx === safeIndex
                        ? 'w-5 bg-[#FAF8F3]'
                        : 'w-1.5 bg-white/40 hover:bg-white/70'
                    }`}
                  />
                ))}
              </div>
              <span className="text-[11px] font-mono tabular-nums text-[#FAF8F3]/80 pl-1.5 border-l border-white/15">
                {safeIndex + 1}/{total}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Modal Kelola Galeri (Khusus Admin) */}
      {isAdmin && (
        <Modal
          isOpen={manageOpen}
          onClose={() => {
            setManageOpen(false);
            setShowForm(false);
          }}
          title="Kelola Galeri Volta (Foto, Video & Acara)"
          size="lg"
        >
          <div className="space-y-4">
            {formError && (
              <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C] font-medium">
                {formError}
              </div>
            )}

            {!showForm ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-[#525652]">
                    Total {slides.length} item tampil di slider galeri Landing Page.
                  </p>
                  <button
                    type="button"
                    onClick={handleOpenAdd}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#163D2B] hover:bg-[#112F21] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <HiPlus className="w-4 h-4" />
                    <span>Tambah Item</span>
                  </button>
                </div>

                <div className="space-y-2.5 max-h-[55vh] overflow-y-auto pr-1">
                  {slides.map((item) => {
                    const meta = TYPE_META[item.type] || TYPE_META.foto;
                    return (
                      <div
                        key={item.id}
                        className="p-3 rounded-xl border border-[rgba(24,26,24,0.09)] bg-[#F7F6F2] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${meta.badgeClass}`}>
                              {meta.label}
                            </span>
                            {item.type === 'acara' && item.eventDate && (
                              <span className="text-[11px] text-[#525652]">{item.eventDate}</span>
                            )}
                          </div>
                          <p className="text-xs sm:text-sm font-semibold text-[#181A18] truncate">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-[#666B66] truncate">
                            {item.mediaUrl}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(item)}
                            className="p-2 rounded-lg bg-white border border-[rgba(24,26,24,0.12)] text-[#181A18] hover:bg-[#F0EEE8] transition-colors cursor-pointer"
                            title="Edit"
                          >
                            <HiPencilSquare className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(item)}
                            className="p-2 rounded-lg bg-white border border-[rgba(24,26,24,0.12)] text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                            title="Hapus"
                          >
                            <HiTrash className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <form onSubmit={handleSaveItem} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#181A18] mb-1.5">
                    Jenis Konten
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'foto', label: 'Foto' },
                      { id: 'video', label: 'Video' },
                      { id: 'acara', label: 'Acara' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFormData({ ...formData, type: opt.id })}
                        className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                          formData.type === opt.id
                            ? 'bg-[#163D2B] text-white border-[#163D2B]'
                            : 'bg-white text-[#525652] border-[rgba(24,26,24,0.14)] hover:bg-[#F7F6F2]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#181A18] mb-1">
                    Judul / Keterangan Utama
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder={
                      formData.type === 'video'
                        ? 'Contoh: Video Latihan Serve & Footwork'
                        : formData.type === 'acara'
                        ? 'Contoh: Volta Internal Tournament 2026'
                        : 'Contoh: Sesi Latihan di Basecamp Kosek'
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[rgba(24,26,24,0.14)] text-xs sm:text-sm text-[#181A18] focus:outline-none focus:border-[#163D2B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#181A18] mb-1">
                    {formData.type === 'video'
                      ? 'Upload File Video (MP4/WebM/MOV, maks 25MB)'
                      : 'Upload File Gambar / Poster (JPG/PNG/WebP, maks 25MB)'}
                  </label>
                  <input
                    type="file"
                    accept={
                      formData.type === 'video'
                        ? 'video/mp4,video/webm,video/quicktime,video/ogg'
                        : 'image/jpeg,image/png,image/webp,image/gif'
                    }
                    onChange={handleFileChange}
                    disabled={uploadingFile}
                    className="block w-full text-xs text-[#525652] file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#163D2B] file:text-white hover:file:bg-[#112F21] cursor-pointer"
                  />
                  {uploadingFile && (
                    <p className="text-xs text-[#163D2B] mt-1.5 font-medium">Mengunggah file...</p>
                  )}
                  {formData.mediaUrl && !uploadingFile && (
                    <div className="mt-2.5 rounded-lg overflow-hidden border border-[rgba(24,26,24,0.12)] bg-[#181A18] max-h-40 flex items-center justify-center">
                      {formData.type === 'video' ? (
                        <video
                          src={resolveMediaSrc(formData.mediaUrl)}
                          controls
                          className="w-full max-h-40 object-contain"
                        />
                      ) : (
                        <img
                          src={resolveMediaSrc(formData.mediaUrl)}
                          alt="Preview"
                          className="w-full max-h-40 object-cover"
                        />
                      )}
                    </div>
                  )}
                </div>

                {formData.type === 'acara' && (
                  <div>
                    <label className="block text-xs font-semibold text-[#181A18] mb-1">
                      Tanggal / Jadwal Acara
                    </label>
                    <input
                      type="text"
                      value={formData.eventDate}
                      onChange={(e) => setFormData({ ...formData, eventDate: e.target.value })}
                      placeholder="Contoh: 24 Okt 2026 · 08:00 WIB"
                      className="w-full px-3 py-2 rounded-lg border border-[rgba(24,26,24,0.14)] text-xs text-[#181A18] focus:outline-none focus:border-[#163D2B]"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#181A18] mb-1">
                    Deskripsi Singkat (Opsional)
                  </label>
                  <input
                    type="text"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Keterangan tambahan yang tampil di bawah slider"
                    className="w-full px-3 py-2 rounded-lg border border-[rgba(24,26,24,0.14)] text-xs text-[#181A18] focus:outline-none focus:border-[#163D2B]"
                  />
                </div>

                <div className="pt-3 border-t border-[rgba(24,26,24,0.08)] flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowForm(false);
                      setEditingId(null);
                    }}
                    className="px-4 py-2 rounded-lg text-xs font-semibold text-[#525652] hover:bg-[#F0EEE8] transition-colors"
                  >
                    Kembali
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 rounded-lg bg-[#163D2B] hover:bg-[#112F21] text-white text-xs font-semibold transition-colors disabled:opacity-50"
                  >
                    {saving ? 'Menyimpan' : 'Simpan Item'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </Modal>
      )}
    </section>
  );
}
