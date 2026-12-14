import express from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { fileURLToPath } from 'url';
import { query, withTransaction } from '../config/db.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { createRateLimit } from '../middleware/rateLimit.js';
import { mapUser, parseJsonSafe } from '../utils/mappers.js';
import { generateOtpCode, normalizeWhatsappNumber, sendOtpCode } from '../utils/otpDelivery.js';
import { createMimeFileFilter, extensionForMime } from '../utils/uploadSecurity.js';
import { getPasswordError, isValidEmail, maskTarget, sanitizePhotoUrl, clampText } from '../utils/validation.js';

const router = express.Router();
const otpRequestLimit = createRateLimit({
  windowMs: 15 * 60 * 1000,
  max: 3,
  message: 'Terlalu banyak permintaan OTP. Coba lagi setelah 15 menit.',
});
const otpVerifyLimit = createRateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Terlalu banyak percobaan OTP. Coba lagi setelah 15 menit.',
});
const loginLimit = createRateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Terlalu banyak percobaan masuk. Coba lagi setelah 15 menit.',
});
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadDir = path.resolve(__dirname, '../../uploads/avatars');
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = extensionForMime(file.mimetype) || '.jpg';
    const safeUid = (req.user?.uid || 'user').replace(/[^a-zA-Z0-9_-]/g, '');
    cb(null, `${safeUid}-${Date.now()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: createMimeFileFilter(
    ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
    'File harus berupa gambar (JPG, PNG, atau WebP).'
  ),
});

const isSafeEqual = (a = '', b = '') => {
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

/**
 * Menyimpan OTP baru dan mengirimkannya ke saluran tujuan, dengan pembersihan jika pengiriman gagal.
 */
const createAndDeliverOtp = async ({ target, channel, purpose, payload, recipientName = '' }) => {
  const otpCode = generateOtpCode();
  const otpId = crypto.randomUUID();

  await query(
    'UPDATE otp_verifications SET is_verified = 1 WHERE target = ? AND purpose = ? AND is_verified = 0',
    [target, purpose]
  );

  await query(
    `INSERT INTO otp_verifications (id, target, channel, purpose, otp_code, payload_json, expired_at, is_verified, attempts)
     VALUES (?, ?, ?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL 5 MINUTE), 0, 0)`,
    [otpId, target, channel, purpose, otpCode, JSON.stringify(payload)]
  );

  try {
    const delivery = await sendOtpCode({
      channel,
      target,
      otpCode,
      purpose,
      recipientName,
    });
    return { otpId, delivery };
  } catch (err) {
    await query('DELETE FROM otp_verifications WHERE id = ?', [otpId]).catch(() => {});
    throw err;
  }
};

const validatePrivateInvite = async ({ conn = null, inviteToken, email }) => {
  const exec = conn ? conn.execute.bind(conn) : async (sql, params) => [await query(sql, params)];
  const sql = conn
    ? 'SELECT * FROM invite_tokens WHERE (code = ? OR id = ?) LIMIT 1 FOR UPDATE'
    : 'SELECT * FROM invite_tokens WHERE (code = ? OR id = ?) LIMIT 1';
  const [invRows] = await exec(sql, [inviteToken, inviteToken]);

  if (invRows.length === 0) {
    const err = new Error('Tautan undangan tidak valid atau telah kedaluwarsa. Silakan hubungi Admin Volta Tennis Club.');
    err.status = 400;
    throw err;
  }
  const inviteRow = invRows[0];
  if (inviteRow.is_used) {
    const err = new Error('Tautan undangan tidak valid atau telah kedaluwarsa. Silakan hubungi Admin Volta Tennis Club.');
    err.status = 400;
    throw err;
  }
  if (inviteRow.expires_at && new Date(inviteRow.expires_at) < new Date()) {
    const err = new Error('Tautan undangan tidak valid atau telah kedaluwarsa. Silakan hubungi Admin Volta Tennis Club.');
    err.status = 400;
    throw err;
  }

  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (inviteRow.target_email && inviteRow.target_email.trim().toLowerCase() !== normalizedEmail) {
    const err = new Error('Email ini tidak terdaftar sebagai penerima resmi pada tautan undangan privat.');
    err.status = 403;
    throw err;
  }

  return inviteRow;
};

router.get('/admin-setup-status', async (_req, res, next) => {
  try {
    const rows = await query("SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'");
    res.json({
      hasAdmin: rows[0].cnt > 0,
      requiresSetupKey: Boolean(process.env.ADMIN_SETUP_KEY),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/admin-setup', async (req, res, next) => {
  try {
    const { displayName, name, email, phone = '', address = '', password, setupKey = '' } = req.body || {};
    const finalName = (displayName || name || '').trim();
    const finalEmail = (email || '').trim().toLowerCase();

    const expectedKey = process.env.ADMIN_SETUP_KEY || '';
    if (expectedKey.length < 32) {
      return res.status(503).json({
        error: 'Setup Admin dinonaktifkan karena ADMIN_SETUP_KEY belum dikonfigurasi dengan aman.',
      });
    }
    if (!isSafeEqual(String(setupKey).trim(), expectedKey)) {
      return res.status(403).json({
        error: 'Kode Otorisasi Server tidak valid. Hanya pemilik server yang berhak mendaftarkan Admin pertama.',
      });
    }

    if (!finalName || !finalEmail || !password) {
      return res.status(400).json({ error: 'Nama, Email, dan Password wajib diisi.' });
    }
    const passwordError = getPasswordError(password);
    if (passwordError) {
      return res.status(400).json({ error: passwordError, code: 'auth/weak-password' });
    }

    const userRow = await withTransaction(async (conn) => {
      const [adminRows] = await conn.execute("SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin' FOR UPDATE");
      if (adminRows[0].cnt > 0) {
        const err = new Error('Admin sudah ada! Halaman ini hanya untuk setup pertama kali.');
        err.status = 409;
        throw err;
      }

      const [existing] = await conn.execute('SELECT uid FROM users WHERE email = ? LIMIT 1', [finalEmail]);
      if (existing.length > 0) {
        const err = new Error('Email sudah terdaftar di sistem.');
        err.status = 409;
        err.code = 'auth/email-already-in-use';
        throw err;
      }

      const uid = crypto.randomUUID();
      const passwordHash = await bcrypt.hash(password, 10);

      await conn.execute(
        `INSERT INTO users (uid, email, password_hash, display_name, phone, address, photo_url, role, is_active, membership_type)
         VALUES (?, ?, ?, ?, ?, ?, '', 'admin', 1, 'vip')`,
        [uid, finalEmail, passwordHash, finalName, phone || '', address || '']
      );

      const [created] = await conn.execute('SELECT * FROM users WHERE uid = ?', [uid]);
      return created[0];
    });

    const token = signToken(userRow);
    res.status(201).json({ token, user: mapUser(userRow) });
  } catch (err) {
    next(err);
  }
});

router.post('/register/request-otp', otpRequestLimit, async (req, res, next) => {
  try {
    const {
      email,
      password,
      confirmPassword,
      displayName,
      name,
      phone = '',
      channel = 'email',
      inviteToken,
      specialty = '',
      experienceYears = '',
    } = req.body || {};

    const finalEmail = (email || '').trim().toLowerCase();
    const finalName = (displayName || name || '').trim();
    const rawPhone = String(phone || '').trim();
    const selectedChannel = channel === 'whatsapp' ? 'whatsapp' : 'email';
    if (!isValidEmail(finalEmail)) {
      return res.status(400).json({ error: 'Format email tidak valid.' });
    }

    if (!finalName || !finalEmail || !password) {
      return res.status(400).json({ error: 'Nama lengkap, email, dan kata sandi wajib diisi.' });
    }
    if (confirmPassword !== undefined && String(password) !== String(confirmPassword)) {
      return res.status(400).json({ error: 'Konfirmasi kata sandi tidak cocok.' });
    }
    const passwordError = getPasswordError(password);
    if (passwordError) {
      return res.status(400).json({ error: passwordError, code: 'auth/weak-password' });
    }
    if (selectedChannel === 'whatsapp' && !normalizeWhatsappNumber(rawPhone)) {
      return res.status(400).json({ error: 'Nomor WhatsApp wajib diisi untuk pengiriman OTP WhatsApp.' });
    }

    const existing = await query('SELECT uid FROM users WHERE email = ? LIMIT 1', [finalEmail]);
    if (existing.length > 0) {
      return res.status(409).json({
        error: 'Email sudah terdaftar. Silakan gunakan email lain atau langsung masuk.',
        code: 'auth/email-already-in-use',
      });
    }

    if (inviteToken) {
      await validatePrivateInvite({
        inviteToken,
        email: finalEmail,
      });
    }

    const target = selectedChannel === 'whatsapp' ? normalizeWhatsappNumber(rawPhone) : finalEmail;
    const passwordHash = await bcrypt.hash(password, 10);
    const payload = {
      email: finalEmail,
      displayName: finalName,
      phone: rawPhone,
      passwordHash,
      inviteToken: inviteToken || null,
      specialty: String(specialty || '').trim(),
      experienceYears: String(experienceYears || '').trim(),
    };

    const { otpId, delivery } = await createAndDeliverOtp({
      target,
      channel: selectedChannel,
      purpose: 'register',
      payload,
      recipientName: finalName,
    });

    res.status(200).json({
      success: true,
      otpId,
      channel: selectedChannel,
      target,
      expiresInSeconds: 300,
      devMode: Boolean(delivery.devMode),
      devOtpCode: delivery.devOtpCode || undefined,
      message:
        selectedChannel === 'whatsapp'
          ? `Kode OTP 6 digit telah dikirim ke WhatsApp ${target}.`
          : `Kode OTP 6 digit telah dikirim ke email ${target}.`,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/register/verify-otp', otpVerifyLimit, async (req, res, next) => {
  try {
    const { otpId, target, email, phone, channel = 'email', otpCode } = req.body || {};
    const trimmedCode = String(otpCode || '').trim();
    if (!/^\d{6}$/.test(trimmedCode)) {
      return res.status(400).json({ error: 'Kode OTP harus terdiri dari 6 digit angka.' });
    }

    const resolvedTarget =
      target || (channel === 'whatsapp' ? normalizeWhatsappNumber(phone || '') : (email || '').trim().toLowerCase());

    const result = await withTransaction(async (conn) => {
      let otpRows;
      if (otpId) {
        [otpRows] = await conn.execute(
          `SELECT *, (expired_at >= NOW()) AS is_not_expired
           FROM otp_verifications
           WHERE id = ? AND purpose = 'register' AND is_verified = 0
           LIMIT 1 FOR UPDATE`,
          [otpId]
        );
      } else {
        [otpRows] = await conn.execute(
          `SELECT *, (expired_at >= NOW()) AS is_not_expired
           FROM otp_verifications
           WHERE target = ? AND purpose = 'register' AND is_verified = 0
           ORDER BY created_at DESC LIMIT 1 FOR UPDATE`,
          [resolvedTarget]
        );
      }

      if (otpRows.length === 0) {
        const err = new Error('Kode OTP tidak sesuai atau telah kedaluwarsa (batas waktu 5 menit).');
        err.status = 400;
        throw err;
      }

      const otpRow = otpRows[0];
      if (!otpRow.is_not_expired || Number(otpRow.attempts) >= 5 || !isSafeEqual(otpRow.otp_code, trimmedCode)) {
        if (Number(otpRow.attempts) < 5) {
          await conn.execute('UPDATE otp_verifications SET attempts = attempts + 1 WHERE id = ?', [otpRow.id]);
        }
        return { otpInvalid: true };
      }

      const payload = parseJsonSafe(otpRow.payload_json, null);
      if (!payload || !payload.email || !payload.passwordHash) {
        const err = new Error('Data pendaftaran OTP tidak valid. Silakan ulangi permintaan OTP.');
        err.status = 400;
        throw err;
      }

      const [existing] = await conn.execute('SELECT uid FROM users WHERE email = ? LIMIT 1', [payload.email]);
      if (existing.length > 0) {
        const err = new Error('Email sudah terdaftar. Silakan gunakan email lain atau langsung masuk.');
        err.status = 409;
        err.code = 'auth/email-already-in-use';
        throw err;
      }

      let assignedRole = 'member';
      let inviteRow = null;
      if (payload.inviteToken) {
        inviteRow = await validatePrivateInvite({
          conn,
          inviteToken: payload.inviteToken,
          email: payload.email,
        });
        assignedRole = inviteRow.role === 'admin' || inviteRow.role === 'coach' ? inviteRow.role : 'member';
      }

      const uid = crypto.randomUUID();
      const membershipType = assignedRole === 'admin' ? 'admin' : assignedRole === 'coach' ? 'coach' : 'basic';

      await conn.execute(
        `INSERT INTO users (uid, email, password_hash, display_name, phone, address, photo_url, role, is_active, membership_type, specialty, experience_years, saldo)
         VALUES (?, ?, ?, ?, ?, '', '', ?, 1, ?, ?, ?, 0)`,
        [
          uid,
          payload.email,
          payload.passwordHash,
          payload.displayName || '',
          payload.phone || '',
          assignedRole,
          membershipType,
          payload.specialty || '',
          payload.experienceYears || '',
        ]
      );

      if (inviteRow) {
        await conn.execute(
          'UPDATE invite_tokens SET is_used = 1, used_by = ?, used_at = NOW() WHERE id = ?',
          [uid, inviteRow.id]
        );

        await conn.execute(
          `INSERT INTO notifications (id, type, title, message, target_role, is_read, metadata_json)
           VALUES (?, 'PRIVILEGED_ACCOUNT_ACTIVATED', ?, ?, 'admin', 0, ?)`,
          [
            crypto.randomUUID(),
            `Akun ${assignedRole === 'coach' ? 'Pelatih' : 'Admin'} Resmi Diaktifkan`,
            `${payload.displayName || payload.email} telah mengaktifkan akun ${assignedRole === 'coach' ? 'Pelatih' : 'Administrator'} melalui tautan undangan privat.`,
            JSON.stringify({ uid, role: assignedRole, link: assignedRole === 'coach' ? '/dashboard/coaches' : '/dashboard/invites' }),
          ]
        );
      }

      await conn.execute(
        'UPDATE otp_verifications SET is_verified = 1, verified_at = NOW() WHERE id = ?',
        [otpRow.id]
      );

      const [created] = await conn.execute('SELECT * FROM users WHERE uid = ?', [uid]);
      return created[0];
    });

    if (result.otpInvalid) {
      return res.status(400).json({ error: 'Kode OTP tidak sesuai atau telah kedaluwarsa (batas waktu 5 menit).' });
    }
    const token = signToken(result);
    res.status(201).json({ token, user: mapUser(result) });
  } catch (err) {
    next(err);
  }
});

router.post('/forgot-password/request-otp', otpRequestLimit, async (req, res, next) => {
  try {
    const { identifier, email, phone, channel } = req.body || {};
    const rawIdentifier = String(identifier || email || phone || '').trim();
    if (!rawIdentifier) {
      return res.status(400).json({ error: 'Masukkan email atau nomor WhatsApp yang terdaftar.' });
    }

    const isEmailInput = rawIdentifier.includes('@');
    let userRows = [];
    if (isEmailInput) {
      userRows = await query('SELECT * FROM users WHERE LOWER(email) = ? LIMIT 1', [rawIdentifier.toLowerCase()]);
    } else {
      const normalizedWa = normalizeWhatsappNumber(rawIdentifier);
      const local08 = normalizedWa.startsWith('62') ? `0${normalizedWa.slice(2)}` : rawIdentifier;
      const digitsOnly = rawIdentifier.replace(/\D/g, '');
      userRows = await query(
        "SELECT * FROM users WHERE phone != '' AND REPLACE(REPLACE(REPLACE(phone, ' ', ''), '-', ''), '+', '') IN (?, ?, ?) LIMIT 2",
        [digitsOnly, normalizedWa, local08]
      );
    }

    const selectedChannel =
      channel === 'whatsapp' || channel === 'email' ? channel : isEmailInput ? 'email' : 'whatsapp';

    // Respons selalu seragam agar penyerang tidak bisa mengecek apakah email/nomor terdaftar.
    // Nomor HP yang cocok dengan lebih dari satu akun dianggap ambigu dan tidak diproses.
    const userRow = userRows.length === 1 ? userRows[0] : null;
    const target = userRow
      ? selectedChannel === 'whatsapp'
        ? normalizeWhatsappNumber(userRow.phone || '')
        : userRow.email
      : '';

    let otpId = crypto.randomUUID();
    let devOtp = {};
    if (userRow && target) {
      const created = await createAndDeliverOtp({
        target,
        channel: selectedChannel,
        purpose: 'forgot_password',
        payload: { uid: userRow.uid, email: userRow.email },
        recipientName: userRow.display_name,
      });
      otpId = created.otpId;
      devOtp = created.delivery;
    }

    const maskedTarget = maskTarget(target || rawIdentifier);
    res.json({
      success: true,
      otpId,
      channel: selectedChannel,
      target: maskedTarget,
      expiresInSeconds: 300,
      devMode: Boolean(devOtp.devMode),
      devOtpCode: devOtp.devOtpCode || undefined,
      message: `Jika akun terdaftar, kode OTP reset sandi telah dikirim ke ${
        selectedChannel === 'whatsapp' ? 'WhatsApp' : 'email'
      } ${maskedTarget}.`,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/forgot-password/reset', otpVerifyLimit, async (req, res, next) => {
  try {
    const { otpId, target, identifier, otpCode, newPassword, confirmPassword } = req.body || {};
    const trimmedCode = String(otpCode || '').trim();

    if (!/^\d{6}$/.test(trimmedCode) || !newPassword) {
      return res.status(400).json({ error: 'Kode OTP dan kata sandi baru wajib diisi.' });
    }
    const newPasswordError = getPasswordError(newPassword);
    if (newPasswordError) {
      return res.status(400).json({ error: newPasswordError });
    }
    if (confirmPassword !== undefined && String(newPassword) !== String(confirmPassword)) {
      return res.status(400).json({ error: 'Kode OTP salah/kedaluwarsa (5 menit) atau konfirmasi sandi tidak cocok.' });
    }

    const resolvedTarget =
      target ||
      (String(identifier || '').includes('@')
        ? String(identifier).trim().toLowerCase()
        : normalizeWhatsappNumber(identifier || ''));

    const resetResult = await withTransaction(async (conn) => {
      let otpRows;
      if (otpId) {
        [otpRows] = await conn.execute(
          `SELECT *, (expired_at >= NOW()) AS is_not_expired
           FROM otp_verifications
           WHERE id = ? AND purpose = 'forgot_password' AND is_verified = 0
           LIMIT 1 FOR UPDATE`,
          [otpId]
        );
      } else {
        [otpRows] = await conn.execute(
          `SELECT *, (expired_at >= NOW()) AS is_not_expired
           FROM otp_verifications
           WHERE target = ? AND purpose = 'forgot_password' AND is_verified = 0
           ORDER BY created_at DESC LIMIT 1 FOR UPDATE`,
          [resolvedTarget]
        );
      }

      if (otpRows.length === 0) {
        const err = new Error('Kode OTP salah/kedaluwarsa (5 menit) atau konfirmasi sandi tidak cocok.');
        err.status = 400;
        throw err;
      }

      const otpRow = otpRows[0];
      if (!otpRow.is_not_expired || Number(otpRow.attempts) >= 5 || !isSafeEqual(otpRow.otp_code, trimmedCode)) {
        if (Number(otpRow.attempts) < 5) {
          await conn.execute('UPDATE otp_verifications SET attempts = attempts + 1 WHERE id = ?', [otpRow.id]);
        }
        return { otpInvalid: true };
      }

      const payload = parseJsonSafe(otpRow.payload_json, {});
      if (!payload?.uid) {
        const err = new Error('Data pengguna tidak ditemukan.');
        err.status = 404;
        throw err;
      }

      const passwordHash = await bcrypt.hash(newPassword, 10);
      await conn.execute('UPDATE users SET password_hash = ? WHERE uid = ?', [passwordHash, payload.uid]);
      await conn.execute('UPDATE otp_verifications SET is_verified = 1, verified_at = NOW() WHERE id = ?', [otpRow.id]);
      return { otpInvalid: false };
    });

    if (resetResult.otpInvalid) {
      return res.status(400).json({ error: 'Kode OTP salah/kedaluwarsa (5 menit) atau konfirmasi sandi tidak cocok.' });
    }

    res.json({
      success: true,
      message: 'Kata sandi berhasil diperbarui. Silakan masuk dengan kata sandi baru Anda.',
    });
  } catch (err) {
    next(err);
  }
});

router.post('/register', async (req, res, next) => {
  try {
    const {
      email,
      password,
      confirmPassword,
      displayName,
      name,
      phone = '',
      inviteToken,
      specialty = '',
      experienceYears = '',
    } = req.body || {};
    const finalEmail = (email || '').trim().toLowerCase();
    const finalName = (displayName || name || '').trim();

    if (!inviteToken) {
      return res.status(400).json({
        error: 'Pendaftaran member wajib melalui verifikasi OTP.',
        code: 'auth/otp-required',
      });
    }

    if (!finalEmail || !password) {
      return res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' });
    }
    if (confirmPassword !== undefined && String(password) !== String(confirmPassword)) {
      return res.status(400).json({ error: 'Konfirmasi kata sandi tidak cocok.' });
    }
    const passwordError = getPasswordError(password);
    if (passwordError) {
      return res.status(400).json({ error: passwordError, code: 'auth/weak-password' });
    }

    const result = await withTransaction(async (conn) => {
      let inviteRow = null;
      let assignedRole = 'member';
      if (inviteToken) {
        inviteRow = await validatePrivateInvite({
          conn,
          inviteToken,
          email: finalEmail,
        });
        assignedRole = inviteRow.role === 'admin' || inviteRow.role === 'coach' ? inviteRow.role : 'member';
      }

      const [existing] = await conn.execute('SELECT uid FROM users WHERE email = ? LIMIT 1', [finalEmail]);
      if (existing.length > 0) {
        const err = new Error('Email sudah terdaftar. Silakan gunakan email lain atau langsung masuk.');
        err.status = 409;
        err.code = 'auth/email-already-in-use';
        throw err;
      }

      const uid = crypto.randomUUID();
      const passwordHash = await bcrypt.hash(password, 10);
      const membershipType = assignedRole === 'admin' ? 'admin' : assignedRole === 'coach' ? 'coach' : 'basic';

      await conn.execute(
        `INSERT INTO users (uid, email, password_hash, display_name, phone, address, photo_url, role, is_active, membership_type, specialty, experience_years, saldo)
         VALUES (?, ?, ?, ?, ?, '', '', ?, 1, ?, ?, ?, 0)`,
        [
          uid,
          finalEmail,
          passwordHash,
          finalName,
          phone || '',
          assignedRole,
          membershipType,
          String(specialty || '').trim(),
          String(experienceYears || '').trim(),
        ]
      );

      if (inviteRow) {
        await conn.execute(
          'UPDATE invite_tokens SET is_used = 1, used_by = ?, used_at = NOW() WHERE id = ?',
          [uid, inviteRow.id]
        );

        await conn.execute(
          `INSERT INTO notifications (id, type, title, message, target_role, is_read, metadata_json)
           VALUES (?, 'PRIVILEGED_ACCOUNT_ACTIVATED', ?, ?, 'admin', 0, ?)`,
          [
            crypto.randomUUID(),
            `Akun ${assignedRole === 'coach' ? 'Pelatih' : 'Admin'} Resmi Diaktifkan`,
            `${finalName || finalEmail} telah mengaktifkan akun ${assignedRole === 'coach' ? 'Pelatih' : 'Administrator'} melalui tautan undangan privat.`,
            JSON.stringify({ uid, role: assignedRole, link: assignedRole === 'coach' ? '/dashboard/coaches' : '/dashboard/invites' }),
          ]
        );
      }

      const [created] = await conn.execute('SELECT * FROM users WHERE uid = ?', [uid]);
      return created[0];
    });

    const token = signToken(result);
    res.status(201).json({ token, user: mapUser(result) });
  } catch (err) {
    next(err);
  }
});

router.post('/login', loginLimit, async (req, res, next) => {
  try {
    const { identifier, email, phone, password } = req.body || {};
    const rawIdentifier = String(identifier || email || phone || '').trim();

    if (!rawIdentifier || !password) {
      return res.status(400).json({ error: 'Email / nomor HP dan kata sandi wajib diisi.' });
    }

    const isEmailInput = rawIdentifier.includes('@');
    let rows = [];

    if (isEmailInput) {
      rows = await query('SELECT * FROM users WHERE LOWER(email) = ? LIMIT 1', [
        rawIdentifier.toLowerCase(),
      ]);
    } else {
      const normalizedWa = normalizeWhatsappNumber(rawIdentifier);
      const digitsOnly = rawIdentifier.replace(/\D/g, '');
      if (!digitsOnly) {
        return res.status(400).json({ error: 'Masukkan format email atau nomor HP yang valid.' });
      }
      const local08 = normalizedWa.startsWith('62') ? `0${normalizedWa.slice(2)}` : digitsOnly;
      rows = await query(
        "SELECT * FROM users WHERE phone != '' AND REPLACE(REPLACE(REPLACE(REPLACE(phone, ' ', ''), '-', ''), '+', ''), '.', '') IN (?, ?, ?) LIMIT 5",
        [digitsOnly, normalizedWa, local08]
      );
    }

    if (rows.length === 0) {
      return res.status(401).json({
        error: 'Email / nomor HP atau kata sandi yang Anda masukkan salah.',
        code: 'auth/invalid-credential',
      });
    }

    let matchedUser = null;
    for (const candidate of rows) {
      const isMatch = await bcrypt.compare(password, candidate.password_hash);
      if (isMatch) {
        matchedUser = candidate;
        break;
      }
    }

    if (!matchedUser) {
      return res.status(401).json({
        error: 'Email / nomor HP atau kata sandi yang Anda masukkan salah.',
        code: 'auth/invalid-credential',
      });
    }

    if (!matchedUser.is_active) {
      return res.status(403).json({
        error: 'Akun Anda sedang dinonaktifkan oleh Admin klub.',
        code: 'auth/user-disabled',
      });
    }

    const token = signToken(matchedUser);
    res.json({ token, user: mapUser(matchedUser) });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const rows = await query('SELECT * FROM users WHERE uid = ? LIMIT 1', [req.user.uid]);
    res.json({ user: mapUser(rows[0]) });
  } catch (err) {
    next(err);
  }
});

router.patch('/profile', requireAuth, async (req, res, next) => {
  try {
    const { displayName, phone, address, specialty, bio, experienceYears, photoURL } = req.body || {};
    const updates = [];
    const params = [];

    if (displayName !== undefined) {
      const cleanName = clampText(displayName, 255);
      if (!cleanName) {
        return res.status(400).json({ error: 'Nama tidak boleh kosong.' });
      }
      updates.push('display_name = ?');
      params.push(cleanName);
    }
    if (phone !== undefined) {
      updates.push('phone = ?');
      params.push(clampText(phone, 50));
    }
    if (address !== undefined) {
      updates.push('address = ?');
      params.push(clampText(address, 1000));
    }
    if (specialty !== undefined) {
      updates.push('specialty = ?');
      params.push(clampText(specialty, 255));
    }
    if (bio !== undefined) {
      updates.push('bio = ?');
      params.push(clampText(bio, 2000));
    }
    if (experienceYears !== undefined) {
      updates.push('experience_years = ?');
      params.push(clampText(experienceYears, 50));
    }
    if (photoURL !== undefined) {
      const safePhoto = sanitizePhotoUrl(photoURL);
      if (safePhoto === null) {
        return res.status(400).json({
          error: 'Foto profil harus berupa foto yang diunggah ke server atau URL https.',
        });
      }
      updates.push('photo_url = ?');
      params.push(safePhoto);
    }

    if (updates.length > 0) {
      params.push(req.user.uid);
      await query(`UPDATE users SET ${updates.join(', ')} WHERE uid = ?`, params);
    }

    const rows = await query('SELECT * FROM users WHERE uid = ? LIMIT 1', [req.user.uid]);
    res.json({ user: mapUser(rows[0]) });
  } catch (err) {
    next(err);
  }
});

router.post('/profile/photo', requireAuth, upload.single('photo'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'File foto tidak ditemukan.' });
    }
    const photoURL = `/uploads/avatars/${req.file.filename}`;
    await query('UPDATE users SET photo_url = ? WHERE uid = ?', [photoURL, req.user.uid]);
    const rows = await query('SELECT * FROM users WHERE uid = ? LIMIT 1', [req.user.uid]);
    res.json({ photoURL, user: mapUser(rows[0]) });
  } catch (err) {
    next(err);
  }
});

export default router;
