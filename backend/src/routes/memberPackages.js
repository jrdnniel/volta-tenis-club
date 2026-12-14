import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { fileURLToPath } from 'url';
import { query, withTransaction } from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { mapMemberPackage, parseJsonSafe, toMysqlDatetime } from '../utils/mappers.js';
import { createProofAccessUrl, verifyProofReference } from '../utils/privateProofs.js';
import { createMimeFileFilter, extensionForMime } from '../utils/uploadSecurity.js';
import { applyPaginationHeaders, parsePagination } from '../utils/pagination.js';

const router = express.Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const proofsDir = path.resolve(__dirname, '../../uploads/proofs');
fs.mkdirSync(proofsDir, { recursive: true });

const proofStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, proofsDir),
  filename: (req, file, cb) => {
    const ext = extensionForMime(file.mimetype) || '.jpg';
    const safeUid = (req.user?.uid || 'user').replace(/[^a-zA-Z0-9_-]/g, '');
    cb(null, `proof-${safeUid}-${Date.now()}${ext}`);
  },
});

const uploadProof = multer({
  storage: proofStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: createMimeFileFilter(
    ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'],
    'Format bukti pembayaran harus JPG, PNG, WebP, atau PDF (maksimal 5MB).'
  ),
});

router.post('/upload-proof', requireAuth, uploadProof.single('proof'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'File bukti transfer tidak ditemukan.' });
    }
    const proofUrl = createProofAccessUrl(`/uploads/proofs/${req.file.filename}`);
    res.json({ proofUrl, originalName: req.file.originalname });
  } catch (err) {
    next(err);
  }
});

router.get('/my', requireAuth, async (req, res, next) => {
  try {
    const { status } = req.query;
    const rows = status
      ? await query(
          'SELECT * FROM member_packages WHERE user_id = ? AND status = ? ORDER BY created_at DESC',
          [req.user.uid, status]
        )
      : await query(
          'SELECT * FROM member_packages WHERE user_id = ? ORDER BY created_at DESC',
          [req.user.uid]
        );
    let mapped = rows.map(mapMemberPackage);
    if (status === 'active') {
      mapped = mapped.filter((pkg) => (pkg.remainingSessions ?? pkg.sessionCount ?? 1) > 0);
    }
    res.json(mapped);
  } catch (err) {
    next(err);
  }
});

