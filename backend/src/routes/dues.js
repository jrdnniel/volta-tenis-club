import express from 'express';
import crypto from 'crypto';
import { query, withTransaction } from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { mapDues, mapMemberPackage, mapPayment } from '../utils/mappers.js';
import { verifyProofReference } from '../utils/privateProofs.js';
import { clampText } from '../utils/validation.js';
import { applyPaginationHeaders, parsePagination } from '../utils/pagination.js';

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
    const paging = parsePagination(req.query);
    let whereSql = '';
    let whereParams = [];

    if (statuses) {
      const arr = String(statuses).split(',').map((s) => s.trim()).filter(Boolean);
      if (arr.length > 0) {
        whereSql = `WHERE status IN (${arr.map(() => '?').join(',')})`;
        whereParams = arr;
      }
    } else if (status) {
      whereSql = 'WHERE status = ?';
      whereParams = [status];
    } else if (year && month) {
      whereSql = 'WHERE year = ? AND month = ?';
      whereParams = [Number(year), Number(month)];
    }

    if (paging.enabled) {
      const [countRows, rows] = await Promise.all([
        query(`SELECT COUNT(*) AS total FROM dues ${whereSql}`, whereParams),
        query(`SELECT * FROM dues ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`, [
          ...whereParams,
          paging.limit,
          paging.offset,
        ]),
      ]);
      applyPaginationHeaders(res, { ...paging, total: Number(countRows[0]?.total || 0) });
      return res.json(rows.map(mapDues));
    }

    const rows = await query(`SELECT * FROM dues ${whereSql} ORDER BY created_at DESC`, whereParams);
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
    if (!pkgId && !duesId) return res.status(400).json({ error: 'ID tagihan tidak valid.' });

    await withTransaction(async (conn) => {
      let targetUserId = null;
      let packageName = '';
      let packageCategory = '';
      let sessionCount = 1;
      let duration = '';
      let courtNote = '';
      let amount = 0;
      if (pkgId) {
        const [pkgRows] = await conn.execute('SELECT * FROM member_packages WHERE id = ? FOR UPDATE', [pkgId]);
        if (pkgRows.length === 0) {
          const err = new Error('Data paket tidak ditemukan.');
          err.status = 404;
          throw err;
        }
        const pkg = pkgRows[0];
        if (pkg.payment_status === 'paid' && pkg.status !== 'pending_admin') {
          const err = new Error('Paket ini sudah dikonfirmasi lunas sebelumnya.');
          err.status = 409;
          throw err;
        }
        targetUserId = pkg.user_id;
        packageName = pkg.package_name || 'Paket Pelatihan Volta';
        packageCategory = pkg.package_category || '';
        sessionCount = Number(pkg.session_count) || 1;
        duration = pkg.duration || '';
        courtNote = pkg.court_note || '';
        amount = Number(pkg.package_price || pkg.paid_amount || 0);
        await conn.execute(
          "UPDATE member_packages SET status = 'active', payment_status = 'paid', purchase_date = COALESCE(purchase_date, NOW()), expiry_date = COALESCE(expiry_date, DATE_ADD(NOW(), INTERVAL 1 YEAR)), confirmed_by = ?, confirmed_at = NOW() WHERE id = ?",
          [req.user.uid, pkgId]
        );
      }

      if (duesId) {
        const [duesRows] = await conn.execute('SELECT * FROM dues WHERE id = ? FOR UPDATE', [duesId]);
        if (duesRows.length === 0) {
          const err = new Error('Tagihan tidak ditemukan.');
          err.status = 404;
          throw err;
        }
        if (duesRows[0].status === 'paid') {
          const err = new Error('Tagihan ini sudah lunas.');
          err.status = 409;
          throw err;
        }
        targetUserId = duesRows[0].user_id;
        packageName = duesRows[0].package_name || packageName || 'tagihan iuran';
        amount = Number(duesRows[0].amount || amount);
        await conn.execute(
          "UPDATE dues SET status = 'paid', payment_status = 'paid', amount_paid = ?, paid_at = NOW(), verified_by = ? WHERE id = ?",
          [amount, req.user.uid, duesId]
        );
        await conn.execute(
          "UPDATE payments SET status = 'Pembayaran Berhasil', verification_status = 'approved', verified_by = ? WHERE dues_id = ?",
          [req.user.uid, duesId]
        );
      } else if (pkgId) {
        const [existingDues] = await conn.execute('SELECT * FROM dues WHERE package_doc_id = ? LIMIT 1 FOR UPDATE', [pkgId]);
        if (existingDues.length > 0) {
          await conn.execute(
            "UPDATE dues SET status = 'paid', payment_status = 'paid', amount_paid = ?, paid_at = NOW(), verified_by = ? WHERE id = ?",
            [amount, req.user.uid, existingDues[0].id]
          );
          await conn.execute(
            "UPDATE payments SET status = 'Pembayaran Berhasil', verification_status = 'approved', verified_by = ? WHERE dues_id = ?",
            [req.user.uid, existingDues[0].id]
          );
        } else {
          const [userRows] = await conn.execute(
            'SELECT display_name, email, phone FROM users WHERE uid = ? LIMIT 1',
            [targetUserId]
          );
          if (userRows.length === 0) {
            const err = new Error('Data member paket tidak ditemukan.');
            err.status = 404;
            throw err;
          }
          const newDuesId = crypto.randomUUID();
          await conn.execute(
            `INSERT INTO dues (
              id, type, package_doc_id, package_name, package_category, session_count, remaining_sessions, duration, court_note,
              user_id, user_name, user_email, user_phone, amount, amount_paid, payment_method, status, payment_status, paid_at, verified_by
            ) VALUES (?, 'package_dues', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'paid', 'paid', NOW(), ?)`,
            [
              newDuesId,
              pkgId,
              packageName,
              packageCategory,
              sessionCount,
              sessionCount,
              duration,
              courtNote,
              targetUserId,
              userRows[0].display_name,
              userRows[0].email,
              userRows[0].phone,
              amount,
              amount,
              'va_bank',
              req.user.uid,
            ]
          );
        }
      }

      if (targetUserId) {
        const notifId = crypto.randomUUID();
        await conn.execute(
          `INSERT INTO notifications (id, type, title, message, target_role, user_id, is_read, metadata_json)
           VALUES (?, 'package_confirmed', ?, ?, 'member', ?, 0, ?)`,
          [
            notifId,
            'Pembayaran Dikonfirmasi Lunas!',
            `Pembayaran ${packageName || 'paket latihan'} Anda telah diverifikasi dan dinyatakan Pembayaran Berhasil oleh Admin. Sesi latihan Anda kini telah aktif!`,
            targetUserId,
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
    if (!pkgId && !duesId) return res.status(400).json({ error: 'ID tagihan tidak valid.' });

    await withTransaction(async (conn) => {
      let targetUserId = null;
      let packageName = '';

      if (pkgId) {
        const [pkgRows] = await conn.execute('SELECT user_id, package_name FROM member_packages WHERE id = ? FOR UPDATE', [pkgId]);
        if (pkgRows.length === 0) {
          const err = new Error('Data paket tidak ditemukan.');
          err.status = 404;
          throw err;
        }
        targetUserId = pkgRows[0].user_id;
        packageName = pkgRows[0].package_name || '';
        await conn.execute(
          "UPDATE member_packages SET status = 'rejected', payment_status = 'rejected', saldo_used = 0, paid_amount = package_price, reject_reason = ?, rejected_by = ?, rejected_at = NOW() WHERE id = ?",
          [reason, req.user.uid, pkgId]
        );
      }

      if (duesId) {
        const [duesRows] = await conn.execute('SELECT user_id, package_name FROM dues WHERE id = ? FOR UPDATE', [duesId]);
        if (duesRows.length === 0) {
          const err = new Error('Tagihan tidak ditemukan.');
          err.status = 404;
          throw err;
        }
        targetUserId = duesRows[0].user_id;
        packageName = duesRows[0].package_name || packageName;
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
            `Pembayaran ${packageName || 'tagihan iuran'} ditandai Tidak Valid oleh Admin${reason ? `: ${reason}` : '.'} Silakan unggah ulang bukti transfer di halaman Iuran Saya.`,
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
    const { notes = '' } = req.body || {};
    const proofUrl = verifyProofReference(req.body?.proofUrl);
    if (!proofUrl) {
      return res.status(400).json({ error: 'Bukti transfer tidak valid atau tautannya kedaluwarsa. Unggah ulang file.' });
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
    const numYear = Number(year);
    const numMonth = Number(month);
    const numAmount = Number(amount);

    if (!Number.isInteger(numYear) || numYear < 2000 || numYear > 2100) {
      return res.status(400).json({ error: 'Tahun tagihan tidak valid.' });
    }
    if (!Number.isInteger(numMonth) || numMonth < 1 || numMonth > 12) {
      return res.status(400).json({ error: 'Bulan tagihan harus antara 1 sampai 12.' });
    }
    if (!Number.isFinite(numAmount) || numAmount < 0) {
      return res.status(400).json({ error: 'Nominal tagihan tidak valid.' });
    }

    const requestedUids = Array.isArray(members)
      ? [...new Set(members.map((m) => String(m?.uid || '').trim()).filter(Boolean))]
      : [];

    const results = await withTransaction(async (conn) => {
      let targetMembers;
      if (requestedUids.length > 0) {
        const placeholders = requestedUids.map(() => '?').join(', ');
        const [rows] = await conn.execute(
          `SELECT uid, display_name FROM users WHERE role = 'member' AND uid IN (${placeholders})`,
          requestedUids
        );
        targetMembers = rows;
      } else {
        const [rows] = await conn.execute(
          "SELECT uid, display_name FROM users WHERE role = 'member' AND is_active = 1"
        );
        targetMembers = rows;
      }

      const created = [];
      const monthStr = String(numMonth).padStart(2, '0');
      for (const member of targetMembers) {
        const duesId = `${member.uid}_${numYear}_${monthStr}`;
        const [insertRes] = await conn.execute(
          `INSERT IGNORE INTO dues (id, type, user_id, user_name, year, month, amount, amount_paid, status, payment_status)
           VALUES (?, 'monthly_dues', ?, ?, ?, ?, ?, 0, 'unpaid', 'unpaid')`,
          [duesId, member.uid, member.display_name || '', numYear, numMonth, numAmount]
        );
        if (insertRes.affectedRows > 0) {
          created.push(duesId);
        }
      }
      return created;
    });

    res.json({ results });
  } catch (err) {
    next(err);
  }
});

router.post('/payments', requireAuth, async (req, res, next) => {
  try {
    const paymentData = req.body || {};
    const amount = Number(paymentData.amount);
    if (!paymentData.duesId || !Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Tagihan dan nominal pembayaran yang valid wajib diisi.' });
    }
    const paymentId = crypto.randomUUID();

    await withTransaction(async (conn) => {
      const [duesRows] = await conn.execute('SELECT * FROM dues WHERE id = ? FOR UPDATE', [paymentData.duesId]);
      if (duesRows.length === 0) {
        const err = new Error('Tagihan tidak ditemukan.');
        err.status = 404;
        throw err;
      }
      const dues = duesRows[0];
      if (req.user.role !== 'admin' && dues.user_id !== req.user.uid) {
        const err = new Error('Anda hanya dapat membayar tagihan milik sendiri.');
        err.status = 403;
        throw err;
      }
      if (dues.status === 'paid') {
        const err = new Error('Tagihan ini sudah lunas.');
        err.status = 400;
        throw err;
      }
      const [pendingRows] = await conn.execute(
        "SELECT COALESCE(SUM(amount), 0) AS total FROM payments WHERE dues_id = ? AND verification_status = 'pending'",
        [dues.id]
      );
      const remainingAmount =
        Number(dues.amount) - Number(dues.amount_paid || 0) - Number(pendingRows[0].total || 0);
      if (amount > remainingAmount) {
        const err = new Error('Nominal pembayaran melebihi sisa tagihan.');
        err.status = 400;
        throw err;
      }

      await conn.execute(
        `INSERT INTO payments (id, dues_id, user_id, amount, payment_method, notes, verification_status, extra_json)
         VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`,
        [
          paymentId,
          dues.id,
          dues.user_id,
          amount,
          clampText(paymentData.paymentMethod || 'transfer', 50),
          clampText(paymentData.notes || '', 1000),
          JSON.stringify({}),
        ]
      );

      await conn.execute(
        "UPDATE dues SET payment_status = 'pending_confirmation' WHERE id = ?",
        [dues.id]
      );
      await conn.execute(
        `INSERT INTO notifications (id, type, title, message, target_role, is_read, metadata_json)
         VALUES (?, 'PAYMENT_PENDING', ?, ?, 'admin', 0, ?)`,
        [
          crypto.randomUUID(),
          'Pembayaran Menunggu Verifikasi',
          `${dues.user_name || 'Member'} mengajukan pembayaran ${Number(amount).toLocaleString('id-ID')} untuk ${dues.package_name || 'tagihan iuran'}.`,
          JSON.stringify({ duesId: dues.id, link: '/dashboard/dues' }),
        ]
      );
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
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Status verifikasi tidak valid.' });
    }
    await withTransaction(async (conn) => {
      const [paymentRows] = await conn.execute('SELECT * FROM payments WHERE id = ? FOR UPDATE', [req.params.id]);
      if (paymentRows.length === 0) {
        const err = new Error('Pembayaran tidak ditemukan.');
        err.status = 404;
        throw err;
      }
      const payment = paymentRows[0];
      if (payment.verification_status !== 'pending') {
        const err = new Error('Pembayaran ini sudah diverifikasi.');
        err.status = 400;
        throw err;
      }
      await conn.execute(
        'UPDATE payments SET verification_status = ?, status = ?, verified_by = ? WHERE id = ?',
        [status, status === 'approved' ? 'Pembayaran Berhasil' : 'Tidak Valid', req.user.uid, req.params.id]
      );

      if (payment.dues_id) {
        const [duesRows] = await conn.execute('SELECT * FROM dues WHERE id = ? FOR UPDATE', [payment.dues_id]);
        if (duesRows.length > 0) {
          const dues = duesRows[0];
          if (status === 'approved') {
            const [approvedRows] = await conn.execute(
              "SELECT COALESCE(SUM(amount), 0) AS total FROM payments WHERE dues_id = ? AND verification_status = 'approved'",
              [payment.dues_id]
            );
            const amountPaid = Math.min(Number(dues.amount), Number(approvedRows[0].total));
            const paid = amountPaid >= Number(dues.amount);
            await conn.execute(
              'UPDATE dues SET amount_paid = ?, status = ?, payment_status = ?, paid_at = ? WHERE id = ?',
              [amountPaid, paid ? 'paid' : 'partial', paid ? 'paid' : 'partial', paid ? new Date() : null, payment.dues_id]
            );
          } else {
            await conn.execute(
              "UPDATE dues SET payment_status = 'rejected', reject_reason = ? WHERE id = ?",
              [payment.notes || 'Pembayaran tidak valid', payment.dues_id]
            );
          }
        }
      }
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

export default router;
