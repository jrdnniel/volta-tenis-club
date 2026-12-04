import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  HiArrowLeft,
  HiEnvelope,
  HiDevicePhoneMobile,
  HiKey,
  HiCheckCircle,
  HiClock,
} from 'react-icons/hi2';

const ForgotPasswordPage = () => {
  const navigate = useNavigate();
  const { requestForgotPasswordOtp, resetForgotPassword } = useAuth();

  const [step, setStep] = useState(1); // 1: minta OTP, 2: masukkan OTP & sandi baru, 3: selesai
  const [channel, setChannel] = useState('email');
  const [identifier, setIdentifier] = useState('');
  const [otpId, setOtpId] = useState('');
  const [targetMasked, setTargetMasked] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [devHintCode, setDevHintCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [countdown]);

  const formatCountdown = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleRequestOtp = async (e) => {
    e?.preventDefault();
    setError('');
    if (!identifier.trim()) {
      return setError('Masukkan email atau nomor WhatsApp yang terdaftar.');
    }

    setLoading(true);
    try {
      const res = await requestForgotPasswordOtp({ identifier: identifier.trim(), channel });
      setOtpId(res.otpId || '');
      setTargetMasked(res.target || identifier.trim());
      setCountdown(res.expiresInSeconds || 300);
      setDevHintCode(res.devMode && res.devOtpCode ? res.devOtpCode : '');
      setStep(2);
    } catch (err) {
      setError(err.message || 'Email atau nomor WhatsApp belum terdaftar di dalam sistem.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (otpCode.trim().length !== 6) {
      return setError('Kode OTP harus terdiri dari 6 digit angka.');
    }
    if (newPassword.length < 6) {
      return setError('Kata sandi baru minimal 6 karakter.');
    }
    if (newPassword !== confirmPassword) {
      return setError('Kode OTP salah/kedaluwarsa (5 menit) atau konfirmasi sandi tidak cocok.');
    }

    setLoading(true);
    try {
      await resetForgotPassword({
        otpId,
        target: targetMasked,
        identifier: identifier.trim(),
        otpCode: otpCode.trim(),
        newPassword,
        confirmPassword,
      });
      setStep(3);
    } catch (err) {
      setError(err.message || 'Kode OTP salah/kedaluwarsa (5 menit) atau konfirmasi sandi tidak cocok.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FAF8F5] text-slate-800 antialiased font-sans">
      <header className="fixed top-0 left-0 w-full z-40 py-5 pointer-events-none">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <Link to="/" className="pointer-events-auto flex items-center gap-3">
            <div className="w-10 h-10 bg-[#163D2B] rounded-lg flex items-center justify-center">
              <span className="text-emerald-200 font-bold text-lg tracking-tight">V</span>
            </div>
            <div className="leading-tight text-left">
              <span className="font-bold text-slate-900 text-base tracking-tight block">
                Volta <span className="text-emerald-800">Tenis</span>
              </span>
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                Training Club
              </span>
            </div>
          </Link>

          <Link
            to="/login"
            className="pointer-events-auto inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-slate-900 transition-colors px-3 py-1.5 rounded-lg hover:bg-stone-200/50"
          >
            <HiArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Halaman Masuk</span>
          </Link>
        </div>
      </header>

      <div className="hidden lg:flex lg:w-1/2 bg-[#FAF8F5] px-8 xl:px-12 pt-24 pb-8 flex-col justify-between border-r border-[#ECE7DE]">
        <div className="max-w-md mx-auto my-auto text-center">
          <span className="text-xs font-semibold text-emerald-800 tracking-wider uppercase mb-2 block">
            Pemulihan Akun OTP 6-Digit
          </span>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight leading-tight mb-3">
            Atur ulang kata sandi{' '}
            <span className="font-serif italic font-normal text-emerald-800 block mt-1">
              dengan aman dan cepat.
            </span>
          </h1>
          <p className="text-sm text-slate-500 leading-relaxed max-w-sm mx-auto">
            Verifikasi identitas Anda melalui Email atau WhatsApp menggunakan kode OTP sekali pakai dengan masa aktif 5 menit.
          </p>
        </div>
        <div className="flex items-center justify-between text-xs text-slate-400 font-medium">
          <span>Keamanan Akun Member & Pelatih</span>
          <span>&copy; Volta Tenis Club</span>
        </div>
      </div>

      <div className="w-full lg:w-1/2 bg-white px-6 sm:px-8 xl:px-12 pt-24 pb-8 flex flex-col justify-between min-h-screen">
        <div className="w-full max-w-md mx-auto my-auto py-4">
          <span className="text-xs font-semibold tracking-wider uppercase text-slate-400 block mb-1">
            Lupa Kata Sandi
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mb-2">
            {step === 1 && 'Kirim Kode Verifikasi OTP'}
            {step === 2 && 'Masukkan OTP & Sandi Baru'}
            {step === 3 && 'Kata Sandi Diperbarui'}
          </h2>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-600 text-xs font-medium leading-relaxed">
              {error}
            </div>
          )}

          {step === 1 && (
            <form onSubmit={handleRequestOtp} className="space-y-4">
              <p className="text-xs text-slate-500 leading-relaxed">
                Pilih saluran pengiriman OTP dan masukkan Email atau nomor WhatsApp akun Anda yang terdaftar.
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Saluran Pengiriman OTP
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setChannel('email')}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border text-xs font-semibold transition-all ${
                      channel === 'email'
                        ? 'bg-emerald-50 border-emerald-700 text-emerald-900'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <HiEnvelope className="w-4 h-4" />
                    <span>Email (SMTP)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setChannel('whatsapp')}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border text-xs font-semibold transition-all ${
                      channel === 'whatsapp'
                        ? 'bg-emerald-50 border-emerald-700 text-emerald-900'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <HiDevicePhoneMobile className="w-4 h-4" />
                    <span>WhatsApp</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {channel === 'whatsapp' ? 'Nomor WhatsApp atau Email Terdaftar' : 'Email Terdaftar'}
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={channel === 'whatsapp' ? '0812xxxxxxx atau nama@email.com' : 'nama@email.com'}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-sm font-semibold transition-colors disabled:opacity-50"
              >
                {loading ? 'Mengirim OTP...' : 'Kirim Kode OTP 6 Digit'}
              </button>
            </form>
          )}

          {step === 2 && (
            <form onSubmit={handleResetSubmit} className="space-y-3.5">
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-1">
                <p>
                  Kode OTP 6 digit telah dikirim ke <strong>{targetMasked}</strong> ({channel === 'whatsapp' ? 'WhatsApp' : 'Email'}).
                </p>
                <div className="flex items-center justify-between pt-1">
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <HiClock className="w-3.5 h-3.5" />
                    Batas waktu: {formatCountdown(countdown)}
                  </span>
                  <button
                    type="button"
                    disabled={countdown > 240 || loading}
                    onClick={handleRequestOtp}
                    className="text-emerald-800 underline font-semibold disabled:opacity-40"
                  >
                    Kirim Ulang OTP
                  </button>
                </div>
                {devHintCode && (
                  <p className="pt-1 font-mono text-[11px] text-emerald-800 bg-white/80 px-2 py-1 rounded border border-emerald-200">
                    Mode Uji Lokal — Kode OTP: <strong>{devHintCode}</strong>
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kode OTP (6 Digit)
                </label>
                <div className="relative">
                  <HiKey className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    maxLength={6}
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="Masukkan 6 digit angka"
                    className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 text-sm font-mono tracking-widest text-slate-900 focus:outline-none focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kata Sandi Baru
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 6 karakter"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Konfirmasi Kata Sandi Baru
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi kata sandi baru"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700"
                />
              </div>

              <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showPassword}
                  onChange={() => setShowPassword(!showPassword)}
                  className="rounded text-emerald-800"
                />
                <span>Tampilkan Kata Sandi</span>
              </label>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => { setStep(1); setError(''); }}
                  className="px-4 py-2.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Ubah Tujuan
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 py-2.5 px-4 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-sm font-semibold transition-colors disabled:opacity-50"
                >
                  {loading ? 'Memproses...' : 'Reset Kata Sandi'}
                </button>
              </div>
            </form>
          )}

          {step === 3 && (
            <div className="p-6 rounded-xl bg-emerald-50 border border-emerald-200 text-center space-y-3">
              <HiCheckCircle className="w-12 h-12 text-emerald-700 mx-auto" />
              <p className="text-sm font-bold text-slate-900">Kata Sandi Berhasil Diubah</p>
              <p className="text-xs text-slate-600">
                Silakan masuk ke akun Volta Tenis Club menggunakan kata sandi baru Anda.
              </p>
              <button
                type="button"
                onClick={() => navigate('/login', { replace: true })}
                className="w-full py-2.5 px-4 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-sm font-semibold transition-colors"
              >
                Masuk Sekarang
              </button>
            </div>
          )}
        </div>

        <div className="border-t border-slate-100 pt-3 flex items-center justify-between text-xs text-slate-400">
          <span>Volta Tenis Club</span>
          <span>Medan, Indonesia</span>
        </div>
      </div>
    </div>
  );
};

export default ForgotPasswordPage;
