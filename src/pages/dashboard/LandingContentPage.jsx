import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  HiPhoto,
  HiNewspaper,
  HiPlus,
  HiPencilSquare,
  HiTrash,
  HiArrowTopRightOnSquare,
  HiCheckCircle,
  HiExclamationTriangle,
} from 'react-icons/hi2';
import { apiRequest, resolveAssetUrl } from '../../config/api';
import { useDialog } from '../../contexts/DialogContext';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import Spinner from '../../components/common/Spinner';

const MAX_MEDIA_BYTES = 25 * 1024 * 1024; // 25MB

const resolveMediaSrc = (url = '') =>
  String(url).startsWith('/uploads/') ? resolveAssetUrl(url) : url;

const TYPE_META = {
  foto: { label: 'Foto', badgeClass: 'bg-[#163D2B] text-white' },
  video: { label: 'Video', badgeClass: 'bg-[#075985] text-white' },
  acara: { label: 'Acara', badgeClass: 'bg-[#5C412B] text-white' },
};

const emptyGalleryForm = () => ({
  type: 'foto',
  title: '',
  mediaUrl: '',
  eventDate: '',
  description: '',
});

const emptyNewsForm = () => ({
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

export default function LandingContentPage() {
  const { showConfirm } = useDialog();
  const [activeTab, setActiveTab] = useState('gallery');
  const [galleryItems, setGalleryItems] = useState([]);
  const [newsItems, setNewsItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  // Gallery modal state
  const [galleryModalOpen, setGalleryModalOpen] = useState(false);
  const [editingGalleryId, setEditingGalleryId] = useState(null);
  const [galleryForm, setGalleryForm] = useState(emptyGalleryForm);
  const [uploadingGalleryFile, setUploadingGalleryFile] = useState(false);
  const [savingGallery, setSavingGallery] = useState(false);

  // News modal state
  const [newsModalOpen, setNewsModalOpen] = useState(false);
  const [editingNewsId, setEditingNewsId] = useState(null);
  const [newsForm, setNewsForm] = useState(emptyNewsForm);
  const [uploadingNewsFile, setUploadingNewsFile] = useState(false);
  const [savingNews, setSavingNews] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([apiRequest('/api/gallery'), apiRequest('/api/news')])
      .then(([galRes, newsRes]) => {
        if (!active) return;
        setGalleryItems(Array.isArray(galRes?.items) ? galRes.items : []);
        setNewsItems(Array.isArray(newsRes?.articles) ? newsRes.articles : []);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Gagal memuat konten landing page.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const showSuccess = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3500);
  };

  // Gallery handlers
  const handleOpenAddGallery = () => {
    setEditingGalleryId(null);
    setGalleryForm(emptyGalleryForm());
    setGalleryModalOpen(true);
  };

  const handleOpenEditGallery = (item) => {
    setEditingGalleryId(item.id);
    setGalleryForm({
      type: item.type || 'foto',
      title: item.title || '',
      mediaUrl: item.mediaUrl || item.image || '',
      eventDate: item.eventDate || '',
      description: item.description || '',
    });
    setGalleryModalOpen(true);
  };

  const uploadLandingFile = async (file) => {
    if (!file) return null;
    if (file.size > MAX_MEDIA_BYTES) {
      throw new Error('Ukuran file maksimal 25MB.');
    }
    const fd = new FormData();
    fd.append('file', file);
    const res = await apiRequest('/api/gallery/upload', {
      method: 'POST',
      body: fd,
    });
    return res?.url || '';
  };

  const handleGalleryFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploadingGalleryFile(true);
    try {
      const url = await uploadLandingFile(file);
      if (url) {
        setGalleryForm((prev) => ({ ...prev, mediaUrl: url }));
      }
    } catch (err) {
      setError(err?.message || 'Gagal mengunggah file galeri.');
    } finally {
      setUploadingGalleryFile(false);
      e.target.value = '';
    }
  };

  const handleNewsFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploadingNewsFile(true);
    try {
      const url = await uploadLandingFile(file);
      if (url) {
        setNewsForm((prev) => ({ ...prev, image: url }));
      }
    } catch (err) {
      setError(err?.message || 'Gagal mengunggah gambar berita.');
    } finally {
      setUploadingNewsFile(false);
      e.target.value = '';
    }
  };

  const handleSaveGallery = async (e) => {
    e.preventDefault();
    if (!galleryForm.title.trim() || !galleryForm.mediaUrl.trim()) {
      setError('Judul dan file media galeri (maks 25MB) wajib diisi.');
      return;
    }
    setSavingGallery(true);
    setError('');
    try {
      const payload = {
        type: galleryForm.type,
        title: galleryForm.title.trim(),
        mediaUrl: galleryForm.mediaUrl.trim(),
        eventDate: galleryForm.type === 'acara' ? galleryForm.eventDate.trim() : '',
        description: galleryForm.description.trim(),
      };
      const res = editingGalleryId
        ? await apiRequest(`/api/gallery/${editingGalleryId}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : await apiRequest('/api/gallery', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
      if (Array.isArray(res?.items)) setGalleryItems(res.items);
      setGalleryModalOpen(false);
      showSuccess(editingGalleryId ? 'Item galeri berhasil diperbarui.' : 'Item galeri berhasil ditambahkan.');
    } catch (err) {
      setError(err?.message || 'Gagal menyimpan item galeri.');
    } finally {
      setSavingGallery(false);
    }
  };

  const handleDeleteGallery = async (item) => {
    if (galleryItems.length <= 1) {
      setError('Minimal harus ada 1 item di galeri.');
      return;
    }
    const confirmed = await showConfirm(`Hapus item galeri "${item.title}"?`, {
      title: 'Hapus Item Galeri',
      confirmText: 'Ya, Hapus',
      variant: 'danger',
    });
    if (!confirmed) return;
    setError('');
    try {
      const res = await apiRequest(`/api/gallery/${item.id}`, { method: 'DELETE' });
      if (Array.isArray(res?.items)) setGalleryItems(res.items);
      showSuccess('Item galeri berhasil dihapus.');
    } catch (err) {
      setError(err?.message || 'Gagal menghapus item galeri.');
    }
  };

  // News handlers
  const handleOpenAddNews = () => {
    setEditingNewsId(null);
    setNewsForm(emptyNewsForm());
    setNewsModalOpen(true);
  };

  const handleOpenEditNews = (article) => {
    setEditingNewsId(article.id);
    setNewsForm({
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
    setNewsModalOpen(true);
  };

  const handleSaveNews = async (e) => {
    e.preventDefault();
    if (!newsForm.title.trim()) {
      setError('Judul berita wajib diisi.');
      return;
    }
    setSavingNews(true);
    setError('');
    try {
      const payload = {
        title: newsForm.title.trim(),
        category: newsForm.category.trim() || 'Info Klub',
        date: newsForm.date.trim() || '-',
        readTime: newsForm.readTime.trim() || '3 mnt baca',
        image: newsForm.image.trim(),
        excerpt: newsForm.excerpt.trim() || newsForm.lead.trim(),
        author: newsForm.author.trim() || 'Tim Volta',
        authorRole: newsForm.authorRole.trim() || 'Manajemen Volta',
        fullContent: {
          lead: newsForm.lead.trim() || newsForm.excerpt.trim(),
          sections: parseSectionsText(newsForm.sectionsText),
          coachTip: newsForm.coachTip.trim(),
          actionTo: '/dashboard/booking',
          actionLabel: 'Pesan Sesi Latihan',
        },
      };
      const res = editingNewsId
        ? await apiRequest(`/api/news/${editingNewsId}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : await apiRequest('/api/news', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
      if (Array.isArray(res?.articles)) setNewsItems(res.articles);
      setNewsModalOpen(false);
      showSuccess(editingNewsId ? 'Berita berhasil diperbarui.' : 'Berita berhasil ditambahkan.');
    } catch (err) {
      setError(err?.message || 'Gagal menyimpan berita.');
    } finally {
      setSavingNews(false);
    }
  };

  const handleDeleteNews = async (article) => {
    const confirmed = await showConfirm(`Hapus berita "${article.title}"?`, {
      title: 'Hapus Berita',
      confirmText: 'Ya, Hapus',
      variant: 'danger',
    });
    if (!confirmed) return;
    setError('');
    try {
      const res = await apiRequest(`/api/news/${article.id}`, { method: 'DELETE' });
      if (Array.isArray(res?.articles)) setNewsItems(res.articles);
      showSuccess('Berita berhasil dihapus.');
    } catch (err) {
      setError(err?.message || 'Gagal menghapus berita.');
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
        <Spinner size="lg" />
        <p className="text-sm font-medium text-[#525652]">Memuat konten landing page...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-[rgba(24,26,24,0.09)] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-normal text-[#181A18] tracking-tight">
            Konten Landing Page
          </h1>
          <p className="text-sm text-[#525652] mt-1 max-w-2xl leading-relaxed">
            Kelola konten Galeri (Foto, Video, Acara) serta Berita &amp; Kegiatan yang tampil di halaman depan website.
          </p>
        </div>

        <Link
          to="/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[rgba(24,26,24,0.14)] bg-white hover:bg-[#F7F6F2] text-xs font-medium text-[#181A18] transition-colors self-start sm:self-auto"
        >
          <span>Lihat Landing Page</span>
          <HiArrowTopRightOnSquare className="w-3.5 h-3.5" />
        </Link>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-medium flex items-center gap-2">
          <HiExclamationTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div className="p-3.5 rounded-xl bg-[#EEF4F0] border border-[#BDD3C5] text-[#163D2B] text-xs font-medium flex items-center gap-2">
          <HiCheckCircle className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-[#F0EEE8] border border-[rgba(24,26,24,0.09)]">
          <button
            type="button"
            onClick={() => setActiveTab('gallery')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'gallery'
                ? 'bg-[#163D2B] text-white'
                : 'text-[#525652] hover:text-[#181A18]'
            }`}
          >
            <HiPhoto className="w-4 h-4" />
            <span>Galeri ({galleryItems.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('news')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'news'
                ? 'bg-[#163D2B] text-white'
                : 'text-[#525652] hover:text-[#181A18]'
            }`}
          >
            <HiNewspaper className="w-4 h-4" />
            <span>Berita &amp; Kegiatan ({newsItems.length})</span>
          </button>
        </div>

        <Button
          size="sm"
          icon={HiPlus}
          onClick={activeTab === 'gallery' ? handleOpenAddGallery : handleOpenAddNews}
        >
          {activeTab === 'gallery' ? 'Tambah Item Galeri' : 'Tambah Berita'}
        </Button>
      </div>

      {/* Tab 1: Galeri */}
      {activeTab === 'gallery' && (
        <Card>
          <div className="space-y-3">
            {galleryItems.length === 0 ? (
              <p className="text-xs text-[#666B66] py-8 text-center">Belum ada item galeri.</p>
            ) : (
              galleryItems.map((item) => {
                const meta = TYPE_META[item.type] || TYPE_META.foto;
                return (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl border border-[rgba(24,26,24,0.09)] bg-[#F7F6F2] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${meta.badgeClass}`}>
                          {meta.label}
                        </span>
                        {item.type === 'acara' && item.eventDate && (
                          <span className="text-xs text-[#525652]">{item.eventDate}</span>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-[#181A18] truncate">{item.title}</p>
                      {item.description && (
                        <p className="text-xs text-[#525652] truncate">{item.description}</p>
                      )}
                      <p className="text-[11px] text-[#666B66] truncate">{item.mediaUrl}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenEditGallery(item)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[rgba(24,26,24,0.12)] text-xs font-medium text-[#181A18] hover:bg-[#F0EEE8] transition-colors cursor-pointer"
                      >
                        <HiPencilSquare className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteGallery(item)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[rgba(24,26,24,0.12)] text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                      >
                        <HiTrash className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Card>
      )}

      {/* Tab 2: Berita & Kegiatan */}
      {activeTab === 'news' && (
        <Card>
          <div className="space-y-3">
            {newsItems.length === 0 ? (
              <p className="text-xs text-[#666B66] py-8 text-center">Belum ada berita atau kegiatan.</p>
            ) : (
              newsItems.map((article) => (
                <div
                  key={article.id}
                  className="p-3.5 rounded-xl border border-[rgba(24,26,24,0.09)] bg-[#F7F6F2] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-[#163D2B] text-white">
                        {article.category}
                      </span>
                      <span className="text-xs text-[#525652]">
                        {article.date} · {article.readTime}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-[#181A18] truncate">{article.title}</p>
                    <p className="text-xs text-[#525652] line-clamp-1">{article.excerpt}</p>
                    <p className="text-[11px] text-[#666B66]">Oleh: {article.author}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenEditNews(article)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[rgba(24,26,24,0.12)] text-xs font-medium text-[#181A18] hover:bg-[#F0EEE8] transition-colors cursor-pointer"
                    >
                      <HiPencilSquare className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteNews(article)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[rgba(24,26,24,0.12)] text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                    >
                      <HiTrash className="w-3.5 h-3.5" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      )}

      {/* Modal Tambah / Edit Galeri */}
      <Modal
        isOpen={galleryModalOpen}
        onClose={() => setGalleryModalOpen(false)}
        title={editingGalleryId ? 'Edit Item Galeri' : 'Tambah Item Galeri (Foto / Video / Acara)'}
        size="lg"
      >
        <form onSubmit={handleSaveGallery} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#181A18] mb-1.5">Jenis Konten</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'foto', label: 'Foto' },
                { id: 'video', label: 'Video' },
                { id: 'acara', label: 'Acara' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setGalleryForm({ ...galleryForm, type: opt.id })}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    galleryForm.type === opt.id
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
            <label className="block text-xs font-semibold text-[#181A18] mb-1">Judul / Keterangan Utama</label>
            <input
              type="text"
              required
              value={galleryForm.title}
              onChange={(e) => setGalleryForm({ ...galleryForm, title: e.target.value })}
              placeholder="Contoh: Sesi Latihan di Basecamp Kosek"
              className="w-full px-3 py-2 rounded-lg border border-[rgba(24,26,24,0.14)] text-xs sm:text-sm text-[#181A18] focus:outline-none focus:border-[#163D2B]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#181A18] mb-1">
              {galleryForm.type === 'video'
                ? 'Upload File Video (MP4/WebM/MOV, maks 25MB)'
                : 'Upload File Gambar / Poster (JPG/PNG/WebP, maks 25MB)'}
            </label>
            <input
              type="file"
              accept={
                galleryForm.type === 'video'
                  ? 'video/mp4,video/webm,video/quicktime,video/ogg'
                  : 'image/jpeg,image/png,image/webp,image/gif'
              }
              onChange={handleGalleryFileChange}
              disabled={uploadingGalleryFile}
              className="block w-full text-xs text-[#525652] file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#163D2B] file:text-white hover:file:bg-[#112F21] cursor-pointer"
            />
            {uploadingGalleryFile && (
              <p className="text-xs text-[#163D2B] mt-1.5 font-medium">Mengunggah file...</p>
            )}
            {galleryForm.mediaUrl && !uploadingGalleryFile && (
              <div className="mt-2.5 rounded-lg overflow-hidden border border-[rgba(24,26,24,0.12)] bg-[#181A18] max-h-44 flex items-center justify-center">
                {galleryForm.type === 'video' ? (
                  <video
                    src={resolveMediaSrc(galleryForm.mediaUrl)}
                    controls
                    className="w-full max-h-44 object-contain"
                  />
                ) : (
                  <img
                    src={resolveMediaSrc(galleryForm.mediaUrl)}
                    alt="Preview"
                    className="w-full max-h-44 object-cover"
                  />
                )}
              </div>
            )}
          </div>

          {galleryForm.type === 'acara' && (
            <div>
              <label className="block text-xs font-semibold text-[#181A18] mb-1">Tanggal / Jadwal Acara</label>
              <input
                type="text"
                value={galleryForm.eventDate}
                onChange={(e) => setGalleryForm({ ...galleryForm, eventDate: e.target.value })}
                placeholder="Contoh: 24 Okt 2026 · 08:00 WIB"
                className="w-full px-3 py-2 rounded-lg border border-[rgba(24,26,24,0.14)] text-xs text-[#181A18] focus:outline-none focus:border-[#163D2B]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#181A18] mb-1">Deskripsi Singkat (Opsional)</label>
            <input
              type="text"
              value={galleryForm.description}
              onChange={(e) => setGalleryForm({ ...galleryForm, description: e.target.value })}
              placeholder="Keterangan tambahan yang tampil di bawah slider"
              className="w-full px-3 py-2 rounded-lg border border-[rgba(24,26,24,0.14)] text-xs text-[#181A18] focus:outline-none focus:border-[#163D2B]"
            />
          </div>

          <div className="pt-3 border-t border-[rgba(24,26,24,0.08)] flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setGalleryModalOpen(false)}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-[#525652] hover:bg-[#F0EEE8]"
            >
              Batal
            </button>
            <Button type="submit" size="sm" loading={savingGallery}>
              Simpan Item
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Tambah / Edit Berita */}
      <Modal
        isOpen={newsModalOpen}
        onClose={() => setNewsModalOpen(false)}
        title={editingNewsId ? 'Edit Berita & Kegiatan' : 'Tambah Berita & Kegiatan'}
        size="lg"
      >
        <form onSubmit={handleSaveNews} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#181A18] mb-1">Judul Berita</label>
            <input
              type="text"
              required
              value={newsForm.title}
              onChange={(e) => setNewsForm({ ...newsForm, title: e.target.value })}
              placeholder="Contoh: Volta Internal Tournament 2026"
              className="w-full px-3 py-2 rounded-lg border border-[rgba(24,26,24,0.14)] text-sm text-[#181A18] focus:outline-none focus:border-[#163D2B]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#181A18] mb-1">Kategori</label>
              <input
                type="text"
                value={newsForm.category}
                onChange={(e) => setNewsForm({ ...newsForm, category: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[rgba(24,26,24,0.14)] text-xs text-[#181A18] focus:outline-none focus:border-[#163D2B]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#181A18] mb-1">Tanggal</label>
              <input
                type="text"
                value={newsForm.date}
                onChange={(e) => setNewsForm({ ...newsForm, date: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[rgba(24,26,24,0.14)] text-xs text-[#181A18] focus:outline-none focus:border-[#163D2B]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#181A18] mb-1">Waktu Baca</label>
              <input
                type="text"
                value={newsForm.readTime}
                onChange={(e) => setNewsForm({ ...newsForm, readTime: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[rgba(24,26,24,0.14)] text-xs text-[#181A18] focus:outline-none focus:border-[#163D2B]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#181A18] mb-1">Penulis</label>
              <input
                type="text"
                value={newsForm.author}
                onChange={(e) => setNewsForm({ ...newsForm, author: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[rgba(24,26,24,0.14)] text-xs text-[#181A18] focus:outline-none focus:border-[#163D2B]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#181A18] mb-1">Jabatan Penulis</label>
              <input
                type="text"
                value={newsForm.authorRole}
                onChange={(e) => setNewsForm({ ...newsForm, authorRole: e.target.value })}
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
              onChange={handleNewsFileChange}
              disabled={uploadingNewsFile}
              className="block w-full text-xs text-[#525652] file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#163D2B] file:text-white hover:file:bg-[#112F21] cursor-pointer"
            />
            {uploadingNewsFile && (
              <p className="text-xs text-[#163D2B] mt-1.5 font-medium">Mengunggah gambar...</p>
            )}
            {newsForm.image && !uploadingNewsFile && (
              <div className="mt-2.5 rounded-lg overflow-hidden border border-[rgba(24,26,24,0.12)] max-h-40">
                <img
                  src={resolveMediaSrc(newsForm.image)}
                  alt="Preview berita"
                  className="w-full max-h-40 object-cover"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#181A18] mb-1">Ringkasan Singkat</label>
            <textarea
              rows={2}
              value={newsForm.excerpt}
              onChange={(e) => setNewsForm({ ...newsForm, excerpt: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[rgba(24,26,24,0.14)] text-xs text-[#181A18] focus:outline-none focus:border-[#163D2B] resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#181A18] mb-1">Paragraf Pembuka</label>
            <textarea
              rows={2}
              value={newsForm.lead}
              onChange={(e) => setNewsForm({ ...newsForm, lead: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[rgba(24,26,24,0.14)] text-xs text-[#181A18] focus:outline-none focus:border-[#163D2B] resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#181A18] mb-1">
              Isi Bagian Artikel (pisahkan tiap bagian dengan baris kosong; baris pertama = subjudul)
            </label>
            <textarea
              rows={4}
              value={newsForm.sectionsText}
              onChange={(e) => setNewsForm({ ...newsForm, sectionsText: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[rgba(24,26,24,0.14)] text-xs text-[#181A18] focus:outline-none focus:border-[#163D2B]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#181A18] mb-1">Catatan Pelatih (Opsional)</label>
            <input
              type="text"
              value={newsForm.coachTip}
              onChange={(e) => setNewsForm({ ...newsForm, coachTip: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[rgba(24,26,24,0.14)] text-xs text-[#181A18] focus:outline-none focus:border-[#163D2B]"
            />
          </div>

          <div className="pt-3 border-t border-[rgba(24,26,24,0.08)] flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setNewsModalOpen(false)}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-[#525652] hover:bg-[#F0EEE8]"
            >
              Batal
            </button>
            <Button type="submit" size="sm" loading={savingNews}>
              Simpan Berita
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
