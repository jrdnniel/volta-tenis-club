import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useDialog } from '../../contexts/DialogContext';
import { getUserDues, reuploadDuesProof } from '../../services/duesService';
import { uploadPaymentProof, reuploadPackageProof } from '../../services/memberPackageService';
import { resolveAssetUrl } from '../../config/api';
import Spinner from '../../components/common/Spinner';
import { formatCurrency, formatDateTime } from '../../utils/formatters';
import { DUES_STATUS } from '../../utils/constants';
import {
  HiBanknotes,
  HiClock,
  HiCheckCircle,
  HiCreditCard,
  HiInformationCircle,
  HiShieldCheck,
  HiPlus,
  HiChatBubbleLeftRight,
  HiCalendarDays,
  HiDocumentDuplicate,
  HiCheck,
} from 'react-icons/hi2';

// Helper format kategori ramah pengguna
const formatCategoryName = (cat) => {
  if (!cat) return 'Paket Pelatihan';
  const c = String(cat).toLowerCase();
  if (c === 'out_basecamp') return 'Out Basecamp';
  if (c === 'basecamp') return 'Basecamp Volta';
  if (c === 'indoor') return 'Indoor Court';
  if (c === 'junior') return 'Junior Class';
  return cat;
};

// Helper format metode pembayaran ramah pengguna
const formatPaymentMethod = (method) => {
  if (!method) return 'Transfer Bank';
  const m = String(method).toLowerCase();
  if (m === 'va_bank') return 'Virtual Account (VA)';
  if (m === 'transfer') return 'Transfer Bank';
  if (m === 'cash') return 'Tunai / Cash';
  if (m === 'ewallet') return 'E-Wallet';
  return method;
};

