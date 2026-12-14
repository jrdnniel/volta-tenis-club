import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { fileURLToPath } from 'url';
import { query, withTransaction } from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { parseJsonSafe } from '../utils/mappers.js';
import { createMimeFileFilter, extensionForMime } from '../utils/uploadSecurity.js';
import { clampText, sanitizeMediaUrl } from '../utils/validation.js';

const router = express.Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const landingUploadsDir = path.resolve(__dirname, '../../uploads/landing');
fs.mkdirSync(landingUploadsDir, { recursive: true });

const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB

const landingStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, landingUploadsDir),
  filename: (_req, file, cb) => {
    const ext = extensionForMime(file.mimetype) || '.bin';
    cb(null, `media-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`);
  },
});

const uploadMedia = multer({
  storage: landingStorage,
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: createMimeFileFilter(
    [
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'image/gif',
      'video/mp4',
      'video/webm',
      'video/ogg',
      'video/quicktime',
    ],
    'Format file harus berupa gambar (JPG, PNG, WebP, GIF) atau video (MP4, WebM, MOV, OGG) maksimal 25MB.'
  ),
});

const SETTING_KEY = 'landing_gallery';

export const DEFAULT_GALLERY_ITEMS = [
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

const normalizeItem = (raw, fallbackId = null) => {
  const src = raw && typeof raw === 'object' ? raw : {};
  const validTypes = ['foto', 'video', 'acara'];
  const type = validTypes.includes(src.type) ? src.type : 'foto';
  const safeMedia = sanitizeMediaUrl(src.mediaUrl || src.image || '', { allowEmpty: true });
  return {
    id: String(src.id || fallbackId || crypto.randomUUID()),
    type,
    title: clampText(src.title || '', 255),
    mediaUrl: safeMedia ?? '',
    eventDate: clampText(src.eventDate || '', 50),
    description: clampText(src.description || '', 2000),
  };
};

const getGalleryList = async (conn = null) => {
  const rows = conn
    ? (await conn.execute('SELECT config_json FROM club_settings WHERE setting_key = ? LIMIT 1 FOR UPDATE', [SETTING_KEY]))[0]
    : await query('SELECT config_json FROM club_settings WHERE setting_key = ? LIMIT 1', [SETTING_KEY]);
  if (rows.length > 0) {
    const parsed = parseJsonSafe(rows[0].config_json, null);
    if (Array.isArray(parsed)) {
      return parsed.map((item) => normalizeItem(item));
    }
  }
  return DEFAULT_GALLERY_ITEMS.map((item) => normalizeItem(item));
};

const saveGalleryList = async (items, uid, conn = null) => {
  const sql = `INSERT INTO club_settings (setting_key, config_json, updated_by)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE config_json = VALUES(config_json), updated_by = VALUES(updated_by)`;
  const params = [SETTING_KEY, JSON.stringify(items), uid || null];
  if (conn) {
    await conn.execute(sql, params);
  } else {
    await query(sql, params);
  }
};

router.post(
  '/upload',
  requireAuth,
  requireRole('admin'),
  (req, res, _next) => {
    uploadMedia.single('file')(req, res, (err) => {
      if (err) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({ error: 'Ukuran file maksimal 25MB.' });
        }
        return res.status(400).json({ error: err.message || 'Gagal mengunggah file.' });
      }
      if (!req.file) {
        return res.status(400).json({ error: 'File gambar atau video wajib dipilih.' });
      }
      const url = `/uploads/landing/${req.file.filename}`;
      return res.json({
        url,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        size: req.file.size,
      });
    });
  }
);

router.get('/', async (_req, res, next) => {
  try {
    const items = await getGalleryList();
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const item = normalizeItem(req.body);
    if (!item.title || !item.mediaUrl) {
      return res.status(400).json({ error: 'Judul dan URL media yang valid wajib diisi.' });
    }
    const updated = await withTransaction(async (conn) => {
      const existing = await getGalleryList(conn);
      const nextList = [...existing, item];
      await saveGalleryList(nextList, req.user.uid, conn);
      return nextList;
    });
    res.status(201).json({ item, items: updated });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const targetId = String(req.params.id);
    const updatedItem = normalizeItem({ ...req.body, id: targetId }, targetId);
    if (!updatedItem.title || !updatedItem.mediaUrl) {
      return res.status(400).json({ error: 'Judul dan URL media yang valid wajib diisi.' });
    }
    const updated = await withTransaction(async (conn) => {
      const existing = await getGalleryList(conn);
      const idx = existing.findIndex((i) => String(i.id) === targetId);
      if (idx === -1) {
        const err = new Error('Item galeri tidak ditemukan.');
        err.status = 404;
        throw err;
      }
      const nextList = existing.map((i, pos) => (pos === idx ? updatedItem : i));
      await saveGalleryList(nextList, req.user.uid, conn);
      return nextList;
    });
    res.json({ item: updatedItem, items: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const targetId = String(req.params.id);
    const updated = await withTransaction(async (conn) => {
      const existing = await getGalleryList(conn);
      const nextList = existing.filter((i) => String(i.id) !== targetId);
      if (nextList.length === existing.length) {
        const err = new Error('Item galeri tidak ditemukan.');
        err.status = 404;
        throw err;
      }
      await saveGalleryList(nextList, req.user.uid, conn);
      return nextList;
    });
    res.json({ success: true, items: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
