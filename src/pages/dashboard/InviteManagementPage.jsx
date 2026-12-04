import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { createInviteToken, getAllInviteTokens, deleteInviteToken } from '../../services/inviteService';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import {
  HiLink,
  HiClipboard,
  HiCheckCircle,
  HiShieldCheck,
  HiAcademicCap,
  HiClock,
  HiPlusCircle,
  HiTrash,
} from 'react-icons/hi2';
import { format } from 'date-fns';
import { id as localeId } from 'date-fns/locale';

const InviteManagementPage = () => {
  const { currentUser } = useAuth();
  const [tokens, setTokens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  // Role selection & expiration fields for new token
  const [selectedRole, setSelectedRole] = useState('admin');
  const [expiresHours, setExpiresHours] = useState(72);
  const [generateError, setGenerateError] = useState('');
  const [createdInviteResult, setCreatedInviteResult] = useState(null);
  const [copiedMsgId, setCopiedMsgId] = useState(false);

  const fetchTokens = useCallback(async () => {
    try {
      const data = await getAllInviteTokens();
      setTokens(data);
    } catch (error) {
      console.error('Error fetching tokens:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTokens();
  }, [fetchTokens]);

  const handleGenerate = async (e) => {
    e?.preventDefault();
    setGenerateError('');
    setCreatedInviteResult(null);

    setGenerating(true);
    try {
      const res = await createInviteToken(currentUser.uid, {
        role: selectedRole,
        expiresInHours: expiresHours,
      });
      setCreatedInviteResult(res);
      await fetchTokens();
    } catch (error) {
      console.error('Error generating token:', error);
      setGenerateError(error?.message || 'Gagal membuat undangan privat.');
    } finally {
      setGenerating(false);
    }
  };

  const getInviteUrl = (code, role = 'admin') => {
    const base = window.location.origin;
    const prefix = role === 'coach' ? '/coach/invite' : '/admin/invite';
    return `${base}${prefix}?token=${code}`;
  };

  const handleCopyFullMessage = async () => {
    if (!createdInviteResult) return;
    const url = getInviteUrl(createdInviteResult.code, createdInviteResult.role);
    const roleLabel = createdInviteResult.role === 'coach' ? 'Pelatih Resmi' : 'Administrator';
    const text =
      `Halo,\n\n` +
      `Berikut adalah Undangan Privat untuk aktivasi akun *${roleLabel}* Volta Tenis Club:\n` +
      `• Tautan Aktivasi: ${url}\n\n` +
      `Catatan: Tautan ini bersifat privat dan hanya berlaku satu kali.`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsgId(true);
      setTimeout(() => setCopiedMsgId(false), 2500);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const handleCopy = async (code, id, role = 'admin') => {
    try {
      await navigator.clipboard.writeText(getInviteUrl(code, role));
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const handleDeleteToken = async (tokenId) => {
    if (!window.confirm('Hapus dan nonaktifkan tautan undangan ini?')) return;
    try {
      await deleteInviteToken(tokenId);
      await fetchTokens();
    } catch (err) {
      alert(err?.message || 'Gagal menghapus undangan.');
    }
  };

  const getTokenStatus = (token) => {
    if (token.isUsed) return { label: 'Terpakai', variant: 'success' };
    if (token.expiresAt && token.expiresAt < new Date()) return { label: 'Kedaluwarsa', variant: 'danger' };
    return { label: 'Aktif', variant: 'info' };
  };

  const formatDate = (date) => {
    if (!date) return '-';
    return format(date, 'dd MMM yyyy, HH:mm', { locale: localeId });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
          Kelola Undangan Privat
        </h1>
        <p className="text-sm text-slate-500 mt-1 max-w-2xl leading-relaxed">
          Buat tautan undangan privat sekali pakai untuk mendaftarkan Admin maupun Pelatih secara tertutup.
        </p>
      </div>

      {/* Generate Section */}
      <Card>
        <div className="p-5 space-y-4">
          <h3 className="font-bold text-slate-800 flex items-center gap-2">
            <HiPlusCircle className="w-5 h-5 text-emerald-600" />
            Buat Undangan Privat Baru
          </h3>

          {generateError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
              {generateError}
            </div>
          )}

          <form onSubmit={handleGenerate} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Role Akun
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedRole('admin')}
                    className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
                      selectedRole === 'admin'
                        ? 'bg-slate-800 text-white border-slate-800'
                        : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <HiShieldCheck className="w-4 h-4" />
                    Admin
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedRole('coach')}
                    className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
                      selectedRole === 'coach'
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <HiAcademicCap className="w-4 h-4" />
                    Pelatih
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Masa Berlaku
                </label>
                <select
                  value={expiresHours}
                  onChange={(e) => setExpiresHours(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 focus:outline-none focus:border-emerald-700"
                >
                  <option value={24}>24 Jam</option>
                  <option value={48}>48 Jam</option>
                  <option value={72}>72 Jam (3 Hari)</option>
                  <option value={168}>7 Hari</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <Button
                type="submit"
                loading={generating}
                icon={HiLink}
                size="md"
              >
                Generate Undangan Privat
              </Button>
            </div>
          </form>

          {createdInviteResult && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <p className="font-bold text-emerald-950 text-sm">
                  ✓ Undangan Privat Dibuat ({createdInviteResult.role === 'coach' ? 'Pelatih' : 'Admin'})
                </p>
                <button
                  type="button"
                  onClick={handleCopyFullMessage}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs cursor-pointer"
                >
                  <HiClipboard className="w-3.5 h-3.5" />
                  <span>{copiedMsgId ? 'Pesan Tersalin!' : 'Salin Undangan untuk WhatsApp'}</span>
                </button>
              </div>
              <p className="font-mono text-[11px] text-slate-600 break-all bg-white/80 p-2 rounded border border-emerald-200">
                {getInviteUrl(createdInviteResult.code, createdInviteResult.role)}
              </p>
            </div>
          )}
        </div>
      </Card>

      {/* Token List */}
      <Card>
        <div className="p-5">
          <h3 className="font-bold text-slate-800 flex items-center gap-2 mb-4">
            <HiClock className="w-5 h-5 text-slate-400" />
            Riwayat Undangan
          </h3>

          {loading ? (
            <div className="flex items-center justify-center py-10">
              <div className="w-8 h-8 border-3 border-emerald-200 border-t-emerald-600 rounded-full animate-spin" />
            </div>
          ) : tokens.length === 0 ? (
            <div className="text-center py-10">
              <p className="text-slate-400 text-sm">Belum ada undangan yang dibuat.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {tokens.map((token) => {
                const status = getTokenStatus(token);
                const isActive = !token.isUsed && (!token.expiresAt || token.expiresAt >= new Date());

                return (
                  <div
                    key={token.id}
                    className={`p-4 rounded-xl border transition-all ${
                      isActive
                        ? 'bg-white border-slate-200 hover:border-emerald-200 hover:shadow-sm'
                        : 'bg-slate-50 border-slate-100'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <Badge variant={status.variant}>{status.label}</Badge>
                          <span className="text-xs font-bold text-slate-600 uppercase">
                            {token.role === 'coach' ? 'Pelatih' : 'Admin'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 font-mono truncate">
                          {token.code}
                        </p>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1.5 text-xs text-slate-400">
                          <span>Dibuat: {formatDate(token.createdAt)}</span>
                          <span>Kadaluwarsa: {formatDate(token.expiresAt)}</span>
                          {token.isUsed && (
                            <span className="text-emerald-600 font-medium">
                              Digunakan: {formatDate(token.usedAt)}
                            </span>
                          )}
                        </div>
                      </div>

                      {!token.isUsed && (
                        <div className="flex items-center gap-2">
                          {isActive && (
                            <button
                              onClick={() => handleCopy(token.code, token.id, token.role)}
                              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors whitespace-nowrap"
                            >
                              {copiedId === token.id ? (
                                <>
                                  <HiCheckCircle className="w-4 h-4" />
                                  Tersalin!
                                </>
                              ) : (
                                <>
                                  <HiClipboard className="w-4 h-4" />
                                  Salin Link
                                </>
                              )}
                            </button>
                          )}
                          <button
                            onClick={() => handleDeleteToken(token.id)}
                            className="flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-semibold bg-red-50 text-red-700 hover:bg-red-100 transition-colors whitespace-nowrap"
                            title="Hapus & Nonaktifkan Undangan"
                          >
                            <HiTrash className="w-4 h-4" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
};

export default InviteManagementPage;