const MyDuesPage = () => {
  const { userProfile } = useAuth();
  const { showAlert } = useDialog();
  const [dues, setDues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [tab, setTab] = useState('unpaid'); // 'unpaid' | 'paid' | 'all'
  const [copiedBank, setCopiedBank] = useState('');

  const uid = userProfile?.uid;

  const fetchData = async () => {
    if (!uid) return;
    setLoading(true);
    setLoadError('');
    try {
      const duesData = await getUserDues(uid);
      setDues(duesData);
    } catch (err) {
      console.error('Error fetching dues:', err);
      setLoadError(err?.message || 'Gagal memuat data pembayaran. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!uid) return;
    let active = true;
    getUserDues(uid)
      .then((duesData) => {
        if (active) setDues(duesData);
      })
      .catch((err) => {
        console.error('Error fetching dues:', err);
        if (active) setLoadError(err?.message || 'Gagal memuat data pembayaran. Silakan coba lagi.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [uid]);

  // Hitung jumlah lunas & belum lunas
  const paidDues = dues.filter((d) => d.status === DUES_STATUS.PAID);
  const unpaidDues = dues.filter((d) => d.status !== DUES_STATUS.PAID);
  const paidCount = paidDues.length;
  const unpaidCount = unpaidDues.length;

  // Handler Kirim Bukti via WhatsApp Admin
  const handleChatAdminWA = (item) => {
    const memberName = userProfile?.displayName || 'Member Volta';
    const packageName = item.packageName || 'Paket Pelatihan';
    const nominal = formatCurrency(item.amount);
    const dateStr = item.createdAtDate
      ? formatDateTime(item.createdAtDate)
      : 'Hari ini';

    const text = `Halo Admin Volta Tenis Club, saya sudah memesan paket latihan berikut:
- Nama Member: ${memberName}
- Paket: ${packageName}
- Nominal: ${nominal}
- Tanggal Pemesanan: ${dateStr}

Berikut saya kirimkan bukti transfer / pembayaran saya. Mohon dibantu konfirmasi pelunasannya di sistem ya min agar sesi latihan saya aktif. Terima kasih!`;

    const waUrl = `https://wa.me/6282176938986?text=${encodeURIComponent(text)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const handleCopy = (text, bankKey) => {
    navigator.clipboard.writeText(text);
    setCopiedBank(bankKey);
    setTimeout(() => setCopiedBank(''), 2500);
  };

  // Data filter tab
  const displayedDues =
    tab === 'unpaid'
      ? unpaidDues
      : tab === 'paid'
      ? paidDues
      : dues;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-medium text-[#181A18] tracking-tight">
            Pembayaran
          </h1>
          <p className="text-sm text-[#666B66] mt-1 max-w-2xl leading-relaxed">
            Pantau status pembayaran paket pelatihan dan riwayat transaksi keanggotaan Anda di Volta Tenis Club.
          </p>
        </div>

        {loadError && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {loadError}
            <button type="button" onClick={fetchData} className="ml-3 font-semibold underline">
              Coba lagi
            </button>
          </div>
        )}

        <div className="flex items-center gap-2.5 shrink-0 self-start sm:self-auto">
          <div className="inline-flex items-center gap-2 px-3 h-9 bg-[#F0EEE8] rounded-lg text-xs font-medium text-[#525652] border border-[rgba(24,26,24,0.09)]">
            <HiShieldCheck className="w-4 h-4 text-[#163D2B]" />
            <span>Member: <strong className="text-[#181A18] font-medium">{userProfile?.displayName || 'Aktif'}</strong></span>
          </div>

          <Link
            to="/dashboard/booking?action=order"
            className="inline-flex items-center gap-1.5 px-4 h-9 bg-[#163D2B] hover:bg-[#112F21] text-white rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <HiPlus className="w-4 h-4" />
            <span>Beli Paket Latihan</span>
          </Link>
        </div>
      </div>

      {/* Panduan Pembayaran & Nomor Rekening Resmi Klub */}
      <div className="p-5 bg-[#EEF4F0] border border-[#BDD3C5] rounded-xl space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#163D2B] text-white flex items-center justify-center shrink-0 mt-0.5">
            <HiInformationCircle className="w-5 h-5" />
          </div>
          <div className="text-xs text-[#181A18] leading-relaxed flex-1">
            <p className="font-semibold text-sm text-[#163D2B]">Panduan Pembayaran Paket</p>
            <p className="text-[#525652] mt-0.5">
              Setelah memesan paket, lakukan transfer ke rekening resmi klub di bawah ini, lalu tekan tombol <strong className="text-[#181A18]">Kirim Bukti via WhatsApp</strong> pada transaksi Anda. Admin akan memverifikasi dan mengubah status menjadi <strong className="text-[#181A18]">Lunas</strong> agar kuota latihan aktif.
            </p>
          </div>
        </div>

        <div className="pt-3 border-t border-[#BDD3C5]">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-medium text-[#163D2B] flex items-center gap-1.5">
              <HiCreditCard className="w-4 h-4" />
              <span>Rekening resmi transfer klub (a.n. Volta Tenis Club)</span>
            </span>
          </div>

          <div className="max-w-md">
            <div className="bg-white rounded-lg border border-[#BDD3C5] px-4 py-2.5 flex items-center justify-between gap-3">
              <div>
                <span className="text-xs font-medium text-[#163D2B] block">
                  Bank BCA · a.n. Volta Tenis Club
                </span>
                <p className="text-sm font-semibold font-mono tabular-nums text-[#181A18] mt-0.5">
                  8001234567
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleCopy('8001234567', 'BCA')}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-[#EEF4F0] hover:bg-[#E0ECE4] border border-[#BDD3C5] text-xs font-medium text-[#163D2B] transition-colors cursor-pointer"
                title="Salin nomor rekening BCA"
              >
                {copiedBank === 'BCA' ? (
                  <>
                    <HiCheck className="w-3.5 h-3.5" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <HiDocumentDuplicate className="w-3.5 h-3.5" />
                    <span>Salin No. Rekening</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 2 Kartu Statistik Ringkasan */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
        <div className="bg-white rounded-xl border border-[rgba(24,26,24,0.09)] p-5 shadow-[0_1px_2px_rgba(24,26,24,0.04)] flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-[#525652]">
              Pembayaran lunas
            </span>
            <HiCheckCircle className="w-4 h-4 text-[#163D2B]" />
          </div>
          <div>
            <p className="text-sm font-medium text-[#525652] mt-1">
              <strong className="text-2xl font-mono tabular-nums font-medium text-[#181A18] mr-1.5">{paidCount}</strong>
              Pembayaran terverifikasi
            </p>
            <p className="text-xs text-[#666B66] mt-0.5">
              Seluruh kewajiban pembayaran telah terverifikasi lunas
            </p>
          </div>
        </div>

        {/* Kartu 2: BELUM LUNAS */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs hover:border-amber-400 hover:shadow-sm transition-all duration-200 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold tracking-wider uppercase text-slate-500">
              BELUM LUNAS
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <HiClock className="w-5 h-5" />
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-700 mt-1">
              <strong className="text-amber-700 font-bold">{unpaidCount}</strong> Pembayaran Menunggu Verifikasi
            </p>
            <p className="text-xs text-slate-400 mt-0.5">
              Kirim bukti transfer ke WhatsApp Admin untuk konfirmasi lunas
            </p>
          </div>
        </div>
      </div>

      {/* ========================================================
          TAB NAVIGASI
          ======================================================== */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
        {[
          { key: 'unpaid', label: 'Belum Lunas', count: unpaidCount },
          { key: 'paid', label: 'Riwayat Lunas', count: paidCount },
          { key: 'all', label: 'Semua Pembayaran', count: dues.length },
        ].map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-2 px-4 h-9 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-[#181A18] text-white'
                  : 'bg-white text-[#525652] hover:bg-[#F0EEE8] border border-[rgba(24,26,24,0.09)]'
              }`}
            >
              <span>{t.label}</span>
              <span
                className={`text-xs px-1.5 py-0.5 rounded-md font-mono tabular-nums font-medium ${
                  active ? 'bg-white/15 text-white' : 'bg-[#F0EEE8] text-[#181A18]'
                }`}
              >
                {t.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Daftar pembayaran */}
      <div className="space-y-4">
        {displayedDues.length === 0 ? (
          <div className="bg-white rounded-xl border border-[rgba(24,26,24,0.09)] p-12 text-center">
            {tab === 'unpaid' ? (
              <>
                <HiCheckCircle className="w-12 h-12 text-[#163D2B] mx-auto mb-3" />
                <h3 className="text-base font-medium text-[#181A18] mb-1">Semua Pembayaran Telah Lunas</h3>
                <p className="text-[#666B66] text-xs max-w-sm mx-auto mb-5">
                  Tidak ada pembayaran paket yang tertunda saat ini. Anda dapat membeli paket latihan baru kapan saja.
                </p>
                <Link
                  to="/dashboard/booking?action=order"
                  className="inline-flex items-center gap-1.5 px-4 h-9 bg-[#163D2B] hover:bg-[#112F21] text-white rounded-lg text-xs font-medium transition-colors"
                >
                  <HiPlus className="w-4 h-4" />
                  <span>Pesan Paket Pelatihan Baru</span>
                </Link>
              </>
            ) : (
              <>
                <HiClock className="w-12 h-12 text-[#9FA49F] mx-auto mb-3" />
                <h3 className="text-base font-medium text-[#181A18] mb-1">Belum Ada Riwayat Pembayaran</h3>
                <p className="text-[#666B66] text-xs max-w-sm mx-auto">
                  Catatan transaksi pembayaran yang telah lunas akan tersimpan di sini.
                </p>
              </>
            )}
          </div>
        ) : (
          displayedDues.map((item) => {
            const isLunas = item.status === DUES_STATUS.PAID;
            const isMonthlyFee = String(item.packageName || '').includes('Iuran Anggota');

            return (
              <div
                key={item.id}
                className="bg-white rounded-xl border border-[rgba(24,26,24,0.09)] p-5 sm:p-6 shadow-[0_1px_2px_rgba(24,26,24,0.04)] hover:border-[rgba(24,26,24,0.18)] transition-colors"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                  <div className="min-w-0 space-y-2.5 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      {isLunas ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-medium bg-[#EEF4F0] text-[#163D2B] border border-[#BDD3C5]">
                          <HiCheckCircle className="w-3.5 h-3.5 text-[#163D2B]" />
                          <span>Pembayaran berhasil (lunas)</span>
                        </span>
                      ) : item.paymentStatus === 'rejected' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-medium bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]">
                          <span>Tidak valid · unggah ulang bukti</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-medium bg-[#FFFBEB] text-[#92400E] border border-[#E5CFA0]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#D97706]" />
                          <span>Menunggu verifikasi admin</span>
                        </span>
                      )}

                      <span className="text-xs px-2.5 py-0.5 rounded-md bg-[#F0EEE8] text-[#525652] font-medium border border-[rgba(24,26,24,0.08)]">
                        {formatCategoryName(item.packageCategory)}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-base sm:text-lg font-medium text-[#181A18] tracking-tight">
                        {item.packageName}
                      </h3>

                      {isMonthlyFee ? (
                        <p className="text-xs text-slate-500 mt-0.5">
                          Keanggotaan Bulanan • Pemeliharaan Fasilitas & Basecamp Klub
                        </p>
                      ) : (
                        <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 mt-1">
                          {item.sessionCount && (
                            <span className="font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md">
                              {item.sessionCount} Sesi Latihan
                            </span>
                          )}
                          {item.duration && <span>• Durasi {item.duration}</span>}
                          {item.courtNote && <span>• {item.courtNote}</span>}
                        </div>
                      )}
                    </div>

                    {/* Info Tanggal dan Metode Pembayaran */}
                    <div className="flex flex-wrap items-center gap-y-1 gap-x-4 text-xs text-slate-500 pt-1">
                      <div className="flex items-center gap-1.5">
                        <HiCalendarDays className="w-4 h-4 text-slate-400" />
                        <span>
                          Tanggal Beli:{' '}
                          <strong className="text-slate-800 font-semibold">
                            {item.createdAtDate ? formatDateTime(item.createdAtDate) : 'Hari ini'}
                          </strong>
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <HiBanknotes className="w-4 h-4 text-slate-400" />
                        <span>
                          Metode:{' '}
                          <strong className="text-slate-800 font-semibold">
                            {formatPaymentMethod(item.paymentMethod)}
                          </strong>
                        </span>
                      </div>

                      {isLunas && item.paidAtDate && (
                        <div className="flex items-center gap-1 text-emerald-700 font-bold">
                          <HiCheck className="w-4 h-4" />
                          <span>Dikonfirmasi: {formatDateTime(item.paidAtDate)}</span>
                        </div>
                      )}

                      {item.proofUrl && (
                        <a
                          href={resolveAssetUrl(item.proofUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sky-700 underline font-semibold"
                        >
                          Lihat Bukti Terunggah
                        </a>
                      )}
                    </div>
                    {item.paymentStatus === 'rejected' && item.rejectReason && (
                      <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                        <strong>Alasan Penolakan Admin:</strong> {item.rejectReason}
                      </div>
                    )}
                  </div>

                  {/* Bagian Nominal & Tombol Aksi Kanan */}
                  <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-3 pt-3 lg:pt-0 border-t sm:border-t-0 border-slate-100 shrink-0">
                    <div className="text-left sm:text-right">
                      <span className="text-[11px] font-medium text-slate-400 block">
                        Total Pembayaran
                      </span>
                      <p className="text-base font-bold text-slate-900 tracking-tight">
                        {formatCurrency(item.amount)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
                      {isLunas ? (
                        <Link
                          to="/dashboard/booking"
                          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs sm:text-sm font-bold shadow-xs hover:shadow transition-all cursor-pointer"
                        >
                          <HiCalendarDays className="w-4 h-4" />
                          <span>Jadwalkan Sesi Latihan</span>
                        </Link>
                      ) : (
                        <div className="flex flex-col sm:items-end gap-2 w-full sm:w-auto">
                          <label className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer">
                            <span>{item.proofUrl ? 'Unggah Ulang Bukti Transfer' : 'Unggah Bukti Transfer'}</span>
                            <input
                              type="file"
                              accept=".jpg,.jpeg,.png,.webp,.pdf"
                              className="hidden"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                try {
                                  const res = await uploadPaymentProof(file);
                                  if (item.duesDocId) {
                                    await reuploadDuesProof(item.duesDocId, { proofUrl: res.proofUrl });
                                  } else if (item.packageDocId) {
                                    await reuploadPackageProof(item.packageDocId, { proofUrl: res.proofUrl });
                                  }
                                  const refreshed = await getUserDues(userProfile.uid);
                                  setDuesList(refreshed);
                                } catch (err) {
                                  await showAlert(err?.message || 'Gagal mengunggah bukti transfer.', {
                                    title: 'Gagal Mengunggah',
                                    variant: 'danger',
                                  });
                                }
                              }}
                            />
                          </label>
                          <button
                            onClick={() => handleChatAdminWA(item)}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#163D2B] hover:bg-[#112F21] text-white rounded-xl text-xs font-bold shadow-xs hover:shadow transition-all cursor-pointer w-full sm:w-auto"
                            title="Buka WhatsApp untuk kirim bukti bayar ke Admin"
                          >
                            <HiChatBubbleLeftRight className="w-4 h-4 text-emerald-300" />
                            <span>Kirim Bukti via WhatsApp</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default MyDuesPage;