router.get('/', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { status } = req.query;
    const paging = parsePagination(req.query);
    const whereSql = status ? 'WHERE status = ?' : '';
    const whereParams = status ? [status] : [];

    if (paging.enabled) {
      const [countRows, rows] = await Promise.all([
        query(`SELECT COUNT(*) AS total FROM member_packages ${whereSql}`, whereParams),
        query(`SELECT * FROM member_packages ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`, [
          ...whereParams,
          paging.limit,
          paging.offset,
        ]),
      ]);
      applyPaginationHeaders(res, { ...paging, total: Number(countRows[0]?.total || 0) });
      return res.json(rows.map(mapMemberPackage));
    }

    const rows = await query(
      `SELECT * FROM member_packages ${whereSql} ORDER BY created_at DESC`,
      whereParams
    );
    res.json(rows.map(mapMemberPackage));
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const o = req.body || {};
    const id = crypto.randomUUID();
    const duesId = crypto.randomUUID();
    const paymentId = crypto.randomUUID();
    const userId = req.user.role === 'admin' && o.userId ? o.userId : req.user.uid;
    const sessionCount = Math.round((Number(o.sessionCount) || 1) * 10) / 10;
    const price = Math.max(0, Number(o.packagePrice ?? o.paidAmount ?? 0));
    const proofUrl = o.proofUrl ? verifyProofReference(o.proofUrl) : null;
    if (o.proofUrl && !proofUrl) {
      return res.status(400).json({ error: 'Bukti pembayaran tidak valid atau tautannya kedaluwarsa. Unggah ulang file.' });
    }

    const txResult = await withTransaction(async (conn) => {
      const [userRows] = await conn.execute('SELECT display_name, email, phone FROM users WHERE uid = ? LIMIT 1', [userId]);
      if (userRows.length === 0) {
        const err = new Error('Anggota tidak ditemukan.');
        err.status = 404;
        throw err;
      }
      const [catalogRows] = await conn.execute(
        'SELECT * FROM packages WHERE id = ? AND is_active = 1 LIMIT 1',
        [o.packageId || '']
      );
      if (catalogRows.length === 0 && req.user.role !== 'admin') {
        const err = new Error('Paket tidak tersedia. Muat ulang daftar paket dan coba kembali.');
        err.status = 400;
        throw err;
      }
      const catalogPackage = catalogRows[0] || null;
      const finalSessionCount = catalogPackage ? Number(catalogPackage.session_count) : sessionCount;
      const finalPrice = catalogPackage ? Number(catalogPackage.price) : price;
      const finalAllowedCourtTypes = catalogPackage
        ? parseJsonSafe(catalogPackage.allowed_court_types_json, ['basecamp', 'out_basecamp'])
        : o.allowedCourtTypes || ['basecamp', 'out_basecamp'];
      const finalPackageId = catalogPackage?.id || o.packageId || 'custom';
      const finalPackageName = catalogPackage?.name || o.packageName || 'Paket Pelatihan';
      const finalPackageCategory = catalogPackage?.category || o.packageCategory || '';
      const finalPackageType = catalogPackage?.package_type || o.packageType || '';
      const pkgStatus = 'pending_admin';
      const payStatus = 'pending_confirmation';
      const duesStatus = 'unpaid';
      const paymentVerifStatus = 'pending';
      const paymentLabelStatus = 'Menunggu Verifikasi';
      const methodLabel = o.paymentMethod || 'va_bank';

      await conn.execute(
        `INSERT INTO member_packages (
          id, user_id, user_name, user_email, user_phone,
          package_id, package_name, package_category, package_type, allowed_court_types_json,
          session_count, remaining_sessions, used_sessions, duration, court_note, court_policy,
          package_price, paid_amount, saldo_used, coach_id, coach_name, coach_email, coach_phone, coach_photo, coach_specialty,
          payment_method, payment_bank, va_number, proof_url, status, payment_status,
          purchase_date, expiry_date, paid_at, confirmed_by, confirmed_at, extra_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, NULL, NULL, ?)`,
        [
          id,
          userId,
          userRows[0].display_name || '',
          userRows[0].email || '',
          userRows[0].phone || '',
          finalPackageId,
          finalPackageName,
          finalPackageCategory,
          finalPackageType,
          JSON.stringify(finalAllowedCourtTypes),
          finalSessionCount,
          finalSessionCount,
          catalogPackage?.duration || o.duration || '',
          catalogPackage?.court_note || o.courtNote || '',
          catalogPackage?.court_policy || o.courtPolicy || '',
          finalPrice,
          finalPrice,
          o.coachId || '',
          o.coachName || '',
          o.coachEmail || '',
          o.coachPhone || '',
          o.coachPhoto || null,
          o.coachSpecialty || '',
          methodLabel,
          o.paymentBank || '',
          o.vaNumber || '',
          proofUrl || null,
          pkgStatus,
          payStatus,
          toMysqlDatetime(o.paidAt) || new Date(),
          JSON.stringify({}),
        ]
      );

      await conn.execute(
        `INSERT INTO dues (
          id, type, package_doc_id, package_id, package_name, package_category,
          session_count, remaining_sessions, duration, court_note,
          user_id, user_name, user_email, user_phone, amount, amount_paid,
          payment_method, payment_bank, va_number, proof_url, status, payment_status, year, month, paid_at, verified_by
        ) VALUES (?, 'package_dues', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL)`,
        [
          duesId,
          id,
          finalPackageId,
          finalPackageName,
          finalPackageCategory,
          finalSessionCount,
          finalSessionCount,
          catalogPackage?.duration || o.duration || '',
          catalogPackage?.court_note || o.courtNote || '',
          userId,
          userRows[0].display_name,
          userRows[0].email,
          userRows[0].phone,
          finalPrice,
          methodLabel,
          o.paymentBank || '',
          o.vaNumber || '',
          proofUrl || null,
          duesStatus,
          payStatus,
          new Date().getFullYear(),
          new Date().getMonth() + 1,
        ]
      );

      await conn.execute(
        `INSERT INTO payments (
          id, dues_id, user_id, amount, payment_method, proof_url, notes, status, verification_status, verified_by, paid_at, extra_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NOW(), ?)`,
        [
          paymentId,
          duesId,
          userId,
          finalPrice,
          methodLabel,
          proofUrl || null,
          `Pembayaran ${finalPackageName}`,
          paymentLabelStatus,
          paymentVerifStatus,
          JSON.stringify({ packageDocId: id, packageName: finalPackageName }),
        ]
      );

      await conn.execute(
        `INSERT INTO notifications (id, type, title, message, target_role, is_read, metadata_json)
         VALUES (?, 'PAYMENT_PENDING', ?, ?, 'admin', 0, ?)`,
        [
          crypto.randomUUID(),
          'Pembayaran Paket Menunggu Verifikasi',
          `${userRows[0].display_name || 'Member'} mengajukan pembelian "${finalPackageName}" (${finalPrice > 0 ? `Rp ${finalPrice.toLocaleString('id-ID')}` : 'Gratis'})${proofUrl ? ' beserta bukti transfer.' : '.'}`,
          JSON.stringify({ packageDocId: id, duesId, link: '/dashboard/dues' }),
        ]
      );

      return { id, duesId };
    });

    res.status(201).json(txResult);
  } catch (err) {
    next(err);
  }
});

