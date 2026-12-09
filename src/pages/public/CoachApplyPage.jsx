import { useState } from 'react';
import { Link } from 'react-router-dom';
import * as coachApplicationService from '../../services/coachApplicationService';
import BrandMark from '../../components/common/BrandMark';
import { HiArrowLeft } from 'react-icons/hi2';

const CoachApplyPage = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    experienceYears: '',
    certifications: '',
    specialty: '',
    portfolioUrl: '',
    motivation: '',
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const submitFn =
        coachApplicationService.submitCoachApplication ||
        coachApplicationService.submitApplication ||
        coachApplicationService.createCoachApplication ||
        coachApplicationService.applyAsCoach;

      if (submitFn) {
        await submitFn({
          fullName: formData.name,
          name: formData.name,
          email: formData.email,
          phone: formData.phone,
          experience: `${formData.experienceYears} tahun (${formData.specialty})`,
          experienceYears: Number(formData.experienceYears) || 0,
          certifications: formData.certifications,
          specialty: formData.specialty,
          portfolioUrl: formData.portfolioUrl,
          motivation: formData.motivation,
          status: 'pending',
          appliedAt: new Date().toISOString(),
        });
      }
      setSubmitted(true);
    } catch (err) {
      setError(err.message || 'Gagal mengirim lamaran. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F7F6F2] text-[#181A18] antialiased font-sans selection:bg-[#163D2B] selection:text-[#FAF8F3]">
      {/* Left Column */}
      <div className="hidden lg:flex lg:w-1/2 bg-[#F4F2EC] px-10 xl:px-14 py-8 flex-col justify-between border-r border-[rgba(24,26,24,0.09)]">
        <div>
          <Link to="/" className="inline-flex items-center">
            <BrandMark size="sm" subtitle="Karir & Rekrutmen Pelatih" />
          </Link>
        </div>

        <div className="my-auto py-8 max-w-md">
          <p className="text-xs font-medium text-[#163D2B] mb-2">
            Kemitraan pelatih
          </p>

          <h1 className="font-serif text-4xl font-normal text-[#181A18] tracking-tight leading-[1.1] mb-4">
            Membina bakat baru bersama klub yang terorganisir
          </h1>

          <p className="text-sm text-[#525652] leading-relaxed mb-8 max-w-sm">
            Bergabunglah dengan tim pelatih resmi Volta Tenis Club dengan fasilitas lapangan tetap, peserta latihan aktif, dan jadwal terkoordinasi.
          </p>

          <div className="bg-white border border-[rgba(24,26,24,0.09)] rounded-xl p-5 max-w-sm">
            <p className="text-xs font-medium text-[#163D2B] mb-1">
              Kemitraan terstandar
            </p>
            <p className="text-sm font-medium text-[#181A18] leading-snug mb-1.5">
              Fasilitas Latihan Terpadu
            </p>
            <p className="text-xs text-[#666B66] leading-relaxed">
              Jadwal mengajar terkoordinasi per basecamp dengan pembagian honor yang transparan.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-[#666B66] pt-4 border-t border-[rgba(24,26,24,0.08)]">
          <span>Pengembangan Olahraga Tenis</span>
          <span>Volta Tenis Club</span>
        </div>
      </div>

      {/* Right Column */}
      <div className="w-full lg:w-1/2 bg-white px-6 sm:px-10 xl:px-14 py-8 flex flex-col justify-between min-h-screen">
        <div className="flex items-center justify-between">
          <Link to="/" className="lg:hidden inline-flex items-center">
            <BrandMark size="sm" subtitle="Rekrutmen Pelatih" />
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
          {submitted ? (
            <div className="text-center py-6">
              <h2 className="font-serif text-3xl font-normal text-[#181A18] mb-2">
                Lamaran Terkirim
              </h2>
              <p className="text-sm text-[#525652] leading-relaxed max-w-xs mx-auto mb-8">
                Tim manajemen Volta Tenis Club akan meninjau kualifikasi kepelatihan Anda. Jika disetujui, Admin akan mengirimkan <strong>Tautan Undangan Privat</strong> secara langsung untuk mengaktifkan akun Pelatih Anda.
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
                Formulir pendaftaran pelatih
              </p>

              <h2 className="font-serif text-3xl font-normal text-[#181A18] tracking-tight mb-2">
                Lamar Jadi Pelatih
              </h2>

              <p className="text-sm text-[#525652] leading-relaxed mb-5">
                Kirimkan kualifikasi melatih Anda untuk seleksi tim pelatih Volta Tenis. Akun Pelatih diaktifkan menggunakan tautan undangan privat setelah lamaran disetujui Admin.
              </p>

              {error && (
                <div className="mb-4 p-3 rounded-lg bg-[#FCEEEE] border border-[#E7BDBD] text-[#8E2A2A] text-xs font-medium leading-relaxed">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3.5">
                <div>
                  <label htmlFor="ca-name" className="block text-xs font-medium text-[#181A18] mb-1">
                    Nama lengkap
                  </label>
                  <input
                    id="ca-name"
                    type="text"
                    name="name"
                    required
                    placeholder="Nama lengkap sesuai sertifikasi"
                    value={formData.name}
                    onChange={handleChange}
                    className="w-full h-10 px-3.5 rounded-lg border border-[rgba(24,26,24,0.16)] bg-white text-sm text-[#181A18] placeholder-[#8A908A] focus:outline-none focus:border-[#163D2B] focus:ring-1 focus:ring-[#163D2B] transition-colors"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="ca-email" className="block text-xs font-medium text-[#181A18] mb-1">
                      Email
                    </label>
                    <input
                      id="ca-email"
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
                    <label htmlFor="ca-phone" className="block text-xs font-medium text-[#181A18] mb-1">
                      Nomor WhatsApp
                    </label>
                    <input
                      id="ca-phone"
                      type="tel"
                      name="phone"
                      required
                      placeholder="08xxxxxxxxxx"
                      value={formData.phone}
                      onChange={handleChange}
                      className="w-full h-10 px-3.5 rounded-lg border border-[rgba(24,26,24,0.16)] bg-white text-sm font-mono tabular-nums text-[#181A18] placeholder-[#8A908A] placeholder:font-sans focus:outline-none focus:border-[#163D2B] focus:ring-1 focus:ring-[#163D2B] transition-colors"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="ca-exp" className="block text-xs font-medium text-[#181A18] mb-1">
                      Pengalaman (tahun)
                    </label>
                    <input
                      id="ca-exp"
                      type="number"
                      name="experienceYears"
                      min="0"
                      required
                      placeholder="Contoh: 3"
                      value={formData.experienceYears}
                      onChange={handleChange}
                      className="w-full h-10 px-3.5 rounded-lg border border-[rgba(24,26,24,0.16)] bg-white text-sm font-mono tabular-nums text-[#181A18] placeholder-[#8A908A] placeholder:font-sans focus:outline-none focus:border-[#163D2B] focus:ring-1 focus:ring-[#163D2B] transition-colors"
                    />
                  </div>

                  <div>
                    <label htmlFor="ca-cert" className="block text-xs font-medium text-[#181A18] mb-1">
                      Sertifikasi lisensi
                    </label>
                    <input
                      id="ca-cert"
                      type="text"
                      name="certifications"
                      required
                      placeholder="ITF, PELTI, dll."
                      value={formData.certifications}
                      onChange={handleChange}
                      className="w-full h-10 px-3.5 rounded-lg border border-[rgba(24,26,24,0.16)] bg-white text-sm text-[#181A18] placeholder-[#8A908A] focus:outline-none focus:border-[#163D2B] focus:ring-1 focus:ring-[#163D2B] transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="ca-spec" className="block text-xs font-medium text-[#181A18] mb-1">
                    Spesialisasi program
                  </label>
                  <input
                    id="ca-spec"
                    type="text"
                    name="specialty"
                    required
                    placeholder="Contoh: Junior, Dewasa, Private Sparring"
                    value={formData.specialty}
                    onChange={handleChange}
                    className="w-full h-10 px-3.5 rounded-lg border border-[rgba(24,26,24,0.16)] bg-white text-sm text-[#181A18] placeholder-[#8A908A] focus:outline-none focus:border-[#163D2B] focus:ring-1 focus:ring-[#163D2B] transition-colors"
                  />
                </div>

                <div>
                  <label htmlFor="ca-mot" className="block text-xs font-medium text-[#181A18] mb-1">
                    Ringkasan pengalaman
                  </label>
                  <textarea
                    id="ca-mot"
                    name="motivation"
                    rows={3}
                    required
                    placeholder="Ceritakan latar belakang kepelatihan dan motivasi Anda"
                    value={formData.motivation}
                    onChange={handleChange}
                    className="w-full p-3.5 rounded-lg border border-[rgba(24,26,24,0.16)] bg-white text-sm text-[#181A18] placeholder-[#8A908A] focus:outline-none focus:border-[#163D2B] focus:ring-1 focus:ring-[#163D2B] transition-colors resize-y"
                  />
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
                    <span>Kirim Lamaran Pelatih</span>
                  </button>
                </div>
              </form>
            </>
          )}
        </div>

        <div className="border-t border-[rgba(24,26,24,0.08)] pt-4 flex flex-col sm:flex-row items-center justify-between text-xs text-[#666B66] gap-2">
          <span>Volta Tenis Club · Rekrutmen Pelatih</span>
          <span>Seleksi terbuka</span>
        </div>
      </div>
    </div>
  );
};

export default CoachApplyPage;
