import express from 'express';
import crypto from 'crypto';
import { query, withTransaction } from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { mapDues, mapMemberPackage, mapPayment } from '../utils/mappers.js';

const router = express.Router();

router.get('/my', requireAuth, async (req, res, next) => {
  try {
    const [duesRows, pkgRows] = await Promise.all([
      query('SELECT * FROM dues WHERE user_id = ? ORDER BY created_at DESC', [req.user.uid]),
      query('SELECT * FROM member_packages WHERE user_id = ? ORDER BY created_at DESC', [req.user.uid]),
    ]);
    res.json({
      dues: duesRows.map(mapDues),
      memberPackages: pkgRows.map(mapMemberPackage),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/admin/all', requireAuth, requireRole('admin'), async (_req, res, next) => {
  try {
    const [duesRows, pkgRows] = await Promise.all([
      query('SELECT * FROM dues ORDER BY created_at DESC'),
      query('SELECT * FROM member_packages ORDER BY created_at DESC'),
    ]);
    res.json({
      dues: duesRows.map(mapDues),
      memberPackages: pkgRows.map(mapMemberPackage),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { status, statuses, year, month } = req.query;
    if (statuses) {
      const arr = String(statuses).split(',').map((s) => s.trim()).filter(Boolean);
      const placeholders = arr.map(() => '?').join(',');
      const rows = await query(`SELECT * FROM dues WHERE status IN (${placeholders}) ORDER BY created_at DESC`, arr);
      return res.json(rows.map(mapDues));
    }
    if (status) {
      const rows = await query('SELECT * FROM dues WHERE status = ? ORDER BY created_at DESC', [status]);
      return res.json(rows.map(mapDues));
    }
    if (year && month) {
      const rows = await query('SELECT * FROM dues WHERE year = ? AND month = ? ORDER BY created_at DESC', [
        Number(year),
        Number(month),
      ]);
      return res.json(rows.map(mapDues));
    }
    const rows = await query('SELECT * FROM dues ORDER BY created_at DESC');
    res.json(rows.map(mapDues));
  } catch (err) {
    next(err);
  }
});

router.post('/confirm', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { item } = req.body || {};
    if (!item) return res.status(400).json({ error: 'Data tagihan tidak valid.' });

    const pkgId = item.packageDocId || (item.source === 'member_packages' ? item.id : null);
    const duesId = item.duesDocId || (item.source === 'dues' ? item.id : null);

    await withTransaction(async (conn) => {
      if (pkgId) {
        await conn.execute(
          "UPDATE member_packages SET status = 'active', payment_status = 'paid', purchase_date = COALESCE(purchase_date, NOW()), expiry_date = COALESCE(expiry_date, DATE_ADD(NOW(), INTERVAL 1 YEAR)), confirmed_by = ?, confirmed_at = NOW() WHERE id = ?",
          [req.user.uid, pkgId]
        );
      }

      if (duesId) {
        await conn.execute(
          "UPDATE dues SET status = 'paid', payment_status = 'paid', amount_paid = ?, paid_at = NOW(), verified_by = ? WHERE id = ?",
          [Number(item.amount) || 0, req.user.uid, duesId]
        );
        await conn.execute(
          "UPDATE payments SET status = 'Pembayaran Berhasil', verification_status = 'approved', verified_by = ? WHERE dues_id = ?",
          [req.user.uid, duesId]
        );
      } else if (pkgId) {
        const [existingDues] = await conn.execute('SELECT id FROM dues WHERE package_doc_id = ? LIMIT 1', [pkgId]);
        if (existingDues.length > 0) {
          await conn.execute(
            "UPDATE dues SET status = 'paid', payment_status = 'paid', amount_paid = ?, paid_at = NOW(), verified_by = ? WHERE id = ?",
            [Number(item.amount) || 0, req.user.uid, existingDues[0].id]
          );
          await conn.execute(
            "UPDATE payments SET status = 'Pembayaran Berhasil', verification_status = 'approved', verified_by = ? WHERE dues_id = ?",
            [req.user.uid, existingDues[0].id]
          );
        } else {
          const newDuesId = crypto.randomUUID();
          await conn.execute(
            `INSERT INTO dues (
              id, type, package_doc_id, package_name, package_category, session_count, remaining_sessions,
              user_id, user_name, user_email, user_phone, amount, amount_paid, payment_method, status, payment_status, paid_at, verified_by
            ) VALUES (?, 'package_dues', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'paid', 'paid', NOW(), ?)`,
            [
              newDuesId,
              pkgId,
              item.packageName || 'Paket Pelatihan Volta',
              item.packageCategory || '',
              Number(item.sessionCount) || 1,
              Number(item.sessionCount) || 1,
              item.userId,
              item.userName || 'Member Volta',
              item.userEmail || '',
              item.userPhone || '',
              Number(item.amount) || 0,
              Number(item.amount) || 0,
              item.paymentMethod || 'va_bank',
              req.user.uid,
            ]
          );
        }
      }

      if (item.userId) {
        const notifId = crypto.randomUUID();
        await conn.execute(
          `INSERT INTO notifications (id, type, title, message, target_role, user_id, is_read, metadata_json)
           VALUES (?, 'package_confirmed', ?, ?, 'member', ?, 0, ?)`,
          [
            notifId,
            'Pembayaran Dikonfirmasi Lunas!',
            `Pembayaran ${item.packageName || 'paket latihan'} Anda telah diverifikasi dan dinyatakan Pembayaran Berhasil oleh Admin. Sesi latihan Anda kini telah aktif!`,
            item.userId,
            JSON.stringify({ link: '/dashboard/booking' }),
          ]
        );
      }
    });

    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.post('/reject', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { item, reason = '' } = req.body || {};
    if (!item) return res.status(400).json({ error: 'Data tagihan tidak valid.' });

    const pkgId = item.packageDocId || (item.source === 'member_packages' ? item.id : null);
    const duesId = item.duesDocId || (item.source === 'dues' ? item.id : null);

    await withTransaction(async (conn) => {
      let targetUserId = item.userId || null;

      if (pkgId) {
        const [pkgRows] = await conn.execute('SELECT user_id FROM member_packages WHERE id = ? FOR UPDATE', [pkgId]);
        if (pkgRows.length > 0) {
          targetUserId = targetUserId || pkgRows[0].user_id;
        }
        await conn.execute(
          "UPDATE member_packages SET status = 'rejected', payment_status = 'rejected', saldo_used = 0, paid_amount = package_price, reject_reason = ?, rejected_by = ?, rejected_at = NOW() WHERE id = ?",
          [reason, req.user.uid, pkgId]
        );
      }

      if (duesId) {
        await conn.execute(
          "UPDATE dues SET status = 'unpaid', payment_status = 'rejected', amount_paid = 0, reject_reason = ?, notes = ?, verified_by = ? WHERE id = ?",
          [reason, reason, req.user.uid, duesId]
        );
        await conn.execute(
          "UPDATE payments SET status = 'Tidak Valid', verification_status = 'rejected', verified_by = ?, notes = ? WHERE dues_id = ?",
          [req.user.uid, reason || 'Tidak Valid', duesId]
        );
      } else if (pkgId) {
        await conn.execute(
          "UPDATE dues SET status = 'unpaid', payment_status = 'rejected', amount_paid = 0, reject_reason = ?, notes = ?, verified_by = ? WHERE package_doc_id = ?",
          [reason, reason, req.user.uid, pkgId]
        );
        await conn.execute(
          `UPDATE payments p JOIN dues d ON p.dues_id = d.id
           SET p.status = 'Tidak Valid', p.verification_status = 'rejected', p.verified_by = ?, p.notes = ?
           WHERE d.package_doc_id = ?`,
          [req.user.uid, reason || 'Tidak Valid', pkgId]
        );
      }

      if (targetUserId) {
        await conn.execute(
          `INSERT INTO notifications (id, type, title, message, target_role, user_id, is_read, metadata_json)
           VALUES (?, 'PAYMENT_REJECTED', ?, ?, 'member', ?, 0, ?)`,
          [
            crypto.randomUUID(),
            'Pembayaran Dinyatakan Tidak Valid',
            `Pembayaran ${item.packageName || 'tagihan iuran'} ditandai Tidak Valid oleh Admin${reason ? `: ${reason}` : '.'} Silakan unggah ulang bukti transfer di halaman Iuran Saya.`,
            targetUserId,
            JSON.stringify({ duesId, packageDocId: pkgId, link: '/dashboard/my-dues' }),
          ]
        );
      }
    });

    res.json({ success: true });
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
      const [rows] = await conn.execute('SELECT * FROM dues WHERE id = ? FOR UPDATE', [req.params.id]);
      if (rows.length === 0) {
        const err = new Error('Tagihan tidak ditemukan.');
        err.status = 404;
        throw err;
      }
      const d = rows[0];
      if (req.user.role !== 'admin' && d.user_id !== req.user.uid) {
        const err = new Error('Akses ditolak.');
        err.status = 403;
        throw err;
      }

      await conn.execute(
        "UPDATE dues SET proof_url = ?, payment_status = 'pending_confirmation', reject_reason = '', notes = ? WHERE id = ?",
        [proofUrl, notes || 'Bukti transfer diunggah ulang', req.params.id]
      );
      if (d.package_doc_id) {
        await conn.execute(
          "UPDATE member_packages SET proof_url = ?, status = 'pending_admin', payment_status = 'pending_confirmation', reject_reason = '' WHERE id = ?",
          [proofUrl, d.package_doc_id]
        );
      }
      await conn.execute(
        "UPDATE payments SET proof_url = ?, status = 'Menunggu Verifikasi', verification_status = 'pending', notes = ? WHERE dues_id = ?",
        [proofUrl, notes || 'Unggah ulang bukti pembayaran', req.params.id]
      );

      await conn.execute(
        `INSERT INTO notifications (id, type, title, message, target_role, is_read, metadata_json)
         VALUES (?, 'PAYMENT_REUPLOADED', ?, ?, 'admin', 0, ?)`,
        [
          crypto.randomUUID(),
          'Unggah Ulang Bukti Pembayaran',
          `${d.user_name || 'Member'} mengunggah ulang bukti transfer untuk ${d.package_name || 'iuran'}.`,
          JSON.stringify({ duesId: d.id, link: '/dashboard/dues' }),
        ]
      );
    });

    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.post('/generate', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { year, month, amount, members = [] } = req.body || {};
    const results = [];

    for (const member of members) {
      const duesId = `${member.uid}_${year}_${String(month).padStart(2, '0')}`;
      const existing = await query('SELECT id FROM dues WHERE id = ? LIMIT 1', [duesId]);
      if (existing.length === 0) {
        await query(
          `INSERT INTO dues (id, type, user_id, user_name, year, month, amount, amount_paid, status, payment_status)
           VALUES (?, 'monthly_dues', ?, ?, ?, ?, ?, 0, 'unpaid', 'unpaid')`,
          [duesId, member.uid, member.displayName || '', Number(year), Number(month), Number(amount) || 0]
        );
        results.push(duesId);
      }
    }

    res.json({ results });
  } catch (err) {
    next(err);
  }
});

router.post('/payments', requireAuth, async (req, res, next) => {
  try {
    const paymentData = req.body || {};
    const paymentId = crypto.randomUUID();

    await withTransaction(async (conn) => {
      await conn.execute(
        `INSERT INTO payments (id, dues_id, user_id, amount, payment_method, notes, verification_status, extra_json)
         VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`,
        [
          paymentId,
          paymentData.duesId || null,
          paymentData.userId || req.user.uid,
          Number(paymentData.amount) || 0,
          paymentData.paymentMethod || 'transfer',
          paymentData.notes || '',
          JSON.stringify({}),
        ]
      );

      if (paymentData.duesId) {
        const [duesRows] = await conn.execute('SELECT * FROM dues WHERE id = ? FOR UPDATE', [paymentData.duesId]);
        if (duesRows.length > 0) {
          const d = duesRows[0];
          const newAmountPaid = Number(d.amount_paid || 0) + Number(paymentData.amount || 0);
          const newStatus = newAmountPaid >= Number(d.amount || 0) ? 'paid' : 'partial';
          await conn.execute(
            'UPDATE dues SET amount_paid = ?, status = ?, paid_at = ? WHERE id = ?',
            [newAmountPaid, newStatus, newStatus === 'paid' ? new Date() : null, paymentData.duesId]
          );
        }
      }
    });

    res.status(201).json({ id: paymentId });
  } catch (err) {
    next(err);
  }
});

router.get('/payments/my', requireAuth, async (req, res, next) => {
  try {
    const rows = await query('SELECT * FROM payments WHERE user_id = ? ORDER BY paid_at DESC', [req.user.uid]);
    res.json(rows.map(mapPayment));
  } catch (err) {
    next(err);
  }
});

router.get('/payments/pending', requireAuth, requireRole('admin'), async (_req, res, next) => {
  try {
    const rows = await query("SELECT * FROM payments WHERE verification_status = 'pending' ORDER BY paid_at DESC");
    res.json(rows.map(mapPayment));
  } catch (err) {
    next(err);
  }
});

router.patch('/payments/:id/verify', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { status } = req.body || {};
    await query('UPDATE payments SET verification_status = ?, verified_by = ? WHERE id = ?', [
      status,
      req.user.uid,
      req.params.id,
    ]);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

export default router;
