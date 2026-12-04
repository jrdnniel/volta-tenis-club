import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { fileURLToPath } from 'url';
import { query, withTransaction } from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { mapMemberPackage, toMysqlDatetime } from '../utils/mappers.js';

const router = express.Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const proofsDir = path.resolve(__dirname, '../../uploads/proofs');
fs.mkdirSync(proofsDir, { recursive: true });

const proofStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, proofsDir),
  filename: (req, file, cb) => {
    const ext = (path.extname(file.originalname || '.jpg') || '.jpg').toLowerCase();
    const safeUid = (req.user?.uid || 'user').replace(/[^a-zA-Z0-9_-]/g, '');
    cb(null, `proof-${safeUid}-${Date.now()}${ext}`);
  },
});

const uploadProof = multer({
  storage: proofStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'];
    if (file.mimetype && allowedMimes.includes(file.mimetype.toLowerCase())) {
      cb(null, true);
    } else {
      cb(new Error('Format bukti pembayaran harus JPG, PNG, WebP, atau PDF (maksimal 5MB).'));
    }
  },
});

router.post('/upload-proof', requireAuth, uploadProof.single('proof'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'File bukti transfer tidak ditemukan.' });
    }
    const proofUrl = `/uploads/proofs/${req.file.filename}`;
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
    const rows = status
      ? await query('SELECT * FROM member_packages WHERE status = ? ORDER BY created_at DESC', [status])
      : await query('SELECT * FROM member_packages ORDER BY created_at DESC');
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
    const remainingSessions = Math.round((Number(o.remainingSessions ?? sessionCount)) * 10) / 10;
    const price = Math.max(0, Number(o.packagePrice ?? o.paidAmount ?? 0));
    const proofUrl = String(o.proofUrl || '').trim();

    const txResult = await withTransaction(async (conn) => {
      const [userRows] = await conn.execute('SELECT display_name, email, phone FROM users WHERE uid = ? LIMIT 1', [userId]);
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
          o.userName || userRows[0]?.display_name || req.user.display_name || '',
          o.userEmail || userRows[0]?.email || req.user.email || '',
          o.userPhone || userRows[0]?.phone || req.user.phone || '',
          o.packageId || 'custom',
          o.packageName || 'Paket Pelatihan',
          o.packageCategory || '',
          o.packageType || '',
          JSON.stringify(o.allowedCourtTypes || ['basecamp', 'out_basecamp']),
          sessionCount,
          remainingSessions,
          o.duration || '',
          o.courtNote || '',
          o.courtPolicy || '',
          price,
          price,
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
          o.packageId || 'custom',
          o.packageName || 'Paket Pelatihan',
          o.packageCategory || '',
          sessionCount,
          remainingSessions,
          o.duration || '',
          o.courtNote || '',
          userId,
          o.userName || userRows[0]?.display_name || req.user.display_name || '',
          o.userEmail || userRows[0]?.email || req.user.email || '',
          o.userPhone || userRows[0]?.phone || req.user.phone || '',
          price,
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
          price,
          methodLabel,
          proofUrl || null,
          `Pembayaran ${o.packageName || 'Paket'}`,
          paymentLabelStatus,
          paymentVerifStatus,
          JSON.stringify({ packageDocId: id, packageName: o.packageName || 'Paket Pelatihan' }),
        ]
      );

      await conn.execute(
        `INSERT INTO notifications (id, type, title, message, target_role, is_read, metadata_json)
         VALUES (?, 'PAYMENT_PENDING', ?, ?, 'admin', 0, ?)`,
        [
          crypto.randomUUID(),
          'Pembayaran Paket Menunggu Verifikasi',
          `${o.userName || req.user.display_name || 'Member'} mengajukan pembelian "${o.packageName || 'Paket Pelatihan'}" (${price > 0 ? `Rp ${price.toLocaleString('id-ID')}` : 'Gratis'})${proofUrl ? ' beserta bukti transfer.' : '.'}`,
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
    const { proofUrl, notes = '' } = req.body || {};
    if (!proofUrl) {
      return res.status(400).json({ error: 'URL bukti transfer wajib dilampirkan.' });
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

router.post('/:id/use-session', requireAuth, async (req, res, next) => {
  try {
    await withTransaction(async (conn) => {
      const [rows] = await conn.execute('SELECT * FROM member_packages WHERE id = ? FOR UPDATE', [req.params.id]);
      if (rows.length === 0) return;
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
    const parsedRemaining = Math.max(0, Math.round((Number(remainingSessions) || 0) * 10) / 10);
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
