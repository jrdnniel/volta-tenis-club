import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import BrandMark from '../../components/common/BrandMark';
import { HiArrowLeft } from 'react-icons/hi2';

const LoginPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const from = location.state?.from?.pathname || '/dashboard';

  const [formData, setFormData] = useState({
    identifier: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(formData.identifier.trim(), formData.password);
      navigate(from, { replace: true });
    } catch (err) {
      switch (err.code) {
        case 'auth/user-not-found':
        case 'auth/wrong-password':
        case 'auth/invalid-credential':
          setError('Email / nomor HP atau kata sandi yang Anda masukkan salah.');
          break;
        case 'auth/too-many-requests':
          setError('Terlalu banyak percobaan gagal. Silakan coba beberapa saat lagi.');
          break;
        default:
          setError(err.message || 'Gagal masuk. Periksa kembali koneksi atau data akun Anda.');
      }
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
            Portal Volta Tennis Club
          </p>

          <h1 className="font-serif text-4xl xl:text-[44px] font-normal text-[#181A18] tracking-tight leading-[1.1] mb-4">
            Setiap sesi terbaik dimulai dari jadwal yang teratur
          </h1>

          <p className="text-sm text-[#525652] leading-relaxed mb-8 max-w-sm">
            Kelola jadwal latihan bersama pelatih berlisensi, pantau sisa kuota paket, dan cek penugasan lapangan Volta dalam satu tempat.
          </p>

          <div className="bg-white border border-[rgba(24,26,24,0.09)] rounded-xl p-5 max-w-sm">
            <p className="text-xs font-medium text-[#163D2B] mb-1">
              Sistem latihan terpadu
            </p>
            <p className="text-sm font-medium text-[#181A18] leading-snug mb-1.5">
              Basecamp Kosek, Emerald, Karya &amp; Out Basecamp
            </p>
            <p className="text-xs text-[#666B66] leading-relaxed">
              Slot sesi kelipatan 30 menit dengan verifikasi ketersediaan pelatih dan aturan cuaca lapangan yang transparan.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-[#666B66] pt-4 border-t border-[rgba(24,26,24,0.08)]">
          <span>Volta Tenis Club</span>
          <span>Medan, Indonesia</span>
        </div>
      </div>

      {/* KOLOM KANAN: FORMULIR LOGIN */}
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

        <div className="w-full max-w-sm mx-auto my-auto py-8">
          <p className="text-xs font-medium text-[#666B66] mb-1.5">
            Akses member &amp; staf
          </p>

          <h2 className="font-serif text-3xl font-normal text-[#181A18] tracking-tight mb-2">
            Masuk Akun
          </h2>

          <p className="text-sm text-[#525652] leading-relaxed mb-6">
            Masukkan email atau nomor WhatsApp yang terdaftar untuk mengakses dashboard.
          </p>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-[#FCEEEE] border border-[#E7BDBD] text-[#8E2A2A] text-xs font-medium leading-relaxed">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="identifier" className="block text-xs font-medium text-[#181A18] mb-1.5">
                Email atau nomor HP
              </label>
              <input
                id="identifier"
                type="text"
                name="identifier"
                required
                placeholder="nama@email.com atau 0812xxxxxxx"
                value={formData.identifier}
                onChange={handleChange}
                className="w-full h-10 px-3.5 rounded-lg border border-[rgba(24,26,24,0.16)] bg-white text-sm text-[#181A18] placeholder-[#8A908A] focus:outline-none focus:border-[#163D2B] focus:ring-1 focus:ring-[#163D2B] transition-colors"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="password" className="block text-xs font-medium text-[#181A18]">
                  Kata sandi
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-[#163D2B] hover:underline underline-offset-2"
                >
                  Lupa kata sandi
                </Link>
              </div>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  required
                  placeholder="Masukkan kata sandi"
                  value={formData.password}
                  onChange={handleChange}
                  className="w-full h-10 pl-3.5 pr-14 rounded-lg border border-[rgba(24,26,24,0.16)] bg-white text-sm text-[#181A18] placeholder-[#8A908A] focus:outline-none focus:border-[#163D2B] focus:ring-1 focus:ring-[#163D2B] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-xs font-medium text-[#666B66] hover:text-[#181A18] transition-colors"
                >
                  {showPassword ? 'Tutup' : 'Lihat'}
                </button>
              </div>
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
                <span>Masuk ke Dashboard</span>
              </button>
            </div>
          </form>

          <div className="mt-6 text-center border-t border-[rgba(24,26,24,0.09)] pt-4">
            <p className="text-xs text-[#525652]">
              Belum terdaftar sebagai anggota klub?{' '}
              <Link
                to="/register"
                className="text-[#163D2B] font-medium hover:underline underline-offset-2"
              >
                Daftar member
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

export default LoginPage;