router.post('/:id/reupload-proof', requireAuth, async (req, res, next) => {
  try {
    const { proofUrl: submittedProofUrl, notes = '' } = req.body || {};
    const proofUrl = verifyProofReference(submittedProofUrl);
    if (!proofUrl) {
      return res.status(400).json({ error: 'Bukti transfer tidak valid atau tautannya kedaluwarsa. Unggah ulang file.' });
    }

    await withTransaction(async (conn) => {
      const [rows] = await conn.execute('SELECT * FROM member_packages WHERE id = ? FOR UPDATE', [req.params.id]);
      if (rows.length === 0) {
        const err = new Error('Data paket tidak ditemukan.');
        err.status = 404;
        throw err;
      }
      const pkg = rows[0];
      if (req.user.role !== 'admin' && pkg.user_id !== req.user.uid) {
        const err = new Error('Akses ditolak.');
        err.status = 403;
        throw err;
      }

      await conn.execute(
        `UPDATE member_packages
         SET proof_url = ?, status = 'pending_admin', payment_status = 'pending_confirmation', reject_reason = ''
         WHERE id = ?`,
        [proofUrl, req.params.id]
      );
      await conn.execute(
        `UPDATE dues
         SET proof_url = ?, payment_status = 'pending_confirmation', reject_reason = '', notes = ?
         WHERE package_doc_id = ?`,
        [proofUrl, notes || 'Unggah ulang bukti pembayaran', req.params.id]
      );
      await conn.execute(
        `UPDATE payments p
         JOIN dues d ON p.dues_id = d.id
         SET p.proof_url = ?, p.status = 'Menunggu Verifikasi', p.verification_status = 'pending', p.notes = ?
         WHERE d.package_doc_id = ?`,
        [proofUrl, notes || 'Unggah ulang bukti transfer', req.params.id]
      );

      await conn.execute(
        `INSERT INTO notifications (id, type, title, message, target_role, is_read, metadata_json)
         VALUES (?, 'PAYMENT_REUPLOADED', ?, ?, 'admin', 0, ?)`,
        [
          crypto.randomUUID(),
          'Unggah Ulang Bukti Pembayaran',
          `${pkg.user_name || 'Member'} mengunggah ulang bukti transfer untuk paket "${pkg.package_name}". Mohon verifikasi ulang.`,
          JSON.stringify({ packageDocId: req.params.id, link: '/dashboard/dues' }),
        ]
      );
    });

    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/simulate-payment', requireAuth, async (req, res, next) => {
  try {
    if (
      process.env.NODE_ENV === 'production' ||
      String(process.env.ALLOW_SIMULATED_PAYMENTS || '').toLowerCase() !== 'true'
    ) {
      return res.status(404).json({ error: 'Fitur simulasi pembayaran tidak tersedia.' });
    }
    await withTransaction(async (conn) => {
      const [rows] = await conn.execute('SELECT * FROM member_packages WHERE id = ? FOR UPDATE', [req.params.id]);
      if (rows.length === 0) {
        const err = new Error('Data paket tidak ditemukan');
        err.status = 404;
        throw err;
      }
      const pkg = rows[0];
      if (req.user.role !== 'admin' && pkg.user_id !== req.user.uid) {
        const err = new Error('Akses ditolak.');
        err.status = 403;
        throw err;
      }

      await conn.execute(
        "UPDATE member_packages SET status = 'active', payment_status = 'paid', purchase_date = COALESCE(purchase_date, NOW()), expiry_date = COALESCE(expiry_date, DATE_ADD(NOW(), INTERVAL 1 YEAR)), confirmed_by = 'demo_simulation', confirmed_at = NOW() WHERE id = ?",
        [req.params.id]
      );
      await conn.execute(
        "UPDATE dues SET status = 'paid', payment_status = 'paid', amount_paid = amount, paid_at = NOW(), verified_by = 'demo_simulation' WHERE package_doc_id = ?",
        [req.params.id]
      );
      await conn.execute(
        `UPDATE payments p
         JOIN dues d ON p.dues_id = d.id
         SET p.status = 'Pembayaran Berhasil', p.verification_status = 'approved', p.verified_by = 'demo_simulation'
         WHERE d.package_doc_id = ?`,
        [req.params.id]
      );
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/confirm', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const pkgData = await withTransaction(async (conn) => {
      const [rows] = await conn.execute('SELECT * FROM member_packages WHERE id = ? FOR UPDATE', [req.params.id]);
      if (rows.length === 0) {
        const err = new Error('Data paket tidak ditemukan');
        err.status = 404;
        throw err;
      }
      const pkg = rows[0];
      await conn.execute(
        "UPDATE member_packages SET status = 'active', payment_status = 'paid', purchase_date = COALESCE(purchase_date, NOW()), expiry_date = COALESCE(expiry_date, DATE_ADD(NOW(), INTERVAL 1 YEAR)), confirmed_by = ?, confirmed_at = NOW() WHERE id = ?",
        [req.user.uid, req.params.id]
      );
      await conn.execute(
        "UPDATE dues SET status = 'paid', payment_status = 'paid', amount_paid = ?, paid_at = NOW(), verified_by = ? WHERE package_doc_id = ?",
        [Number(pkg.package_price || pkg.paid_amount || 0), req.user.uid, req.params.id]
      );
      await conn.execute(
        `UPDATE payments p
         JOIN dues d ON p.dues_id = d.id
         SET p.status = 'Pembayaran Berhasil', p.verification_status = 'approved', p.verified_by = ?
         WHERE d.package_doc_id = ?`,
        [req.user.uid, req.params.id]
      );
      return pkg;
    });
    res.json(mapMemberPackage(pkgData));
  } catch (err) {
    next(err);
  }
});

router.post('/:id/reject', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { reason = '' } = req.body || {};
    await withTransaction(async (conn) => {
      const [rows] = await conn.execute('SELECT * FROM member_packages WHERE id = ? FOR UPDATE', [req.params.id]);
      if (rows.length === 0) {
        const err = new Error('Data paket tidak ditemukan');
        err.status = 404;
        throw err;
      }
      const pkg = rows[0];

      await conn.execute(
        "UPDATE member_packages SET status = 'rejected', payment_status = 'rejected', saldo_used = 0, paid_amount = package_price, reject_reason = ?, rejected_by = ?, rejected_at = NOW() WHERE id = ?",
        [reason, req.user.uid, req.params.id]
      );
      await conn.execute(
        "UPDATE dues SET status = 'unpaid', payment_status = 'rejected', amount_paid = 0, reject_reason = ?, notes = ?, verified_by = ? WHERE package_doc_id = ?",
        [reason, reason, req.user.uid, req.params.id]
      );
      await conn.execute(
        `UPDATE payments p
         JOIN dues d ON p.dues_id = d.id
         SET p.status = 'Tidak Valid', p.verification_status = 'rejected', p.verified_by = ?, p.notes = ?
         WHERE d.package_doc_id = ?`,
        [req.user.uid, reason || 'Bukti pembayaran tidak valid', req.params.id]
      );

      if (pkg.user_id) {
        await conn.execute(
          `INSERT INTO notifications (id, type, title, message, target_role, user_id, is_read, metadata_json)
           VALUES (?, 'PAYMENT_REJECTED', ?, ?, 'member', ?, 0, ?)`,
          [
            crypto.randomUUID(),
            'Pembayaran Ditolak / Tidak Valid',
            `Bukti pembayaran paket "${pkg.package_name}" ditandai Tidak Valid oleh Admin${reason ? `: ${reason}` : '.'} Silakan unggah ulang bukti transfer di menu Iuran Saya.`,
            pkg.user_id,
            JSON.stringify({ packageDocId: req.params.id, link: '/dashboard/my-dues' }),
          ]
        );
      }
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/use-session', requireAuth, requireRole('admin', 'coach'), async (req, res, next) => {
  try {
    await withTransaction(async (conn) => {
      const [rows] = await conn.execute('SELECT * FROM member_packages WHERE id = ? FOR UPDATE', [req.params.id]);
      if (rows.length === 0) {
        const err = new Error('Paket tidak ditemukan.');
        err.status = 404;
        throw err;
      }
      if (rows[0].status !== 'active' || Number(rows[0].remaining_sessions) <= 0) {
        const err = new Error('Paket belum aktif atau kuota sesi sudah habis.');
        err.status = 400;
        throw err;
      }
      const current = Number(rows[0].remaining_sessions ?? rows[0].session_count ?? 1);
      const nextRem = Math.max(0, Math.round((current - 1) * 10) / 10);
      const nextStatus = nextRem <= 0 ? 'completed' : 'active';
      await conn.execute(
        'UPDATE member_packages SET remaining_sessions = ?, used_sessions = used_sessions + 1, status = ? WHERE id = ?',
        [nextRem, nextStatus, req.params.id]
      );
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/remaining-sessions', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { remainingSessions, reason = '' } = req.body || {};
    const rawNum = Number(remainingSessions);
    if (remainingSessions === undefined || Number.isNaN(rawNum) || rawNum < 0) {
      return res.status(400).json({ error: 'Sisa kuota paket tidak boleh kurang dari 0 sesi.' });
    }
    const parsedRemaining = Math.round(rawNum * 10) / 10;
    const nextStatus = parsedRemaining <= 0 ? 'completed' : 'active';

    const result = await query(
      `UPDATE member_packages
       SET remaining_sessions = ?, status = ?, last_modified_by_admin = ?, last_modified_reason = ?
       WHERE id = ?`,
      [parsedRemaining, nextStatus, req.user.uid, reason || 'Penyesuaian kuota oleh admin', req.params.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Paket tidak ditemukan' });
    }
    res.json({ success: true, remainingSessions: parsedRemaining });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/reminder', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const {
      memberUid,
      memberName = 'Member',
      packageName = 'Paket Pelatihan',
      coachName = 'Pelatih',
      remainingSessions = 1,
      totalSessions = 1,
    } = req.body || {};

    await withTransaction(async (conn) => {
      if (memberUid) {
        const notifId = crypto.randomUUID();
        const meta = {
          packageId: req.params.id,
          packageName,
          coachName,
          remainingSessions,
          totalSessions,
          link: '/dashboard/rate-card',
        };
        await conn.execute(
          `INSERT INTO notifications (id, type, title, message, target_role, user_id, is_read, metadata_json)
           VALUES (?, 'PACKAGE_EXPIRING', ?, ?, 'member', ?, 0, ?)`,
          [
            notifId,
            '⚠️ Kuota Paket Latihan Hampir Habis',
            `Halo ${memberName}, sisa kuota sesi paket "${packageName}" Anda bersama Coach ${coachName || 'Volta'} tersisa ${remainingSessions} sesi dari total ${totalSessions} sesi. Segera perpanjang atau pilih paket baru di Rate Card agar jadwal latihan Anda tidak terputus!`,
            memberUid,
            JSON.stringify(meta),
          ]
        );
      }

      await conn.execute(
        'UPDATE member_packages SET last_reminder_sent_at = NOW(), last_reminder_sent_by = ?, reminder_count = reminder_count + 1 WHERE id = ?',
        [req.user.uid, req.params.id]
      );
    });

    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

export default router;
