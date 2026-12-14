import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../config/api';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';
import BrandMark from '../../components/common/BrandMark';
import {
  HiUser,
  HiEnvelope,
  HiLockClosed,
  HiPhone,
  HiMapPin,
  HiShieldCheck,
  HiKey,
} from 'react-icons/hi2';

const AdminSetupPage = () => {
  const navigate = useNavigate();
  const { setupFirstAdmin } = useAuth();
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [alreadyInitialized, setAlreadyInitialized] = useState(false);
  const [requiresSetupKey, setRequiresSetupKey] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [formData, setFormData] = useState({
    displayName: '',
    email: '',
    phone: '',
    address: '',
    setupKey: '',
    password: '',
    confirmPassword: '',
  });

  useEffect(() => {
    let active = true;
    apiRequest('/api/auth/admin-setup-status')
      .then((res) => {
        if (!active) return;
        setAlreadyInitialized(Boolean(res?.hasAdmin));
        setRequiresSetupKey(res?.requiresSetupKey !== false);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setCheckingStatus(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.id]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!formData.displayName || !formData.email || !formData.password) {
      return setError('Nama, Email, dan Password wajib diisi.');
    }
    if (requiresSetupKey && !formData.setupKey.trim()) {
      return setError('Kode Otorisasi Server wajib diisi.');
    }
    if (formData.password !== formData.confirmPassword) {
      return setError('Password dan konfirmasi password tidak cocok.');
    }
    if (formData.password.length < 8) {
      return setError('Password minimal 8 karakter.');
    }

    setLoading(true);
    try {
      const status = await apiRequest('/api/auth/admin-setup-status');
      if (status?.hasAdmin) {
        setAlreadyInitialized(true);
        setError('Admin sudah terdaftar. Halaman ini hanya untuk setup pertama kali.');
        setLoading(false);
        return;
      }

      await setupFirstAdmin({
        displayName: formData.displayName,
        email: formData.email,
        phone: formData.phone || '',
        address: formData.address || '',
        password: formData.password,
        setupKey: formData.setupKey.trim(),
      });

      setSuccess(true);

      setTimeout(() => {
        navigate('/dashboard', { replace: true });
      }, 2000);
    } catch (err) {
      console.error('Error creating admin:', err);
      setError(err.message || 'Terjadi kesalahan saat membuat akun admin.');
    } finally {
      setLoading(false);
    }
  };

  if (checkingStatus) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F6F2]">
        <Spinner />
      </div>
    );
  }

  if (alreadyInitialized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F6F2] p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-[rgba(24,26,24,0.09)] p-8 text-center space-y-4">
          <div className="w-12 h-12 bg-[#EEF4F0] border border-[#BDD3C5] rounded-xl flex items-center justify-center mx-auto">
            <HiShieldCheck className="w-6 h-6 text-[#163D2B]" />
          </div>
          <h1 className="font-serif text-2xl font-normal text-[#181A18]">
            Portal Setup Awal Terkunci
          </h1>
          <p className="text-sm text-[#525652] leading-relaxed">
            Administrator utama sistem sudah terdaftar. Penambahan Admin atau Pelatih baru hanya dapat dilakukan melalui tautan undangan resmi.
          </p>
          <div className="pt-2 flex flex-col gap-2">
            <Link
              to="/login"
              className="w-full h-10 inline-flex items-center justify-center px-4 bg-[#163D2B] hover:bg-[#112F21] text-white rounded-lg text-sm font-medium transition-colors"
            >
              Masuk ke Portal Login
            </Link>
            <Link
              to="/"
              className="w-full h-10 inline-flex items-center justify-center px-4 bg-[#F4F2EC] hover:bg-[#EAE7DE] text-[#181A18] rounded-lg text-xs font-medium transition-colors"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F6F2] p-6">
        <div className="max-w-md w-full text-center space-y-4 bg-white rounded-2xl border border-[rgba(24,26,24,0.09)] p-8">
          <div className="w-14 h-14 bg-[#EEF4F0] border border-[#BDD3C5] rounded-xl flex items-center justify-center mx-auto">
            <HiShieldCheck className="w-7 h-7 text-[#163D2B]" />
          </div>
          <h1 className="font-serif text-3xl font-normal text-[#181A18]">Akun Admin Dibuat</h1>
          <p className="text-sm text-[#525652]">
            Akun admin untuk <strong>{formData.displayName}</strong> telah terdaftar. Mengarahkan ke dashboard.
          </p>
          <Spinner size="sm" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#F7F6F2] text-[#181A18]">
      {/* Left */}
      <div className="hidden lg:flex lg:w-1/2 bg-[#163D2B] text-[#FAF8F3] px-12 py-10 flex-col justify-between">
        <div>
          <Link to="/" className="inline-flex items-center">
            <BrandMark tone="dark" size="sm" subtitle="Setup Sistem Awal" />
          </Link>
        </div>

        <div className="max-w-md my-auto space-y-6">
          <div className="w-12 h-12 bg-white/10 rounded-xl flex items-center justify-center border border-white/15">
            <HiShieldCheck className="w-6 h-6 text-[#E5EDE8]" />
          </div>
          <h1 className="font-serif text-4xl font-normal tracking-tight">
            Setup Administrator Pertama
          </h1>
          <p className="text-[#D6E2DA] text-sm leading-relaxed">
            Buat akun administrator utama untuk mengelola jadwal operasional basecamp, daftar pelatih, anggota, dan pembayaran klub.
          </p>
          <ul className="space-y-2.5 pt-2 text-sm text-[#E5EDE8]">
            <li>Kelola operasional dan kuota basecamp</li>
            <li>Kelola keanggotaan member dan tim pelatih</li>
            <li>Verifikasi pembayaran paket dan sesi latihan</li>
            <li>Atur undangan privat admin dan pelatih baru</li>
          </ul>
        </div>

        <div className="flex items-center justify-between text-xs text-[#B8D1C2] pt-4 border-t border-white/15">
          <span>Volta Tenis Club</span>
          <span>Medan, Indonesia</span>
        </div>
      </div>

      {/* Right: Form */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12 bg-white">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden flex justify-center">
            <BrandMark size="sm" subtitle="Setup Awal" />
          </div>

          <div>
            <p className="text-xs font-medium text-[#5C412B] mb-1">
              Inisialisasi sistem
            </p>
            <h2 className="font-serif text-3xl font-normal text-[#181A18] tracking-tight">
              Buat Akun Admin
            </h2>
            <p className="mt-1.5 text-sm text-[#525652]">
              Isi data lengkap administrator utama sistem.
            </p>
          </div>

          {error && (
            <div className="bg-[#FCEEEE] border border-[#E7BDBD] text-[#8E2A2A] px-4 py-3 rounded-lg text-xs font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              id="displayName"
              label="Nama lengkap admin"
              placeholder="Contoh: Admin Volta"
              value={formData.displayName}
              onChange={handleChange}
              icon={HiUser}
              required
            />
            <Input
              id="email"
              label="Email admin"
              type="email"
              placeholder="admin@voltatenis.club"
              value={formData.email}
              onChange={handleChange}
              icon={HiEnvelope}
              required
            />
            <Input
              id="phone"
              label="Nomor handphone"
              type="tel"
              placeholder="08xxxxxxxxxx"
              value={formData.phone}
              onChange={handleChange}
              icon={HiPhone}
            />
            <Input
              id="address"
              label="Alamat"
              placeholder="Alamat lengkap admin"
              value={formData.address}
              onChange={handleChange}
              icon={HiMapPin}
            />
            {requiresSetupKey && (
              <Input
                id="setupKey"
                label="Kode otorisasi server (ADMIN_SETUP_KEY)"
                type="password"
                placeholder="Masukkan kode otorisasi server"
                value={formData.setupKey}
                onChange={handleChange}
                icon={HiKey}
                required
              />
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                id="password"
                label="Password"
                type="password"
                placeholder="Minimal 8 karakter"
                value={formData.password}
                onChange={handleChange}
                icon={HiLockClosed}
                required
              />
              <Input
                id="confirmPassword"
                label="Konfirmasi"
                type="password"
                placeholder="Ulangi password"
                value={formData.confirmPassword}
                onChange={handleChange}
                icon={HiLockClosed}
                required
              />
            </div>

            <Button type="submit" loading={loading} className="w-full" size="lg" variant="primary">
              <HiShieldCheck className="w-4 h-4" />
              <span>Buat Akun Admin</span>
            </Button>
          </form>

          <p className="text-center text-xs text-[#666B66]">
            Halaman ini hanya digunakan satu kali saat setup awal sistem.
          </p>
          <p className="text-center text-xs text-[#525652]">
            Sudah punya akun admin?{' '}
            <Link to="/login" className="font-medium text-[#163D2B] hover:underline">
              Masuk di sini
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default AdminSetupPage;
