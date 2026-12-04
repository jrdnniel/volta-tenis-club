import React, { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import * as inviteService from '../../services/inviteService'
import { useAuth } from '../../contexts/AuthContext'
import {
  HiArrowUpRight,
  HiArrowLeft,
  HiCheckCircle,
  HiExclamationTriangle,
  HiShieldCheck,
  HiKey,
  HiEnvelope,
  HiDevicePhoneMobile,
  HiClock,
} from 'react-icons/hi2'
import Spinner from '../../components/common/Spinner'

const AdminInvitePage = () => {
  const { token: paramToken } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { requestRegisterOtp, verifyRegisterOtp } = useAuth()

  const inviteToken = paramToken || searchParams.get('token') || ''

  const [verifying, setVerifying] = useState(true)
  const [inviteData, setInviteData] = useState(null)
  const [tokenError, setTokenError] = useState('')

  const [step, setStep] = useState(1) // 1: validasi form & undangan -> kirim OTP, 2: verifikasi OTP 6 digit
  const [channel, setChannel] = useState('email')
  const [otpId, setOtpId] = useState('')
  const [otpTarget, setOtpTarget] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [countdown, setCountdown] = useState(0)
  const [devHintCode, setDevHintCode] = useState('')

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    specialty: '',
    experienceYears: '',
    password: '',
    confirmPassword: '',
  })
  const [showPassword, setShowPassword] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (countdown <= 0) return
    const timer = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [countdown])

  const formatCountdown = (sec) => {
    const m = Math.floor(sec / 60)
    const s = sec % 60
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }

  useEffect(() => {
    const verifyInvite = async () => {
      if (!inviteToken) {
        setTokenError(
          'Halaman pendaftaran Admin & Pelatih bersifat privat dan tertutup untuk publik. Anda memerlukan tautan undangan resmi dari Super Admin.'
        )
        setVerifying(false)
        return
      }

      try {
        const validateFn =
          inviteService.validateInviteToken ||
          inviteService.verifyInvite ||
          inviteService.getInviteByToken

        if (validateFn) {
          const data = await validateFn(inviteToken)
          if (!data || data.isUsed || data.used || data.status === 'used' || data.status === 'expired') {
            setTokenError('Tautan undangan tidak valid, sudah digunakan, atau telah kedaluwarsa.')
          } else {
            setInviteData(data)
            if (data.targetName) {
              setFormData((prev) => ({ ...prev, name: prev.name || data.targetName }))
            }
          }
        } else {
          setTokenError('Layanan validasi undangan tidak tersedia.')
        }
      } catch (err) {
        setTokenError(err.message || 'Gagal memverifikasi token undangan privat.')
      } finally {
        setVerifying(false)
      }
    }

    verifyInvite()
  }, [inviteToken])

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }))
  }

  const isCoachInvite = inviteData?.role === 'coach'
  const roleTitle = isCoachInvite ? 'Pelatih Resmi' : 'Administrator'

  const handleSubmit = async (e) => {
    e?.preventDefault()
    setSubmitError('')

    if (formData.password.length < 6) {
      return setSubmitError('Kata sandi minimal harus 6 karakter.')
    }
    if (formData.password !== formData.confirmPassword) {
      return setSubmitError('Konfirmasi kata sandi tidak cocok.')
    }

    setSubmitting(true)
    try {
      const res = await requestRegisterOtp({
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
        password: formData.password,
        confirmPassword: formData.confirmPassword,
        channel,
        inviteToken,
        specialty: formData.specialty,
        experienceYears: formData.experienceYears,
      })
      setOtpId(res.otpId || '')
      setOtpTarget(res.target || (channel === 'whatsapp' ? formData.phone : formData.email))
      setCountdown(res.expiresInSeconds || 300)
      setDevHintCode(res.devMode && res.devOtpCode ? res.devOtpCode : '')
      setStep(2)
    } catch (err) {
      setSubmitError(err.message || `Gagal memvalidasi undangan atau mengirim OTP.`)
    } finally {
      setSubmitting(false)
    }
  }

  const handleVerifyOtp = async (e) => {
    e.preventDefault()
    setSubmitError('')

    if (otpCode.trim().length !== 6) {
      return setSubmitError('Kode OTP harus terdiri dari 6 digit angka.')
    }

    setSubmitting(true)
    try {
      await verifyRegisterOtp({
        otpId,
        target: otpTarget,
        email: formData.email,
        phone: formData.phone,
        channel,
        otpCode: otpCode.trim(),
      })
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setSubmitError(err.message || 'Kode OTP tidak sesuai atau telah kedaluwarsa (batas waktu 5 menit).')
    } finally {
      setSubmitting(false)
    }
  }

  if (verifying) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center">
        <Spinner />
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FAF8F5] text-slate-800 antialiased font-sans selection:bg-emerald-100 selection:text-emerald-900">
      {/* Left Column */}
      <div className="lg:w-1/2 bg-[#FAF8F5] p-8 sm:p-12 lg:p-16 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#ECE7DE] relative overflow-hidden min-h-[480px] lg:min-h-screen">
        <div className="relative z-10 shrink-0">
          <Link to="/" className="inline-flex items-center gap-3 group">
            <div className="w-10 h-10 bg-[#163D2B] rounded-xl flex items-center justify-center shadow-md shadow-emerald-950/20 group-hover:scale-105 transition-transform duration-200">
              <span className="text-emerald-200 font-black text-lg tracking-tighter">V</span>
            </div>
            <div className="leading-none text-left">
              <span className="font-black text-slate-900 text-lg tracking-tight block">
                Volta <span className="text-emerald-800 font-extrabold">Tenis</span>
              </span>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5 block">
                {isCoachInvite ? 'Portal Aktivasi Pelatih Privat' : 'Portal Administrator Privat'}
              </span>
            </div>
          </Link>
        </div>

        <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/3 -translate-y-1/4 w-[480px] h-[480px] rounded-full border border-[#E5E0D5]/70" />

        <div className="relative z-10 my-10 lg:my-0 max-w-md">
          <div className="inline-flex items-center gap-2 bg-[#EAE5D9]/70 rounded-full px-3 py-1 mb-5">
            <HiShieldCheck className="w-3.5 h-3.5 text-emerald-800" />
            <span className="text-[11px] font-bold text-slate-600 tracking-wider uppercase">
              Akses Undangan Privat &amp; Verifikasi OTP
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-slate-900 tracking-tight leading-[1.18] mb-5">
            {isCoachInvite ? (
              <>
                Membina pemain<br />
                bersama klub dengan<br />
                <span className="font-serif italic font-normal text-emerald-800">integritas tinggi.</span>
              </>
            ) : (
              <>
                Kelola operasional klub<br />
                dengan standar<br />
                <span className="font-serif italic font-normal text-emerald-800">yang terpercaya.</span>
              </>
            )}
          </h1>

          <p className="text-sm text-slate-500 leading-relaxed font-normal mb-8 max-w-sm">
            {isCoachInvite
              ? 'Portal aktivasi khusus Pelatih resmi Volta Tenis Club. Hanya penerima tautan undangan privat yang dapat mengaktifkan akun.'
              : 'Portal aktivasi khusus Administrator Volta Tenis Club. Hanya penerima tautan undangan privat yang dapat mengaktifkan akses.'}
          </p>

          <div className="relative inline-block mt-2">
            <div className="w-72 bg-[#E9F0E4] border border-[#D5E2CD] rounded-2xl p-5 shadow-[0_10px_25px_rgba(20,50,30,0.05)] transform -rotate-1 hover:rotate-0 transition-transform duration-300">
              <span className="text-[10px] font-bold tracking-wider uppercase text-emerald-800 block mb-1">
                UNDANGAN PRIVAT
              </span>
              <h3 className="text-lg font-bold text-slate-900 tracking-tight leading-snug mb-2">
                {isCoachInvite ? 'Aktivasi Akun Pelatih' : 'Akses Penuh Manajemen'}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed mb-3">
                Dilindungi oleh tautan undangan sekali pakai dan Verifikasi OTP.
              </p>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-900 bg-white/90 border border-[#D5E2CD] rounded-lg px-2.5 py-1 w-fit shadow-xs">
                <HiCheckCircle className="w-4 h-4 text-emerald-700" />
                <span>Tautan Terverifikasi</span>
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-slate-400 font-medium pt-8">
          <span>Manajemen Klub Tenis Modern</span>
          <span className="text-slate-300">&copy; Volta Tenis</span>
        </div>
      </div>

      {/* Right Column */}
      <div className="lg:w-1/2 bg-white p-8 sm:p-12 lg:p-16 flex flex-col justify-between min-h-[520px] lg:min-h-screen">
        <div className="flex items-center justify-between mb-8">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-slate-900 transition-colors group"
          >
            <HiArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
            <span>Kembali ke Beranda</span>
          </Link>
        </div>

        <div className="w-full max-w-sm mx-auto my-auto py-4">
          {tokenError ? (
            <div className="text-center py-6">
              <div className="w-14 h-14 rounded-2xl bg-red-50 border border-red-100 flex items-center justify-center mx-auto mb-4 text-red-500">
                <HiExclamationTriangle className="w-7 h-7" />
              </div>
              <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight mb-2">
                Akses Terbatas
              </h2>
              <p className="text-xs text-slate-500 leading-relaxed max-w-xs mx-auto mb-6">
                {tokenError}
              </p>
              <Link
                to="/"
                className="inline-flex items-center justify-center gap-1.5 w-full py-3 px-4 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-sm font-semibold transition-all"
              >
                <HiArrowLeft className="w-4 h-4" />
                <span>Kembali ke Beranda</span>
              </Link>
            </div>
          ) : (
            <>
              <span className="text-[11px] font-bold tracking-wider uppercase text-slate-400 block mb-2">
                {isCoachInvite ? '03 / AKTIVASI PELATIH PRIVAT' : '03 / AKTIVASI ADMIN PRIVAT'}
              </span>

              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mb-2">
                {step === 1 ? `Aktivasi Akun ${roleTitle}.` : 'Verifikasi Kode OTP.'}
              </h2>

              <p className="text-xs sm:text-sm text-slate-500 leading-relaxed font-normal mb-5">
                {step === 1
                  ? `Lengkapi data diri Anda untuk mengaktifkan akun ${roleTitle.toLowerCase()} melalui verifikasi OTP.`
                  : `Masukkan 6 digit kode OTP yang dikirim ke ${otpTarget} untuk menyelesaikan aktivasi.`}
              </p>

              {submitError && (
                <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-100 text-red-600 text-xs font-medium leading-relaxed">
                  {submitError}
                </div>
              )}

              {step === 1 ? (
                <form onSubmit={handleSubmit} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nama Lengkap
                    </label>
                    <input
                      type="text"
                      name="name"
                      required
                      placeholder={`Nama lengkap ${roleTitle.toLowerCase()}`}
                      value={formData.name}
                      onChange={handleChange}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700 transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Alamat Email
                    </label>
                    <input
                      type="email"
                      name="email"
                      required
                      placeholder="nama@email.com"
                      value={formData.email}
                      onChange={handleChange}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700 transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      No. WhatsApp
                    </label>
                    <input
                      type="tel"
                      name="phone"
                      required
                      placeholder="08xxxxxxxxxx"
                      value={formData.phone}
                      onChange={handleChange}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700 transition-all"
                    />
                  </div>

                  {isCoachInvite && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Spesialisasi Melatih
                        </label>
                        <input
                          type="text"
                          name="specialty"
                          placeholder="Contoh: Junior / Private"
                          value={formData.specialty}
                          onChange={handleChange}
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Pengalaman (Tahun)
                        </label>
                        <input
                          type="text"
                          name="experienceYears"
                          placeholder="Contoh: 5 Tahun"
                          value={formData.experienceYears}
                          onChange={handleChange}
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm text-slate-900"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Kata Sandi
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        name="password"
                        required
                        placeholder="Minimal 6 karakter"
                        value={formData.password}
                        onChange={handleChange}
                        className="w-full pl-3.5 pr-14 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700 transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-xs font-medium text-slate-400 hover:text-slate-700 transition-colors"
                      >
                        {showPassword ? 'Tutup' : 'Lihat'}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Konfirmasi Sandi
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      name="confirmPassword"
                      required
                      placeholder="Ulangi kata sandi"
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700 transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Saluran Verifikasi OTP 6-Digit
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setChannel('email')}
                        className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border text-xs font-semibold ${
                          channel === 'email'
                            ? 'bg-emerald-50 border-emerald-700 text-emerald-900'
                            : 'bg-white border-slate-200 text-slate-600'
                        }`}
                      >
                        <HiEnvelope className="w-4 h-4" />
                        <span>Email</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setChannel('whatsapp')}
                        className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border text-xs font-semibold ${
                          channel === 'whatsapp'
                            ? 'bg-emerald-50 border-emerald-700 text-emerald-900'
                            : 'bg-white border-slate-200 text-slate-600'
                        }`}
                      >
                        <HiDevicePhoneMobile className="w-4 h-4" />
                        <span>WhatsApp</span>
                      </button>
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-3 px-4 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-sm font-semibold transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 shadow-sm"
                    >
                      {submitting ? (
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : null}
                      <span>Validasi Undangan &amp; Kirim OTP</span>
                      <HiArrowUpRight className="w-4 h-4 stroke-[2.5]" />
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-1.5">
                    <p>
                      Kode OTP 6 digit telah dikirim ke <strong>{otpTarget}</strong>.
                    </p>
                    <div className="flex items-center justify-between pt-0.5">
                      <span className="inline-flex items-center gap-1 font-semibold">
                        <HiClock className="w-3.5 h-3.5" />
                        Sisa waktu: {formatCountdown(countdown)}
                      </span>
                      <button
                        type="button"
                        disabled={countdown > 240 || submitting}
                        onClick={handleSubmit}
                        className="text-emerald-800 underline font-semibold disabled:opacity-40"
                      >
                        Kirim Ulang OTP
                      </button>
                    </div>
                    {devHintCode && (
                      <p className="font-mono text-[11px] bg-white/90 px-2 py-1 rounded border border-emerald-200 text-emerald-800">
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
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm font-mono tracking-widest text-slate-900 focus:outline-none focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700"
                      />
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => { setStep(1); setSubmitError(''); setOtpCode(''); }}
                      className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      Kembali
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex-1 py-2.5 px-4 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-sm font-semibold transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      <span>Aktifkan Akun {roleTitle}</span>
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>

        <div className="border-t border-slate-100 pt-6 mt-8 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-400 gap-2">
          <span>Volta Tenis Club &middot; Akses Pendaftaran Administrator Terbatas</span>
          <span>Keamanan Terenkripsi</span>
        </div>
      </div>
    </div>
  )
}

export default AdminInvitePage;
