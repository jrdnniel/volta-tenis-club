import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import * as inviteService from '../../services/inviteService';
import { useAuth } from '../../contexts/AuthContext';
import BrandMark from '../../components/common/BrandMark';
import {
  HiArrowUpRight,
  HiArrowLeft,
  HiCheckCircle,
  HiExclamationTriangle,
  HiShieldCheck,
} from 'react-icons/hi2';
import Spinner from '../../components/common/Spinner';

const AdminInvitePage = () => {
  const { token: paramToken } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { register } = useAuth();

  const inviteToken = paramToken || searchParams.get('token') || '';

  const [verifying, setVerifying] = useState(true);
  const [inviteData, setInviteData] = useState(null);
  const [tokenError, setTokenError] = useState('');

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    specialty: '',
    experienceYears: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const verifyInvite = async () => {
      if (!inviteToken) {
        setTokenError(
          'Halaman pendaftaran Admin & Pelatih bersifat privat dan tertutup untuk publik. Anda memerlukan tautan undangan resmi dari Super Admin.'
        );
        setVerifying(false);
        return;
      }

      try {
        const validateFn =
          inviteService.validateInviteToken ||
          inviteService.verifyInvite ||
          inviteService.getInviteByToken;

        if (validateFn) {
          const data = await validateFn(inviteToken);
          if (!data || data.isUsed || data.used || data.status === 'used' || data.status === 'expired') {
            setTokenError('Tautan undangan tidak valid atau telah kedaluwarsa. Silakan hubungi Admin Volta Tennis Club.');
          } else {
            setInviteData(data);
            if (data.targetName) {
              setFormData((prev) => ({ ...prev, name: prev.name || data.targetName }));
            }
          }
        } else {
          setTokenError('Layanan validasi undangan tidak tersedia.');
        }
      } catch (err) {
        setTokenError(err.message || 'Tautan undangan tidak valid atau telah kedaluwarsa. Silakan hubungi Admin Volta Tennis Club.');
      } finally {
        setVerifying(false);
      }
    };

    verifyInvite();
  }, [inviteToken]);

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const isCoachInvite = inviteData?.role === 'coach';
  const roleTitle = isCoachInvite ? 'Pelatih Resmi' : 'Administrator';

  const handleSubmit = async (e) => {
    e?.preventDefault();
    setSubmitError('');

    if (formData.password.length < 8) {
      return setSubmitError('Kata sandi minimal harus 8 karakter.');
    }
    if (formData.password !== formData.confirmPassword) {
      return setSubmitError('Konfirmasi kata sandi tidak cocok.');
    }

    setSubmitting(true);
    try {
      await register({
        name: formData.name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        password: formData.password,
        confirmPassword: formData.confirmPassword,
        inviteToken,
        specialty: formData.specialty,
        experienceYears: formData.experienceYears,
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setSubmitError(err.message || 'Gagal mengaktifkan akun undangan. Silakan periksa kembali data Anda.');
    } finally {
      setSubmitting(false);
    }
  };

  if (verifying) {
    return (
      <div className="min-h-screen bg-[#F7F6F2] flex items-center justify-center">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F7F6F2] text-[#181A18] antialiased font-sans selection:bg-[#163D2B] selection:text-[#FAF8F3]">
      {/* Left Column */}
      <div className="hidden lg:flex lg:w-1/2 bg-[#F4F2EC] px-10 xl:px-14 py-8 flex-col justify-between border-r border-[rgba(24,26,24,0.09)]">
        <div>
          <Link to="/" className="inline-flex items-center">
            <BrandMark
              size="sm"
              subtitle={isCoachInvite ? 'Portal Aktivasi Pelatih' : 'Portal Administrator'}
            />
          </Link>
        </div>

        <div className="my-auto py-8 max-w-md">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#163D2B] mb-3">
            <HiShieldCheck className="w-4 h-4 shrink-0" />
            <span>Akses undangan privat resmi</span>
          </div>

          <h1 className="font-serif text-4xl xl:text-[44px] font-normal text-[#181A18] tracking-tight leading-[1.1] mb-4">
            {isCoachInvite
              ? 'Membina pemain bersama klub dengan integritas'
              : 'Kelola operasional klub dengan standar terpercaya'}
          </h1>

          <p className="text-sm text-[#525652] leading-relaxed mb-8 max-w-sm">
            {isCoachInvite
              ? 'Portal aktivasi khusus Pelatih resmi Volta Tenis Club. Hanya penerima tautan undangan privat yang dapat mengaktifkan akun.'
              : 'Portal aktivasi khusus Administrator Volta Tenis Club. Hanya penerima tautan undangan privat yang dapat mengaktifkan akses.'}
          </p>

          <div className="bg-white border border-[rgba(24,26,24,0.09)] rounded-xl p-5 max-w-sm">
            <p className="text-xs font-medium text-[#163D2B] mb-1">
              Undangan privat terverifikasi
            </p>
            <h3 className="text-sm font-medium text-[#181A18] leading-snug mb-1.5">
              {isCoachInvite ? 'Aktivasi Akun Pelatih' : 'Akses Penuh Manajemen'}
            </h3>
            <p className="text-xs text-[#666B66] leading-relaxed mb-3">
              Dilindungi oleh tautan undangan privat sekali pakai berbatas waktu.
            </p>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#163D2B] bg-[#EEF4F0] border border-[#BDD3C5] rounded-md px-2.5 py-1">
              <HiCheckCircle className="w-4 h-4" />
              <span>Tautan terverifikasi</span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-[#666B66] pt-4 border-t border-[rgba(24,26,24,0.08)]">
          <span>Volta Tenis Club</span>
          <span>Medan, Indonesia</span>
        </div>
      </div>

      {/* Right Column */}
      <div className="w-full lg:w-1/2 bg-white px-6 sm:px-10 xl:px-14 py-8 flex flex-col justify-between min-h-screen">
        <div className="flex items-center justify-between">
          <Link to="/" className="lg:hidden inline-flex items-center">
            <BrandMark size="sm" subtitle={roleTitle} />
          </Link>
          <Link
            to="/"
            className="ml-auto inline-flex items-center gap-1.5 text-xs font-medium text-[#525652] hover:text-[#181A18] transition-colors px-3 py-1.5 rounded-lg hover:bg-[#F4F2EC]"
          >
            <HiArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Beranda</span>
          </Link>
        </div>

        <div className="w-full max-w-sm mx-auto my-auto py-6">
          {tokenError ? (
            <div className="text-center py-6">
              <div className="w-12 h-12 rounded-xl bg-[#FCEEEE] border border-[#E7BDBD] flex items-center justify-center mx-auto mb-4 text-[#9B2C2C]">
                <HiExclamationTriangle className="w-6 h-6" />
              </div>
              <h2 className="font-serif text-2xl font-normal text-[#181A18] mb-2">
                Akses Terbatas
              </h2>
              <p className="text-xs sm:text-sm text-[#525652] leading-relaxed max-w-xs mx-auto mb-6">
                {tokenError}
              </p>
              <Link
                to="/"
                className="inline-flex items-center justify-center gap-1.5 w-full h-10 px-4 bg-[#163D2B] hover:bg-[#112F21] text-white rounded-lg text-sm font-medium transition-colors"
              >
                <HiArrowLeft className="w-4 h-4" />
                <span>Kembali ke Beranda</span>
              </Link>
            </div>
          ) : (
            <>
              <p className="text-xs font-medium text-[#666B66] mb-1.5">
                {isCoachInvite ? 'Aktivasi pelatih privat' : 'Aktivasi admin privat'}
              </p>

              <h2 className="font-serif text-3xl font-normal text-[#181A18] tracking-tight mb-1.5">
                {`Aktivasi Akun ${roleTitle}`}
              </h2>

              <p className="text-sm text-[#525652] leading-relaxed mb-5">
                {`Lengkapi kredensial akun Anda untuk mengaktifkan akses ${roleTitle.toLowerCase()}.`}
              </p>

              {submitError && (
                <div className="mb-4 p-3 rounded-lg bg-[#FCEEEE] border border-[#E7BDBD] text-[#8E2A2A] text-xs font-medium leading-relaxed">
                  {submitError}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3.5">
                <div>
                  <label htmlFor="inv-name" className="block text-xs font-medium text-[#181A18] mb-1">
                    Nama lengkap
                  </label>
                  <input
                    id="inv-name"
                    type="text"
                    name="name"
                    required
                    placeholder={`Nama lengkap ${roleTitle.toLowerCase()}`}
                    value={formData.name}
                    onChange={handleChange}
                    className="w-full h-10 px-3.5 rounded-lg border border-[rgba(24,26,24,0.16)] bg-white text-sm text-[#181A18] placeholder-[#8A908A] focus:outline-none focus:border-[#163D2B] focus:ring-1 focus:ring-[#163D2B] transition-colors"
                  />
                </div>

                <div>
                  <label htmlFor="inv-email" className="block text-xs font-medium text-[#181A18] mb-1">
                    Alamat email
                  </label>
                  <input
                    id="inv-email"
                    type="email"
                    name="email"
                    required
                    placeholder="nama@email.com"
                    value={formData.email}
                    onChange={handleChange}
                    className="w-full h-10 px-3.5 rounded-lg border border-[rgba(24,26,24,0.16)] bg-white text-sm text-[#181A18] placeholder-[#8A908A] focus:outline-none focus:border-[#163D2B] focus:ring-1 focus:ring-[#163D2B] transition-colors"
                  />
                </div>

                <div>
                  <label htmlFor="inv-phone" className="block text-xs font-medium text-[#181A18] mb-1">
                    Nomor WhatsApp
                  </label>
                  <input
                    id="inv-phone"
                    type="tel"
                    name="phone"
                    required
                    placeholder="08xxxxxxxxxx"
                    value={formData.phone}
                    onChange={handleChange}
                    className="w-full h-10 px-3.5 rounded-lg border border-[rgba(24,26,24,0.16)] bg-white text-sm font-mono tabular-nums text-[#181A18] placeholder-[#8A908A] placeholder:font-sans focus:outline-none focus:border-[#163D2B] focus:ring-1 focus:ring-[#163D2B] transition-colors"
                  />
                </div>

                {isCoachInvite && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="inv-spec" className="block text-xs font-medium text-[#181A18] mb-1">
                        Spesialisasi melatih
                      </label>
                      <input
                        id="inv-spec"
                        type="text"
                        name="specialty"
                        placeholder="Contoh: Junior / Private"
                        value={formData.specialty}
                        onChange={handleChange}
                        className="w-full h-10 px-3.5 rounded-lg border border-[rgba(24,26,24,0.16)] bg-white text-sm text-[#181A18] placeholder-[#8A908A] focus:outline-none focus:border-[#163D2B] focus:ring-1 focus:ring-[#163D2B] transition-colors"
                      />
                    </div>
                    <div>
                      <label htmlFor="inv-exp" className="block text-xs font-medium text-[#181A18] mb-1">
                        Pengalaman (tahun)
                      </label>
                      <input
                        id="inv-exp"
                        type="text"
                        name="experienceYears"
                        placeholder="Contoh: 5 Tahun"
                        value={formData.experienceYears}
                        onChange={handleChange}
                        className="w-full h-10 px-3.5 rounded-lg border border-[rgba(24,26,24,0.16)] bg-white text-sm text-[#181A18] placeholder-[#8A908A] focus:outline-none focus:border-[#163D2B] focus:ring-1 focus:ring-[#163D2B] transition-colors"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="inv-pass" className="block text-xs font-medium text-[#181A18] mb-1">
                    Kata sandi
                  </label>
                  <div className="relative">
                    <input
                      id="inv-pass"
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      required
                      placeholder="Minimal 8 karakter"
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

                <div>
                  <label htmlFor="inv-confirm" className="block text-xs font-medium text-[#181A18] mb-1">
                    Konfirmasi sandi
                  </label>
                  <input
                    id="inv-confirm"
                    type={showPassword ? 'text' : 'password'}
                    name="confirmPassword"
                    required
                    placeholder="Ulangi kata sandi"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    className="w-full h-10 px-3.5 rounded-lg border border-[rgba(24,26,24,0.16)] bg-white text-sm text-[#181A18] placeholder-[#8A908A] focus:outline-none focus:border-[#163D2B] focus:ring-1 focus:ring-[#163D2B] transition-colors"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-10 px-4 bg-[#163D2B] hover:bg-[#112F21] text-white rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    {submitting && (
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    )}
                    <span>{`Aktifkan Akun ${roleTitle}`}</span>
                    <HiArrowUpRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            </>
          )}
        </div>

        <div className="border-t border-[rgba(24,26,24,0.08)] pt-4 flex flex-col sm:flex-row items-center justify-between text-xs text-[#666B66] gap-2">
          <span>Volta Tenis Club · Akses Pendaftaran Terbatas</span>
          <span>Medan, Indonesia</span>
        </div>
      </div>
    </div>
  );
};

export default AdminInvitePage;
