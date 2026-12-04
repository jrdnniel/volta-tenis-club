import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../config/api';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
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

    // Validasi
    if (!formData.displayName || !formData.email || !formData.password) {
      return setError('Nama, Email, dan Password wajib diisi.');
    }
    if (requiresSetupKey && !formData.setupKey.trim()) {
      return setError('Kode Otorisasi Server wajib diisi.');
    }
    if (formData.password !== formData.confirmPassword) {
      return setError('Password dan konfirmasi password tidak cocok.');
    }
    if (formData.password.length < 6) {
      return setError('Password minimal 6 karakter.');
    }

    setLoading(true);
    try {
      const status = await apiRequest('/api/auth/admin-setup-status');
      if (status?.hasAdmin) {
        setAlreadyInitialized(true);
        setError('Admin sudah ada! Halaman ini hanya untuk setup pertama kali.');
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

      // Redirect ke dashboard setelah 2 detik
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
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (alreadyInitialized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4 shadow-sm">
          <div className="w-16 h-16 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-center mx-auto">
            <HiShieldCheck className="w-8 h-8 text-emerald-700" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">Portal Setup Awal Terkunci</h1>
          <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
            Administrator utama sistem sudah terdaftar. Penambahan Admin atau Pelatih baru hanya dapat dilakukan secara privat melalui Tautan Undangan Resmi dari Super Admin.
          </p>
          <div className="pt-2 flex flex-col gap-2">
            <Link
              to="/login"
              className="w-full py-2.5 px-4 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-sm font-semibold transition-colors"
            >
              Masuk ke Portal Login
            </Link>
            <Link
              to="/"
              className="w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors"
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
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full text-center space-y-5">
          <div className="w-20 h-20 bg-court-100 rounded-full flex items-center justify-center mx-auto">
            <HiShieldCheck className="w-10 h-10 text-court-600" />
          </div>
          <h1 className="text-3xl font-bold text-slate-900">Admin Berhasil Dibuat!</h1>
          <p className="text-slate-500">
            Akun admin untuk <strong>{formData.displayName}</strong> telah berhasil dibuat.
            Anda akan diarahkan ke Dashboard...
          </p>
          <div className="w-8 h-8 border-4 border-court-500 border-t-transparent rounded-full animate-spin mx-auto" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex">
      {/* Left: Decorative */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden items-center justify-center p-12">
        <div className="absolute inset-0 bg-gradient-to-br from-slate-800 via-slate-900 to-court-900" />
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48Y2lyY2xlIGN4PSIzMCIgY3k9IjMwIiByPSIxLjUiIGZpbGw9InJnYmEoMjU1LDI1NSwyNTUsMC4wNSkiLz48L3N2Zz4=')] opacity-60" />

        <div className="relative max-w-md text-white space-y-6">
          <div className="w-16 h-16 bg-clay-500/20 backdrop-blur-sm rounded-xl flex items-center justify-center border border-clay-500/30">
            <HiShieldCheck className="w-8 h-8 text-clay-400" />
          </div>
          <h1 className="text-4xl font-bold tracking-tight">
            Setup Admin
          </h1>
          <p className="text-slate-300 text-lg leading-relaxed">
            Buat akun administrator pertama untuk mengelola seluruh sistem Volta Tenis Club.
          </p>
          <div className="space-y-3 pt-2">
            {[
              'Kelola semua lapangan tenis',
              'Kelola anggota & pelatih',
              'Kelola iuran & pembayaran',
              'Lihat semua jadwal & booking',
            ].map((item) => (
              <div key={item} className="flex items-center gap-2.5">
                <div className="w-1.5 h-1.5 rounded-full bg-clay-400" />
                <span className="text-sm text-slate-300">{item}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right: Form */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12 bg-slate-50">
        <div className="w-full max-w-md space-y-7">
          {/* Mobile header */}
          <div className="lg:hidden flex items-center justify-center gap-2.5">
            <div className="w-11 h-11 bg-court-600 rounded-xl flex items-center justify-center shadow-lg shadow-court-600/30">
              <span className="text-white font-black text-lg">V</span>
            </div>
            <span className="font-extrabold text-xl text-slate-900 tracking-tight">
              VOLTA TENIS
            </span>
          </div>

          <div className="text-center lg:text-left">
            <div className="flex items-center gap-2 justify-center lg:justify-start mb-2">
              <HiShieldCheck className="w-5 h-5 text-clay-500" />
              <span className="text-xs font-bold text-clay-500 uppercase tracking-widest">
                Setup Awal
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Buat Akun Admin
            </h2>
            <p className="mt-2 text-slate-500">
              Isi data lengkap administrator sistem.
            </p>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm animate-in">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              id="displayName"
              label="Nama Lengkap Admin"
              placeholder="Contoh: Admin Volta"
              value={formData.displayName}
              onChange={handleChange}
              icon={HiUser}
              required
            />
            <Input
              id="email"
              label="Email Admin"
              type="email"
              placeholder="admin@voltatenis.club"
              value={formData.email}
              onChange={handleChange}
              icon={HiEnvelope}
              required
            />
            <Input
              id="phone"
              label="No. Handphone"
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
                label="Kode Otorisasi Server (ADMIN_SETUP_KEY)"
                type="password"
                placeholder="Masukkan kode rahasia pemilik server"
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
                placeholder="Min. 6 karakter"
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

            <Button type="submit" loading={loading} className="w-full" size="lg" variant="cta">
              <HiShieldCheck className="w-5 h-5" />
              Buat Akun Admin
            </Button>
          </form>

          <p className="text-center text-sm text-slate-400">
            Halaman ini hanya digunakan satu kali saat setup awal sistem.
          </p>
          <p className="text-center text-sm text-slate-500">
            Sudah punya akun admin?{' '}
            <Link to="/login" className="font-bold text-court-600 hover:text-court-500 transition-colors">
              Masuk di sini
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default AdminSetupPage;

