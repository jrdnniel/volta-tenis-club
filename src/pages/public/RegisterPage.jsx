import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { ROLES } from '../../utils/constants';
import BrandMark from '../../components/common/BrandMark';
import { HiArrowLeft, HiEnvelope, HiClock, HiKey } from 'react-icons/hi2';

const RegisterPage = () => {
  const navigate = useNavigate();
  const { requestRegisterOtp, verifyRegisterOtp } = useAuth();

  const [otpId, setOtpId] = useState('');
  const [otpSentTo, setOtpSentTo] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [devHintCode, setDevHintCode] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  const formatCountdown = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (name === 'email' && otpSentTo && value.trim().toLowerCase() !== otpSentTo.toLowerCase()) {
      setOtpId('');
      setOtpSentTo('');
      setOtpCode('');
      setCountdown(0);
      setDevHintCode('');
      setInfoMsg('');
    }
  };

  const handleSendOtp = async () => {
    setError('');
    setInfoMsg('');

    if (!formData.name.trim() || !formData.email.trim()) {
      return setError('Isi Nama Lengkap dan Alamat Email terlebih dahulu untuk mengirim OTP.');
    }
    if (formData.password.length < 8) {
      return setError('Kata sandi minimal harus 8 karakter.');
    }
    if (formData.password !== formData.confirmPassword) {
      return setError('Konfirmasi kata sandi tidak cocok.');
    }

    setSendingOtp(true);
    try {
      const res = await requestRegisterOtp({
        name: formData.name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        password: formData.password,
        confirmPassword: formData.confirmPassword,
        channel: 'email',
        role: ROLES?.MEMBER || 'member',
      });
      setOtpId(res.otpId || '');
      setOtpSentTo(res.target || formData.email.trim().toLowerCase());
      setCountdown(res.expiresInSeconds || 300);
      setDevHintCode(res.devMode && res.devOtpCode ? res.devOtpCode : '');
      setInfoMsg(`Kode OTP 6 digit telah dikirim ke Gmail ${res.target || formData.email.trim()}.`);
    } catch (err) {
      if (err.code === 'auth/email-already-in-use') {
        setError('Email sudah terdaftar. Silakan gunakan email lain atau langsung masuk.');
      } else {
        setError(err.message || 'Gagal mengirim kode OTP. Silakan periksa data Anda.');
      }
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');

    if (formData.password.length < 8) {
      return setError('Kata sandi minimal harus 8 karakter.');
    }
    if (formData.password !== formData.confirmPassword) {
      return setError('Konfirmasi kata sandi tidak cocok.');
    }
    if (otpCode.trim().length !== 6) {
      return setError('Silakan klik "Kirim OTP" lalu masukkan 6 digit kode OTP dari Gmail Anda.');
    }

    setLoading(true);
    try {
      await verifyRegisterOtp({
        otpId,
        target: otpSentTo || formData.email.trim().toLowerCase(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        channel: 'email',
        otpCode: otpCode.trim(),
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Kode OTP tidak sesuai atau telah kedaluwarsa (batas waktu 5 menit).');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F7F6F2] text-[#181A18] antialiased font-sans selection:bg-[#163D2B] selection:text-[#FAF8F3]">
      {/* KOLOM KIRI */}
      <div className="hidden lg:flex lg:w-1/2 bg-[#F4F2EC] px-10 xl:px-14 py-8 flex-col justify-between border-r border-[rgba(24,26,24,0.09)]">
        <div>
          <Link to="/" className="inline-flex items-center">
            <BrandMark size="sm" subtitle="Training Club" />
          </Link>
        </div>

        <div className="max-w-md my-auto py-8">
          <p className="text-xs font-medium text-[#163D2B] mb-2">
            Pendaftaran keanggotaan member
          </p>

          <h1 className="font-serif text-4xl xl:text-[44px] font-normal text-[#181A18] tracking-tight leading-[1.1] mb-4">
            Langkah awal menuju sesi latihan yang terarah
          </h1>

          <p className="text-sm text-[#525652] leading-relaxed mb-8 max-w-sm">
            Daftar menjadi anggota Volta Tenis Club menggunakan verifikasi Gmail OTP untuk langsung memilih paket latihan dan jadwal bersama pelatih.
          </p>

          <div className="bg-white border border-[rgba(24,26,24,0.09)] rounded-xl p-5 max-w-sm">
            <p className="text-xs font-medium text-[#163D2B] mb-1">
              Keuntungan keanggotaan
            </p>
            <p className="text-sm font-medium text-[#181A18] leading-snug mb-1.5">
              Pemesanan Jadwal &amp; Pelatih Resmi
            </p>
            <p className="text-xs text-[#666B66] leading-relaxed">
              Pilih lapangan basecamp atau Out Basecamp, kelola paket 1x hingga 30x sesi, dan pantau status latihan secara langsung.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-[#666B66] pt-4 border-t border-[rgba(24,26,24,0.08)]">
          <span>Volta Tenis Club</span>
          <span>Medan, Indonesia</span>
        </div>
      </div>

      {/* KOLOM KANAN: FORMULIR REGISTER */}
      <div className="w-full lg:w-1/2 bg-white px-6 sm:px-10 xl:px-14 py-8 flex flex-col justify-between min-h-screen">
        <div className="flex items-center justify-between">
          <Link to="/" className="lg:hidden inline-flex items-center">
            <BrandMark size="sm" subtitle="Medan" />
          </Link>
          <Link
            to="/"
            className="ml-auto inline-flex items-center gap-1.5 text-xs font-medium text-[#525652] hover:text-[#181A18] transition-colors px-3 py-1.5 rounded-lg hover:bg-[#F4F2EC]"
          >
            <HiArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Beranda</span>
          </Link>
        </div>

        <div className="w-full max-w-md mx-auto my-auto py-6">
          <p className="text-xs font-medium text-[#666B66] mb-1.5">
            Registrasi member baru
          </p>

          <h2 className="font-serif text-3xl font-normal text-[#181A18] tracking-tight mb-1.5">
            Buat Akun Member
          </h2>

          <p className="text-sm text-[#525652] leading-relaxed mb-5">
            Lengkapi data diri Anda dan verifikasi dengan kode OTP Gmail 6 digit.
          </p>

          {error && (
            <div className="mb-3.5 p-3 rounded-lg bg-[#FCEEEE] border border-[#E7BDBD] text-[#8E2A2A] text-xs font-medium leading-relaxed">
              {error}
            </div>
          )}
          {infoMsg && (
            <div className="mb-3.5 p-3 rounded-lg bg-[#EEF4F0] border border-[#BDD3C5] text-[#163D2B] text-xs font-medium leading-relaxed">
              {infoMsg}
            </div>
          )}

          <form onSubmit={handleVerifyOtp} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="reg-name" className="block text-xs font-medium text-[#181A18] mb-1">
                  Nama lengkap
                </label>
                <input
                  id="reg-name"
                  type="text"
                  name="name"
                  required
                  placeholder="Nama lengkap Anda"
                  value={formData.name}
                  onChange={handleChange}
                  className="w-full h-10 px-3.5 rounded-lg border border-[rgba(24,26,24,0.16)] bg-white text-sm text-[#181A18] placeholder-[#8A908A] focus:outline-none focus:border-[#163D2B] focus:ring-1 focus:ring-[#163D2B] transition-colors"
                />
              </div>

              <div>
                <label htmlFor="reg-phone" className="block text-xs font-medium text-[#181A18] mb-1">
                  Nomor WhatsApp
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  name="phone"
                  required
                  placeholder="0812xxxxxxx"
                  value={formData.phone}
                  onChange={handleChange}
                  className="w-full h-10 px-3.5 rounded-lg border border-[rgba(24,26,24,0.16)] bg-white text-sm font-mono tabular-nums text-[#181A18] placeholder-[#8A908A] placeholder:font-sans focus:outline-none focus:border-[#163D2B] focus:ring-1 focus:ring-[#163D2B] transition-colors"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-xs font-medium text-[#181A18] mb-1">
                Alamat email (Gmail)
              </label>
              <input
                id="reg-email"
                type="email"
                name="email"
                required
                placeholder="nama@gmail.com"
                value={formData.email}
                onChange={handleChange}
                className="w-full h-10 px-3.5 rounded-lg border border-[rgba(24,26,24,0.16)] bg-white text-sm text-[#181A18] placeholder-[#8A908A] focus:outline-none focus:border-[#163D2B] focus:ring-1 focus:ring-[#163D2B] transition-colors"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="reg-password" className="block text-xs font-medium text-[#181A18] mb-1">
                  Kata sandi
                </label>
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  required
                  placeholder="Minimal 8 karakter"
                  value={formData.password}
                  onChange={handleChange}
                  className="w-full h-10 px-3.5 rounded-lg border border-[rgba(24,26,24,0.16)] bg-white text-sm text-[#181A18] placeholder-[#8A908A] focus:outline-none focus:border-[#163D2B] focus:ring-1 focus:ring-[#163D2B] transition-colors"
                />
              </div>

              <div>
                <label htmlFor="reg-confirm" className="block text-xs font-medium text-[#181A18] mb-1">
                  Konfirmasi sandi
                </label>
                <input
                  id="reg-confirm"
                  type={showPassword ? 'text' : 'password'}
                  name="confirmPassword"
                  required
                  placeholder="Ulangi kata sandi"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  className="w-full h-10 px-3.5 rounded-lg border border-[rgba(24,26,24,0.16)] bg-white text-sm text-[#181A18] placeholder-[#8A908A] focus:outline-none focus:border-[#163D2B] focus:ring-1 focus:ring-[#163D2B] transition-colors"
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs pt-0.5">
              <label className="flex items-center gap-2 cursor-pointer text-[#525652] select-none">
                <input
                  type="checkbox"
                  checked={showPassword}
                  onChange={() => setShowPassword(!showPassword)}
                  className="rounded border-[rgba(24,26,24,0.25)] text-[#163D2B] focus:ring-[#163D2B]"
                />
                <span>Tampilkan kata sandi</span>
              </label>
            </div>

            {/* Kode OTP Gmail */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="reg-otp" className="block text-xs font-medium text-[#181A18]">
                  Kode OTP Gmail
                </label>
                {countdown > 0 && (
                  <span className="inline-flex items-center gap-1 text-xs font-mono tabular-nums font-medium text-[#163D2B]">
                    <HiClock className="w-3.5 h-3.5" />
                    {formatCountdown(countdown)}
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <HiKey className="w-4 h-4 text-[#8A908A] absolute left-3 top-3" />
                  <input
                    id="reg-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    placeholder="Kode OTP 6 digit Gmail"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                    className="w-full h-10 pl-9 pr-3 rounded-lg border border-[rgba(24,26,24,0.16)] bg-white text-sm font-mono tabular-nums tracking-[0.2em] text-[#181A18] placeholder-[#8A908A] placeholder:font-sans placeholder:tracking-normal focus:outline-none focus:border-[#163D2B] focus:ring-1 focus:ring-[#163D2B] transition-colors"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={sendingOtp || countdown > 240}
                  className="h-10 px-3.5 rounded-lg border border-[#163D2B] bg-[#EEF4F0] hover:bg-[#E1ECE5] text-[#163D2B] text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-50"
                >
                  {sendingOtp ? 'Mengirim...' : otpSentTo ? 'Kirim ulang' : 'Kirim OTP'}
                </button>
              </div>
              <p className="text-xs text-[#666B66] mt-1.5 flex items-center gap-1.5">
                <HiEnvelope className="w-3.5 h-3.5 shrink-0" />
                <span>Kode verifikasi 6 digit dikirim hanya ke Gmail Anda.</span>
              </p>
              {devHintCode && (
                <p className="mt-1.5 font-mono tabular-nums text-xs bg-[#EEF4F0] px-2.5 py-1.5 rounded-lg border border-[#BDD3C5] text-[#163D2B]">
                  Mode uji lokal — Kode OTP: <strong>{devHintCode}</strong>
                </p>
              )}
            </div>

            <div className="pt-1">
              <button
                type="submit"
                disabled={loading}
                className="w-full h-10 px-4 bg-[#163D2B] hover:bg-[#112F21] text-white rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading && (
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                )}
                <span>Daftar Jadi Member</span>
              </button>
            </div>
          </form>

          <div className="mt-5 text-center border-t border-[rgba(24,26,24,0.09)] pt-3.5">
            <p className="text-xs text-[#525652]">
              Sudah memiliki akun member?{' '}
              <Link
                to="/login"
                className="text-[#163D2B] font-medium hover:underline underline-offset-2"
              >
                Masuk di sini
              </Link>
            </p>
          </div>
        </div>

        <div className="border-t border-[rgba(24,26,24,0.08)] pt-4 flex flex-col sm:flex-row items-center justify-between text-xs text-[#666B66] gap-1">
          <span>Volta Tenis Club · Klub Pelatihan Tenis Resmi</span>
          <span>Medan, Indonesia</span>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;
