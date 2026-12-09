import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import BrandMark from '../../components/common/BrandMark';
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

  const [step, setStep] = useState(1);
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
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F7F6F2] text-[#181A18] antialiased font-sans">
      <div className="hidden lg:flex lg:w-1/2 bg-[#F4F2EC] px-10 xl:px-14 py-8 flex-col justify-between border-r border-[rgba(24,26,24,0.09)]">
        <div>
          <Link to="/" className="inline-flex items-center">
            <BrandMark size="sm" subtitle="Training Club" />
          </Link>
        </div>
        <div className="max-w-md my-auto py-8">
          <p className="text-xs font-medium text-[#163D2B] mb-2">
            Pemulihan akun OTP 6-digit
          </p>
          <h1 className="font-serif text-4xl font-normal text-[#181A18] tracking-tight leading-[1.1] mb-4">
            Atur ulang kata sandi dengan verifikasi aman
          </h1>
          <p className="text-sm text-[#525652] leading-relaxed max-w-sm">
            Verifikasi identitas Anda melalui Email atau WhatsApp menggunakan kode OTP sekali pakai dengan masa aktif 5 menit.
          </p>
        </div>
        <div className="flex items-center justify-between text-xs text-[#666B66] pt-4 border-t border-[rgba(24,26,24,0.08)]">
          <span>Keamanan Akun Member &amp; Pelatih</span>
          <span>Volta Tenis Club</span>
        </div>
      </div>

      <div className="w-full lg:w-1/2 bg-white px-6 sm:px-10 xl:px-14 py-8 flex flex-col justify-between min-h-screen">
        <div className="flex items-center justify-between">
          <Link to="/" className="lg:hidden inline-flex items-center">
            <BrandMark size="sm" subtitle="Medan" />
          </Link>
          <Link
            to="/login"
            className="ml-auto inline-flex items-center gap-1.5 text-xs font-medium text-[#525652] hover:text-[#181A18] transition-colors px-3 py-1.5 rounded-lg hover:bg-[#F4F2EC]"
          >
            <HiArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Halaman Masuk</span>
          </Link>
        </div>

        <div className="w-full max-w-md mx-auto my-auto py-6">
          <p className="text-xs font-medium text-[#666B66] mb-1.5">
            Lupa kata sandi
          </p>
          <h2 className="font-serif text-3xl font-normal text-[#181A18] tracking-tight mb-3">
            {step === 1 && 'Kirim Kode Verifikasi OTP'}
            {step === 2 && 'Masukkan OTP & Sandi Baru'}
            {step === 3 && 'Kata Sandi Diperbarui'}
          </h2>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-[#FCEEEE] border border-[#E7BDBD] text-[#8E2A2A] text-xs font-medium leading-relaxed">
              {error}
            </div>
          )}

          {step === 1 && (
            <form onSubmit={handleRequestOtp} className="space-y-4">
              <p className="text-sm text-[#525652] leading-relaxed">
                Pilih saluran pengiriman OTP dan masukkan Email atau nomor WhatsApp akun Anda yang terdaftar.
              </p>

              <div>
                <label className="block text-xs font-medium text-[#181A18] mb-1.5">
                  Saluran pengiriman OTP
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setChannel('email')}
                    className={`h-10 flex items-center justify-center gap-2 px-3 rounded-lg border text-xs font-medium transition-colors ${
                      channel === 'email'
                        ? 'bg-[#EEF4F0] border-[#163D2B] text-[#163D2B]'
                        : 'bg-white border-[rgba(24,26,24,0.16)] text-[#525652] hover:bg-[#F7F6F2]'
                    }`}
                  >
                    <HiEnvelope className="w-4 h-4" />
                    <span>Email (SMTP)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setChannel('whatsapp')}
                    className={`h-10 flex items-center justify-center gap-2 px-3 rounded-lg border text-xs font-medium transition-colors ${
                      channel === 'whatsapp'
                        ? 'bg-[#EEF4F0] border-[#163D2B] text-[#163D2B]'
                        : 'bg-white border-[rgba(24,26,24,0.16)] text-[#525652] hover:bg-[#F7F6F2]'
                    }`}
                  >
                    <HiDevicePhoneMobile className="w-4 h-4" />
                    <span>WhatsApp</span>
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="fp-ident" className="block text-xs font-medium text-[#181A18] mb-1.5">
                  {channel === 'whatsapp' ? 'Nomor WhatsApp atau email terdaftar' : 'Email terdaftar'}
                </label>
                <input
                  id="fp-ident"
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={channel === 'whatsapp' ? '0812xxxxxxx atau nama@email.com' : 'nama@email.com'}
                  className="w-full h-10 px-3.5 rounded-lg border border-[rgba(24,26,24,0.16)] bg-white text-sm text-[#181A18] placeholder-[#8A908A] focus:outline-none focus:border-[#163D2B] focus:ring-1 focus:ring-[#163D2B] transition-colors"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-10 px-4 bg-[#163D2B] hover:bg-[#112F21] text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
              >
                {loading ? 'Mengirim OTP...' : 'Kirim Kode OTP 6 Digit'}
              </button>
            </form>
          )}

          {step === 2 && (
            <form onSubmit={handleResetSubmit} className="space-y-3.5">
              <div className="p-3.5 rounded-lg bg-[#EEF4F0] border border-[#BDD3C5] text-xs text-[#163D2B] space-y-1.5">
                <p>
                  Kode OTP 6 digit telah dikirim ke <strong>{targetMasked}</strong> ({channel === 'whatsapp' ? 'WhatsApp' : 'Email'}).
                </p>
                <div className="flex items-center justify-between pt-1">
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums font-medium">
                    <HiClock className="w-3.5 h-3.5" />
                    Batas waktu: {formatCountdown(countdown)}
                  </span>
                  <button
                    type="button"
                    disabled={countdown > 240 || loading}
                    onClick={handleRequestOtp}
                    className="text-[#163D2B] underline font-medium disabled:opacity-40"
                  >
                    Kirim Ulang OTP
                  </button>
                </div>
                {devHintCode && (
                  <p className="pt-1 font-mono tabular-nums text-xs text-[#163D2B] bg-white px-2.5 py-1 rounded border border-[#BDD3C5]">
                    Mode Uji Lokal — Kode OTP: <strong>{devHintCode}</strong>
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="fp-otp" className="block text-xs font-medium text-[#181A18] mb-1">
                  Kode OTP (6 digit)
                </label>
                <div className="relative">
                  <HiKey className="w-4 h-4 text-[#8A908A] absolute left-3 top-3" />
                  <input
                    id="fp-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="Masukkan 6 digit angka"
                    className="w-full h-10 pl-9 pr-3 rounded-lg border border-[rgba(24,26,24,0.16)] text-sm font-mono tabular-nums tracking-[0.2em] text-[#181A18] placeholder:font-sans placeholder:tracking-normal focus:outline-none focus:border-[#163D2B] focus:ring-1 focus:ring-[#163D2B]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="fp-pass" className="block text-xs font-medium text-[#181A18] mb-1">
                  Kata sandi baru
                </label>
                <input
                  id="fp-pass"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full h-10 px-3.5 rounded-lg border border-[rgba(24,26,24,0.16)] text-sm text-[#181A18] focus:outline-none focus:border-[#163D2B] focus:ring-1 focus:ring-[#163D2B]"
                />
              </div>

              <div>
                <label htmlFor="fp-confirm" className="block text-xs font-medium text-[#181A18] mb-1">
                  Konfirmasi kata sandi baru
                </label>
                <input
                  id="fp-confirm"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi kata sandi baru"
                  className="w-full h-10 px-3.5 rounded-lg border border-[rgba(24,26,24,0.16)] text-sm text-[#181A18] focus:outline-none focus:border-[#163D2B] focus:ring-1 focus:ring-[#163D2B]"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-[#525652] cursor-pointer">
                <input
                  type="checkbox"
                  checked={showPassword}
                  onChange={() => setShowPassword(!showPassword)}
                  className="rounded border-[rgba(24,26,24,0.25)] text-[#163D2B]"
                />
                <span>Tampilkan kata sandi</span>
              </label>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => { setStep(1); setError(''); }}
                  className="h-10 px-4 rounded-lg border border-[rgba(24,26,24,0.16)] text-xs font-medium text-[#525652] hover:bg-[#F7F6F2]"
                >
                  Ubah tujuan
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 h-10 px-4 bg-[#163D2B] hover:bg-[#112F21] text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                >
                  {loading ? 'Memproses...' : 'Reset Kata Sandi'}
                </button>
              </div>
            </form>
          )}

          {step === 3 && (
            <div className="p-6 rounded-xl bg-[#EEF4F0] border border-[#BDD3C5] text-center space-y-3">
              <HiCheckCircle className="w-10 h-10 text-[#163D2B] mx-auto" />
              <p className="text-sm font-medium text-[#181A18]">Kata Sandi Berhasil Diubah</p>
              <p className="text-xs text-[#525652]">
                Silakan masuk ke akun Volta Tenis Club menggunakan kata sandi baru Anda.
              </p>
              <button
                type="button"
                onClick={() => navigate('/login', { replace: true })}
                className="w-full h-10 px-4 bg-[#163D2B] hover:bg-[#112F21] text-white rounded-lg text-sm font-medium transition-colors"
              >
                Masuk Sekarang
              </button>
            </div>
          )}
        </div>

        <div className="border-t border-[rgba(24,26,24,0.08)] pt-4 flex items-center justify-between text-xs text-[#666B66]">
          <span>Volta Tenis Club</span>
          <span>Medan, Indonesia</span>
        </div>
      </div>
    </div>
  );
};

export default ForgotPasswordPage;
