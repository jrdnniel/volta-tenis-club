import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import {
  getAllApplications,
  updateApplicationStatus,
  APPLICATION_STATUS,
} from '../../services/coachApplicationService';
import { createInviteToken } from '../../services/inviteService';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import {
  HiAcademicCap,
  HiEnvelope,
  HiPhone,
  HiCheckCircle,
  HiXCircle,
  HiEye,
  HiClock,
  HiFunnel,
  HiLink,
  HiClipboard,
} from 'react-icons/hi2';
import { format } from 'date-fns';
import { id as localeId } from 'date-fns/locale';

const CoachApplicationsPage = () => {
  const { currentUser } = useAuth();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [selectedApp, setSelectedApp] = useState(null);
  const [showDetail, setShowDetail] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [reviewNote, setReviewNote] = useState('');
  const [generatedCoachInvite, setGeneratedCoachInvite] = useState(null);
  const [inviteError, setInviteError] = useState('');
  const [copiedCoachInvite, setCopiedCoachInvite] = useState(false);

  const fetchApplications = useCallback(async () => {
    try {
      const data = await getAllApplications();
      setApplications(data);
    } catch (error) {
      console.error('Error fetching applications:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  const handleAction = async (applicationId, status, alsoCreateInvite = false) => {
    setActionLoading(true);
    setInviteError('');
    try {
      await updateApplicationStatus(applicationId, status, currentUser.uid, reviewNote);
      if (status === APPLICATION_STATUS.APPROVED && alsoCreateInvite && selectedApp?.email) {
        try {
          const invite = await createInviteToken(currentUser.uid, {
            role: 'coach',
            targetEmail: selectedApp.email,
            targetName: selectedApp.fullName || selectedApp.name || '',
            expiresInHours: 72,
          });
          setGeneratedCoachInvite(invite);
          await fetchApplications();
          setReviewNote('');
          return;
        } catch (invErr) {
          setInviteError(invErr?.message || 'Lamaran disetujui, namun gagal membuat link undangan otomatis.');
        }
      }
      await fetchApplications();
      setShowDetail(false);
      setReviewNote('');
    } catch (error) {
      console.error('Error updating application:', error);
    } finally {
      setActionLoading(false);
    }
  };

  const handleGenerateInviteForApproved = async () => {
    if (!selectedApp?.email) return;
    setActionLoading(true);
    setInviteError('');
    try {
      const invite = await createInviteToken(currentUser.uid, {
        role: 'coach',
        targetEmail: selectedApp.email,
        targetName: selectedApp.fullName || selectedApp.name || '',
        expiresInHours: 72,
      });
      setGeneratedCoachInvite(invite);
    } catch (err) {
      setInviteError(err?.message || 'Gagal membuat tautan undangan privat.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCopyCoachInviteMsg = async () => {
    if (!generatedCoachInvite) return;
    const url = `${window.location.origin}/coach/invite?token=${generatedCoachInvite.code}`;
    const text =
      `Halo Coach ${generatedCoachInvite.targetName || selectedApp?.fullName || ''},\n\n` +
      `Selamat! Lamaran Anda sebagai Pelatih Volta Tenis Club telah disetujui.\n` +
      `Silakan aktifkan akun Pelatih privat Anda menggunakan data berikut:\n` +
      `• Email Resmi: ${generatedCoachInvite.targetEmail}\n` +
      `• Tautan Aktivasi: ${url}\n` +
      `• PIN Keamanan (Rahasia): *${generatedCoachInvite.accessPin}*\n\n` +
      `Tautan hanya berlaku satu kali dan terkunci khusus untuk email Anda.`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCoachInvite(true);
      setTimeout(() => setCopiedCoachInvite(false), 2500);
    } catch {}
  };

  const filteredApps = filter === 'all'
    ? applications
    : applications.filter((app) => app.status === filter);

  const statusConfig = {
    [APPLICATION_STATUS.PENDING]: { label: 'Menunggu', variant: 'warning' },
    [APPLICATION_STATUS.APPROVED]: { label: 'Diterima', variant: 'success' },
    [APPLICATION_STATUS.REJECTED]: { label: 'Ditolak', variant: 'danger' },
  };

  const formatDate = (date) => {
    if (!date) return '-';
    return format(date, 'dd MMM yyyy, HH:mm', { locale: localeId });
  };

  const pendingCount = applications.filter((a) => a.status === APPLICATION_STATUS.PENDING).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Lamaran Pelatih
          </h1>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl leading-relaxed">
            Review dan kelola lamaran calon pelatih.
            {pendingCount > 0 && (
              <span className="text-amber-600 font-semibold ml-1">
                ({pendingCount} menunggu review)
              </span>
            )}
          </p>
        </div>

        {/* Filter */}
        <div className="flex items-center gap-2">
          <HiFunnel className="w-4 h-4 text-slate-400" />
          {[
            { key: 'all', label: 'Semua' },
            { key: APPLICATION_STATUS.PENDING, label: 'Pending' },
            { key: APPLICATION_STATUS.APPROVED, label: 'Diterima' },
            { key: APPLICATION_STATUS.REJECTED, label: 'Ditolak' },
          ].map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                filter === key
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Applications List */}
      <Card>
        <div className="p-5">
          {loading ? (
            <div className="flex items-center justify-center py-10">
              <div className="w-8 h-8 border-3 border-emerald-200 border-t-emerald-600 rounded-full animate-spin" />
            </div>
          ) : filteredApps.length === 0 ? (
            <div className="text-center py-10">
              <HiAcademicCap className="w-10 h-10 text-slate-200 mx-auto mb-3" />
              <p className="text-slate-400 text-sm">
                {filter === 'all' ? 'Belum ada lamaran masuk.' : 'Tidak ada lamaran dengan status ini.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredApps.map((app) => {
                const config = statusConfig[app.status] || statusConfig.pending;

                return (
                  <div
                    key={app.id}
                    className="p-4 rounded-xl border border-slate-200 hover:border-emerald-200 hover:shadow-sm bg-white transition-all"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="font-bold text-slate-800">{app.fullName}</h4>
                          <Badge variant={config.variant}>{config.label}</Badge>
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
                          <span className="flex items-center gap-1">
                            <HiEnvelope className="w-3.5 h-3.5" />
                            {app.email}
                          </span>
                          <span className="flex items-center gap-1">
                            <HiPhone className="w-3.5 h-3.5" />
                            {app.phone}
                          </span>
                          <span className="flex items-center gap-1">
                            <HiClock className="w-3.5 h-3.5" />
                            {formatDate(app.createdAt)}
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={() => {
                          setSelectedApp(app);
                          setShowDetail(true);
                          setReviewNote('');
                          setGeneratedCoachInvite(null);
                          setInviteError('');
                        }}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors whitespace-nowrap"
                      >
                        <HiEye className="w-4 h-4" />
                        Detail
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Card>

      {/* Detail Modal */}
      {showDetail && selectedApp && (
        <Modal
          isOpen={showDetail}
          onClose={() => setShowDetail(false)}
          title="Detail Lamaran"
        >
          <div className="space-y-5">
            {/* Applicant Info */}
            <div className="space-y-3">
              <div>
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Nama</p>
                <p className="text-sm font-bold text-slate-800 mt-0.5">{selectedApp.fullName}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Email</p>
                  <p className="text-sm text-slate-700 mt-0.5">{selectedApp.email}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Telepon</p>
                  <p className="text-sm text-slate-700 mt-0.5">{selectedApp.phone}</p>
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Pengalaman</p>
                <p className="text-sm text-slate-700 mt-0.5 whitespace-pre-wrap">
                  {selectedApp.experience || '-'}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Sertifikasi</p>
                <p className="text-sm text-slate-700 mt-0.5 whitespace-pre-wrap">
                  {selectedApp.certifications || '-'}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Motivasi</p>
                <p className="text-sm text-slate-700 mt-0.5 whitespace-pre-wrap">
                  {selectedApp.motivation || '-'}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Tanggal Melamar</p>
                <p className="text-sm text-slate-700 mt-0.5">{formatDate(selectedApp.createdAt)}</p>
              </div>
            </div>

            {/* Review Note */}
            {selectedApp.status === APPLICATION_STATUS.PENDING && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                    Catatan Review (opsional)
                  </label>
                  <textarea
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    rows={2}
                    placeholder="Tulis catatan untuk internal..."
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-700 placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-400 resize-none"
                  />
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <Button
                    onClick={() => handleAction(selectedApp.id, APPLICATION_STATUS.APPROVED, true)}
                    loading={actionLoading}
                    icon={HiCheckCircle}
                    className="flex-1"
                  >
                    Terima &amp; Buat Undangan Privat
                  </Button>
                  <Button
                    onClick={() => handleAction(selectedApp.id, APPLICATION_STATUS.REJECTED, false)}
                    loading={actionLoading}
                    variant="danger"
                    icon={HiXCircle}
                    className="sm:w-32"
                  >
                    Tolak
                  </Button>
                </div>
              </>
            )}

            {/* Already reviewed */}
            {selectedApp.status !== APPLICATION_STATUS.PENDING && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <p className="text-xs text-slate-500">
                    Status: <Badge variant={statusConfig[selectedApp.status]?.variant}>{statusConfig[selectedApp.status]?.label}</Badge>
                  </p>
                  {selectedApp.status === APPLICATION_STATUS.APPROVED && !generatedCoachInvite && (
                    <Button
                      size="sm"
                      icon={HiLink}
                      loading={actionLoading}
                      onClick={handleGenerateInviteForApproved}
                    >
                      Buat Undangan Akun Privat
                    </Button>
                  )}
                </div>
                {selectedApp.reviewNote && (
                  <p className="text-xs text-slate-500">Catatan: {selectedApp.reviewNote}</p>
                )}
              </div>
            )}

            {inviteError && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                {inviteError}
              </div>
            )}

            {generatedCoachInvite && (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <p className="font-bold text-emerald-950">
                    ✓ Undangan Privat Pelatih Siap Dikirim
                  </p>
                  <button
                    type="button"
                    onClick={handleCopyCoachInviteMsg}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs cursor-pointer"
                  >
                    <HiClipboard className="w-3.5 h-3.5" />
                    <span>{copiedCoachInvite ? 'Pesan Tersalin!' : 'Salin Link + PIN untuk WhatsApp'}</span>
                  </button>
                </div>
                <p className="text-emerald-900">
                  Email Terkunci: <strong>{generatedCoachInvite.targetEmail}</strong> &bull; PIN Keamanan:{' '}
                  <strong className="font-mono text-sm bg-white px-2 py-0.5 rounded border border-emerald-300">
                    {generatedCoachInvite.accessPin}
                  </strong>
                </p>
                <p className="font-mono text-[11px] text-slate-600 break-all bg-white/80 p-2 rounded border border-emerald-200">
                  {`${window.location.origin}/coach/invite?token=${generatedCoachInvite.code}`}
                </p>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
};

export default CoachApplicationsPage;

