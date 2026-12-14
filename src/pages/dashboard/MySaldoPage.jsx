import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { getMySaldoAndMutations } from '../../services/duesService';
import { useAuth } from '../../contexts/AuthContext';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import {
  HiWallet,
  HiArrowDownLeft,
  HiArrowUpRight,
  HiSparkles,
  HiInformationCircle,
  HiArrowPath,
} from 'react-icons/hi2';

const MySaldoPage = () => {
  const { userProfile, fetchUserProfile } = useAuth();
  const [saldo, setSaldo] = useState(Number(userProfile?.saldo || 0));
  const [mutations, setMutations] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getMySaldoAndMutations();
      setSaldo(Number(data?.saldo ?? 0));
      setMutations(Array.isArray(data?.mutations) ? data.mutations : []);
      if (fetchUserProfile) fetchUserProfile();
    } catch (err) {
      console.error('Error loading saldo:', err);
    } finally {
      setLoading(false);
    }
  }, [fetchUserProfile]);

  useEffect(() => {
    let active = true;
    getMySaldoAndMutations()
      .then((data) => {
        if (!active) return;
        setSaldo(Number(data?.saldo ?? 0));
        setMutations(Array.isArray(data?.mutations) ? data.mutations : []);
        if (fetchUserProfile) fetchUserProfile();
      })
      .catch((err) => {
        console.error('Error loading saldo:', err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchUserProfile]);

  const formatRupiah = (n) =>
    `Rp ${Math.round(Number(n || 0)).toLocaleString('id-ID')}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Saldo Saya</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Saldo deposit internal dari kompensasi hujan 50% sesi outdoor & riwayat penggunaannya.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            icon={HiArrowPath}
            onClick={loadData}
            loading={loading}
          >
            Refresh
          </Button>
          <Link to="/dashboard/booking">
            <Button size="sm" icon={HiSparkles}>
              Gunakan di Booking
            </Button>
          </Link>
        </div>
      </div>

      {/* Kartu Saldo Utama */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-2xl bg-gradient-to-br from-[#163D2B] to-[#0E261B] text-white p-6 sm:p-8 shadow-sm border border-emerald-900/40 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider font-semibold text-emerald-300">
                <HiWallet className="w-4 h-4" />
                Total Saldo Deposit Member
              </span>
              <p className="text-3xl sm:text-4xl font-extrabold tracking-tight mt-2 text-white">
                {formatRupiah(saldo)}
              </p>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-200 border border-emerald-400/30">
              Aktif Siap Pakai
            </span>
          </div>

          <div className="mt-6 pt-4 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-emerald-100/90">
            <div>
              <span className="text-emerald-300 block font-semibold">Total Pemasukan Saldo</span>
              <span className="text-base font-bold text-white">
                {formatRupiah(
                  mutations
                    .filter((m) => m.type === 'credit')
                    .reduce((acc, m) => acc + Number(m.amount || 0), 0)
                )}
              </span>
            </div>
            <div>
              <span className="text-emerald-300 block font-semibold">Total Pemakaian Saldo</span>
              <span className="text-base font-bold text-white">
                {formatRupiah(
                  mutations
                    .filter((m) => m.type === 'debit')
                    .reduce((acc, m) => acc + Number(m.amount || 0), 0)
                )}
              </span>
            </div>
          </div>
        </div>

        <Card className="bg-emerald-50/60 border-emerald-200/80">
          <div className="flex items-start gap-2.5">
            <HiInformationCircle className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div className="space-y-2 text-xs text-slate-700 leading-relaxed">
              <p className="font-bold text-emerald-950 text-sm">Kebijakan Hujan & Saldo Volta</p>
              <p>
                • <strong>Hujan &lt; 15 menit (Outdoor):</strong> Sesi dianggap batal karena cuaca, kuota sesi dikembalikan <strong>100% utuh</strong> (Free Reschedule).
              </p>
              <p>
                • <strong>Hujan 15 – 30 menit (Outdoor):</strong> Diterapkan pemotongan <strong>0,5 sesi</strong> atau kompensasi <strong>50% biaya ke Saldo Saya</strong> setelah verifikasi Admin.
              </p>
              <p>
                • <strong>Pemakaian:</strong> Centang opsi <em>Gunakan Saldo Saya</em> saat membeli paket baru di menu <strong>Booking &amp; Paket</strong> untuk memotong tagihan otomatis.
              </p>
            </div>
          </div>
        </Card>
      </div>

      {/* Riwayat Mutasi Saldo */}
      <Card>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900">Riwayat Mutasi Saldo</h2>
          <span className="text-xs text-slate-500">{mutations.length} transaksi tercatat</span>
        </div>

        {loading ? (
          <div className="py-10 text-center text-sm text-slate-400">Memuat riwayat saldo...</div>
        ) : mutations.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-slate-200 rounded-xl">
            <HiWallet className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-600">Belum ada riwayat mutasi saldo</p>
            <p className="text-xs text-slate-400 mt-1">
              Kompensasi hujan 50% atau potongan saldo saat pembelian paket akan tampil di sini.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {mutations.map((item) => {
              const isCredit = item.type === 'credit';
              return (
                <div
                  key={item.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                        isCredit
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-amber-100 text-amber-700'
                      }`}
                    >
                      {isCredit ? (
                        <HiArrowDownLeft className="w-4 h-4" />
                      ) : (
                        <HiArrowUpRight className="w-4 h-4" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                      <p className="text-xs text-slate-500">{item.description}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {item.createdAt
                          ? new Date(item.createdAt).toLocaleString('id-ID', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })
                          : '-'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`text-sm font-bold ${
                        isCredit ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {isCredit ? '+' : '-'} {formatRupiah(item.amount)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
};

export default MySaldoPage;
