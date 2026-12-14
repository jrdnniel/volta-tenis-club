import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useDialog } from '../../contexts/DialogContext';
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
  const { showAlert, showConfirm } = useDialog();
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

  const [nowDate] = useState(() => new Date());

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
    let active = true;
    getAllInviteTokens()
      .then((data) => {
        if (active) setTokens(data);
      })
      .catch((error) => {
        console.error('Error fetching tokens:', error);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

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
    const confirmed = await showConfirm('Hapus dan nonaktifkan tautan undangan ini?', {
      title: 'Hapus Undangan',
      confirmText: 'Ya, Hapus',
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      await deleteInviteToken(tokenId);
      await fetchTokens();
    } catch (err) {
      await showAlert(err?.message || 'Gagal menghapus undangan.', { title: 'Gagal', variant: 'danger' });
    }
  };

  const getTokenStatus = (token) => {
    if (token.isUsed) return { label: 'Terpakai', variant: 'success' };
    if (token.expiresAt && token.expiresAt < nowDate) return { label: 'Kedaluwarsa', variant: 'danger' };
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
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#181A18] tracking-tight">
          Kelola Undangan Privat
        </h1>
        <p className="text-sm text-[#525652] mt-1 max-w-2xl leading-relaxed">
          Buat tautan undangan privat sekali pakai untuk mendaftarkan Admin maupun Pelatih secara tertutup.
        </p>
      </div>

      {/* Generate Section */}
      <Card>
        <div className="p-5 space-y-4">
          <h3 className="font-semibold text-[#181A18] flex items-center gap-2">
            <HiPlusCircle className="w-5 h-5 text-[#163D2B]" />
            Buat Undangan Privat Baru
          </h3>

          {generateError && (
            <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-medium">
              {generateError}
            </div>
          )}

          <form onSubmit={handleGenerate} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#181A18] mb-1.5">
                  Role Akun
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedRole('admin')}
                    className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                      selectedRole === 'admin'
                        ? 'bg-[#181A18] text-white border-[#181A18]'
                        : 'bg-white text-[#525652] border-[rgba(24,26,24,0.14)] hover:border-[rgba(24,26,24,0.28)]'
                    }`}
                  >
                    <HiShieldCheck className="w-4 h-4" />
                    Admin
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedRole('coach')}
                    className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                      selectedRole === 'coach'
                        ? 'bg-[#163D2B] text-white border-[#163D2B]'
                        : 'bg-white text-[#525652] border-[rgba(24,26,24,0.14)] hover:border-[rgba(24,26,24,0.28)]'
                    }`}
                  >
                    <HiAcademicCap className="w-4 h-4" />
                    Pelatih
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#181A18] mb-1.5">
                  Masa Berlaku
                </label>
                <select
                  value={expiresHours}
                  onChange={(e) => setExpiresHours(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-white border border-[rgba(24,26,24,0.14)] rounded-lg text-xs sm:text-sm font-medium text-[#181A18] focus:outline-none focus:border-[#163D2B]"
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
            <div className="p-4 rounded-xl bg-[#EEF4F0] border border-[#BDD3C5] space-y-2 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <p className="font-semibold text-[#163D2B] text-sm">
                  Undangan Privat Dibuat ({createdInviteResult.role === 'coach' ? 'Pelatih' : 'Admin'})
                </p>
                <button
                  type="button"
                  onClick={handleCopyFullMessage}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#163D2B] hover:bg-[#112F21] text-white font-semibold text-xs cursor-pointer transition-colors"
                >
                  <HiClipboard className="w-3.5 h-3.5" />
                  <span>{copiedMsgId ? 'Pesan Tersalin' : 'Salin Undangan untuk WhatsApp'}</span>
                </button>
              </div>
              <p className="font-mono text-[11px] text-[#525652] break-all bg-white p-2 rounded border border-[#BDD3C5]">
                {getInviteUrl(createdInviteResult.code, createdInviteResult.role)}
              </p>
            </div>
          )}
        </div>
      </Card>

      {/* Token List */}
      <Card>
        <div className="p-5">
          <h3 className="font-semibold text-[#181A18] flex items-center gap-2 mb-4">
            <HiClock className="w-5 h-5 text-[#666B66]" />
            Riwayat Undangan
          </h3>

          {loading ? (
            <div className="flex items-center justify-center py-10">
              <div className="w-7 h-7 border-2 border-[#BDD3C5] border-t-[#163D2B] rounded-full animate-spin" />
            </div>
          ) : tokens.length === 0 ? (
            <div className="text-center py-10">
              <p className="text-[#525652] text-sm">Belum ada undangan yang dibuat.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {tokens.map((token) => {
                const status = getTokenStatus(token);
                const isActive = !token.isUsed && (!token.expiresAt || token.expiresAt >= nowDate);

                return (
                  <div
                    key={token.id}
                    className={`p-4 rounded-xl border transition-colors ${
                      isActive
                        ? 'bg-white border-[rgba(24,26,24,0.09)] hover:border-[#BDD3C5]'
                        : 'bg-[#F7F6F2] border-[rgba(24,26,24,0.07)]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <Badge variant={status.variant}>{status.label}</Badge>
                          <span className="text-xs font-medium text-[#525652]">
                            {token.role === 'coach' ? 'Pelatih' : 'Admin'}
                          </span>
                        </div>
                        <p className="text-xs text-[#666B66] font-mono truncate">
                          {token.code}
                        </p>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1.5 text-xs font-mono tabular-nums text-[#666B66]">
                          <span>Dibuat: {formatDate(token.createdAt)}</span>
                          <span>Kadaluwarsa: {formatDate(token.expiresAt)}</span>
                          {token.isUsed && (
                            <span className="text-[#163D2B] font-medium">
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
                              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#EEF4F0] text-[#163D2B] hover:bg-[#DCEAE1] transition-colors whitespace-nowrap"
                            >
                              {copiedId === token.id ? (
                                <>
                                  <HiCheckCircle className="w-4 h-4" />
                                  Tersalin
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
                            className="flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-medium bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2] transition-colors whitespace-nowrap"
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

