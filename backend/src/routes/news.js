import express from 'express';
import crypto from 'crypto';
import { query, withTransaction } from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { parseJsonSafe } from '../utils/mappers.js';
import { clampText, sanitizeMediaUrl } from '../utils/validation.js';

const router = express.Router();

const SETTING_KEY = 'landing_news';

export const DEFAULT_NEWS_ARTICLES = [
  {
    id: 'news-1',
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
    id: 'news-2',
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
    id: 'news-3',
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
    id: 'news-4',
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

const DEFAULT_NEWS_IMAGE =
  'https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?auto=format&fit=crop&w=1200&q=80';

const sanitizeActionTo = (value) => {
  const raw = String(value || '').trim();
  if (!raw) return '/dashboard/booking';
  if (raw.startsWith('/') && !raw.startsWith('//')) return raw.slice(0, 255);
  return '/dashboard/booking';
};

const normalizeArticle = (raw, fallbackId = null) => {
  const src = raw && typeof raw === 'object' ? raw : {};
  const fc = src.fullContent && typeof src.fullContent === 'object' ? src.fullContent : {};
  const sections = Array.isArray(fc.sections)
    ? fc.sections
        .map((s) => ({
          heading: clampText(s?.heading || '', 255),
          text: clampText(s?.text || '', 5000),
        }))
        .filter((s) => s.heading || s.text)
    : [];

  const safeImage = sanitizeMediaUrl(src.image, { allowEmpty: true });

  return {
    id: String(src.id || fallbackId || crypto.randomUUID()),
    title: clampText(src.title || '', 255),
    category: clampText(src.category || 'Info Klub', 100),
    date: clampText(src.date || '', 50),
    readTime: clampText(src.readTime || '3 mnt baca', 50),
    image: safeImage || DEFAULT_NEWS_IMAGE,
    excerpt: clampText(src.excerpt || '', 1000),
    author: clampText(src.author || 'Tim Volta', 150),
    authorRole: clampText(src.authorRole || 'Manajemen Volta', 150),
    fullContent: {
      lead: clampText(fc.lead || src.excerpt || '', 2000),
      sections,
      coachTip: clampText(fc.coachTip || '', 1000),
      actionTo: sanitizeActionTo(fc.actionTo),
      actionLabel: clampText(fc.actionLabel || 'Pesan Sesi Latihan', 100),
    },
  };
};

const getNewsList = async (conn = null) => {
  const rows = conn
    ? (await conn.execute('SELECT config_json FROM club_settings WHERE setting_key = ? LIMIT 1 FOR UPDATE', [SETTING_KEY]))[0]
    : await query('SELECT config_json FROM club_settings WHERE setting_key = ? LIMIT 1', [SETTING_KEY]);
  if (rows.length > 0) {
    const parsed = parseJsonSafe(rows[0].config_json, null);
    if (Array.isArray(parsed)) {
      return parsed.map((a) => normalizeArticle(a));
    }
  }
  return DEFAULT_NEWS_ARTICLES.map((a) => normalizeArticle(a));
};

const saveNewsList = async (articles, uid, conn = null) => {
  const sql = `INSERT INTO club_settings (setting_key, config_json, updated_by)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE config_json = VALUES(config_json), updated_by = VALUES(updated_by)`;
  const params = [SETTING_KEY, JSON.stringify(articles), uid || null];
  if (conn) {
    await conn.execute(sql, params);
  } else {
    await query(sql, params);
  }
};

router.get('/', async (_req, res, next) => {
  try {
    const articles = await getNewsList();
    res.json({ articles });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const article = normalizeArticle(req.body);
    if (!article.title) {
      return res.status(400).json({ error: 'Judul berita wajib diisi.' });
    }
    const updated = await withTransaction(async (conn) => {
      const existing = await getNewsList(conn);
      const nextList = [article, ...existing];
      await saveNewsList(nextList, req.user.uid, conn);
      return nextList;
    });
    res.status(201).json({ article, articles: updated });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const targetId = String(req.params.id);
    const updatedArticle = normalizeArticle({ ...req.body, id: targetId }, targetId);
    if (!updatedArticle.title) {
      return res.status(400).json({ error: 'Judul berita wajib diisi.' });
    }
    const updated = await withTransaction(async (conn) => {
      const existing = await getNewsList(conn);
      const idx = existing.findIndex((a) => String(a.id) === targetId);
      if (idx === -1) {
        const err = new Error('Berita tidak ditemukan.');
        err.status = 404;
        throw err;
      }
      const nextList = existing.map((a, i) => (i === idx ? updatedArticle : a));
      await saveNewsList(nextList, req.user.uid, conn);
      return nextList;
    });
    res.json({ article: updatedArticle, articles: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const targetId = String(req.params.id);
    const updated = await withTransaction(async (conn) => {
      const existing = await getNewsList(conn);
      const nextList = existing.filter((a) => String(a.id) !== targetId);
      if (nextList.length === existing.length) {
        const err = new Error('Berita tidak ditemukan.');
        err.status = 404;
        throw err;
      }
      await saveNewsList(nextList, req.user.uid, conn);
      return nextList;
    });
    res.json({ success: true, articles: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
