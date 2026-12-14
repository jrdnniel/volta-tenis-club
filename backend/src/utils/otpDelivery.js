import crypto from 'crypto';
import nodemailer from 'nodemailer';

/**
 * Normalisasi nomor WhatsApp Indonesia ke format 628xxx untuk Fonnte API.
 */
export const normalizeWhatsappNumber = (raw = '') => {
  const digits = String(raw).replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
};

/**
 * Menghasilkan 6 digit kode OTP acak secara kriptografis.
 */
export const generateOtpCode = () => String(crypto.randomInt(100000, 1000000));

/**
 * Mengirim kode OTP melalui Email (Nodemailer SMTP) atau WhatsApp (API Fonnte).
 * Jika kredensial SMTP/Fonnte belum diisi dan OTP_DEV_MODE=true, kode dicatat ke log backend
 * dan dikembalikan sebagai fallback pengujian lokal.
 */
const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const sendOtpCode = async ({ channel, target, otpCode, purpose = 'register', recipientName = '' }) => {
  const isDevMode =
    process.env.NODE_ENV !== 'production' &&
    String(process.env.OTP_DEV_MODE || 'false').toLowerCase() === 'true';
  const actionLabel =
    purpose === 'forgot_password'
      ? 'Reset Kata Sandi'
      : purpose === 'login'
        ? 'Verifikasi Masuk Akun (Login)'
        : 'Verifikasi Pendaftaran Akun';
  const greeting = recipientName ? `Halo ${recipientName},` : 'Halo,';

  if (channel === 'whatsapp') {
    const token = String(process.env.FONNTE_TOKEN || '').trim();
    const phoneTarget = normalizeWhatsappNumber(target);
    const message =
      `${greeting}\n\n` +
      `Kode OTP ${actionLabel} Volta Tenis Club Anda adalah:\n` +
      `*${otpCode}*\n\n` +
      `Kode ini berlaku selama 5 menit dan bersifat rahasia. Jangan bagikan kepada siapa pun.`;

    if (!token) {
      if (isDevMode) {
        console.log(`[OTP DEV MODE - WhatsApp -> ${phoneTarget}] Purpose=${purpose} | Code=${otpCode}`);
        return { delivered: true, devMode: true, channel: 'whatsapp', target: phoneTarget, devOtpCode: otpCode };
      }
      const err = new Error('Konfigurasi FONNTE_TOKEN belum diatur di server.');
      err.status = 500;
      throw err;
    }

    const res = await fetch('https://api.fonnte.com/send', {
      method: 'POST',
      headers: {
        Authorization: token,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        target: phoneTarget,
        message,
        countryCode: '62',
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.status === false) {
      throw new Error(data.reason || data.detail || 'Gagal mengirim OTP ke WhatsApp melalui Fonnte.');
    }

    return { delivered: true, devMode: false, channel: 'whatsapp', target: phoneTarget };
  }

  // Channel Email via Nodemailer SMTP (default Gmail SMTP jika diisi akun Gmail)
  const smtpUser = String(process.env.SMTP_USER || '').trim();
  const smtpHost =
    String(process.env.SMTP_HOST || '').trim() ||
    (smtpUser.toLowerCase().endsWith('@gmail.com') ? 'smtp.gmail.com' : '');
  const smtpPort = Number(process.env.SMTP_PORT || 465);
  // Google App Password kerap disalin dengan spasi 4-blok; bersihkan spasi agar autentikasi SMTP stabil.
  const smtpPass = String(process.env.SMTP_PASS || '').replace(/\s+/g, '');
  const smtpFrom = String(process.env.SMTP_FROM || '').trim() || smtpUser || 'no-reply@voltatenisclub.com';

  if (!smtpHost || !smtpUser || !smtpPass) {
    if (isDevMode) {
      console.log(`[OTP DEV MODE - Email -> ${target}] Purpose=${purpose} | Code=${otpCode}`);
      return { delivered: true, devMode: true, channel: 'email', target, devOtpCode: otpCode };
    }
    const err = new Error(
      'Konfigurasi SMTP Email (SMTP_USER & App Password SMTP_PASS) belum diatur pada backend/.env.'
    );
    err.status = 500;
    throw err;
  }

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  });

  try {
    await transporter.sendMail({
      from: `"Volta Tenis Club" <${smtpFrom}>`,
      to: target,
      subject: `[Volta Tenis Club] Kode OTP ${actionLabel}`,
      text: `${greeting}\n\nKode OTP Anda: ${otpCode}\nBerlaku selama 5 menit.`,
      html: `
        <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 14px;">
          <h2 style="color: #065f46; margin: 0 0 8px;">Volta Tenis Club Medan</h2>
          <p style="color: #475569; font-size: 14px; margin: 0 0 18px;">${escapeHtml(greeting)}</p>
          <p style="color: #334155; font-size: 14px; line-height: 1.6;">
            Berikut adalah kode OTP 6 digit untuk <strong>${actionLabel}</strong>:
          </p>
          <div style="margin: 20px 0; padding: 16px; background: #ecfdf5; border: 1px dashed #10b981; border-radius: 10px; text-align: center;">
            <span style="font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #064e3b;">${otpCode}</span>
          </div>
          <p style="color: #64748b; font-size: 12px; margin: 0;">
            Kode berlaku selama <strong>5 menit</strong> dan hanya dapat digunakan satu kali. Abaikan pesan ini jika Anda tidak merasa melakukan permintaan ini.
          </p>
        </div>
      `,
    });
  } catch (smtpErr) {
    if (smtpErr?.code === 'EAUTH' || smtpErr?.responseCode === 535) {
      const err = new Error(
        'Gagal autentikasi Gmail SMTP. Pastikan SMTP_USER benar dan SMTP_PASS menggunakan Google App Password 16 karakter.'
      );
      err.status = 502;
      throw err;
    }
    const err = new Error(`Gagal mengirim email OTP melalui SMTP (${smtpErr?.message || 'error jaringan'}).`);
    err.status = 502;
    throw err;
  }

  return { delivered: true, devMode: false, channel: 'email', target };
};
