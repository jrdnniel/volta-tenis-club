import Avatar from '../common/Avatar';
import {
  HiArrowRight,
  HiCheckCircle,
  HiClock,
  HiExclamationTriangle,
  HiXMark,
} from 'react-icons/hi2';

const AlternativeCoachModal = ({
  alternativeModal,
  selectedCoachForSession,
  isHeadCoachPackage,
  calculateEndTime,
  onSelectCoach,
  onSelectAutoAdmin,
  onSelectCourt,
  onClose,
}) => {
  if (!alternativeModal) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#181A18]/50 flex items-center justify-center p-4 overflow-y-auto animate-overlay">
      <div className="bg-white rounded-2xl max-w-xl w-full shadow-[0_16px_40px_rgba(24,26,24,0.16)] border border-[rgba(24,26,24,0.1)] overflow-hidden my-8 animate-in">
        <div className="bg-[#163D2B] text-white p-6 relative">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-5 right-5 w-8 h-8 rounded-lg text-white/75 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
            title="Tutup"
          >
            <HiXMark className="w-5 h-5" />
          </button>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-white/10 text-[#DCE7E0] text-xs font-mono tabular-nums font-medium mb-2">
            <HiClock className="w-3.5 h-3.5" />
            <span>
              Pukul {alternativeModal.slot} - {calculateEndTime(alternativeModal.slot)}
            </span>
          </div>
          <h3 className="text-xl font-medium tracking-tight text-white">
            Tetap Ingin Main Jam {alternativeModal.slot}?
          </h3>
          <p className="text-xs sm:text-sm text-[#DCE7E0] mt-1">
            {selectedCoachForSession?.displayName || 'Coach pilihan Anda'}{' '}
            {alternativeModal.status.badgeText === 'Beda Lapangan'
              ? 'sedang bertugas di lapangan berbeda pada jam berdekatan.'
              : 'sedang melatih member lain di jam ini.'}{' '}
            Pilih pelatih lain yang tersedia untuk jam tersebut.
          </p>
        </div>

        <div className="p-6 space-y-5 max-h-[65vh] overflow-y-auto">
          <div className="p-3.5 rounded-xl bg-[#FFFBEB] border border-[#E5CFA0] flex items-start gap-3 text-xs text-[#7C5314]">
            <HiExclamationTriangle className="w-4 h-4 text-[#92400E] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">
                {alternativeModal.status.badgeText === 'Beda Lapangan'
                  ? 'Kendala Kontinuitas Lapangan'
                  : 'Jadwal Coach Sudah Terisi'}
              </p>
              <p className="text-[#92400E] mt-0.5">{alternativeModal.status.reason}</p>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-xs font-semibold text-[#525652]">
                Pelatih siap melatih jam {alternativeModal.slot}
              </h4>
              <span className="text-xs font-mono tabular-nums font-medium text-[#163D2B] bg-[#EEF4F0] px-2.5 py-0.5 rounded-md border border-[#BDD3C5]">
                {alternativeModal.alternatives.length} tersedia
              </span>
            </div>

            {alternativeModal.alternatives.length > 0 ? (
              <div className="space-y-2.5">
                {alternativeModal.alternatives.map((altCoach) => {
                  const coachKey = altCoach.id || altCoach.uid;
                  return (
                    <div
                      key={coachKey}
                      className="p-3.5 rounded-xl border border-[rgba(24,26,24,0.09)] hover:border-[#163D2B]/40 bg-[#F7F6F2] transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar
                          src={altCoach.photoURL}
                          name={altCoach.displayName || altCoach.name}
                          size="md"
                          className="shrink-0"
                        />
                        <div className="min-w-0">
                          <h5 className="text-sm font-semibold text-[#181A18] truncate">
                            {altCoach.displayName || altCoach.name}
                          </h5>
                          <p className="text-xs text-[#666B66] truncate">
                            {altCoach.specialty || altCoach.experience || 'Pelatih Berlisensi Volta'}
                          </p>
                          <div className="flex items-center gap-1.5 mt-1">
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#163D2B] bg-[#EEF4F0] px-2 py-0.5 rounded-md">
                              <HiCheckCircle className="w-3 h-3 text-[#163D2B]" />
                              Kosong jam {alternativeModal.slot}
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectCoach(altCoach)}
                        className="shrink-0 h-9 px-3.5 bg-[#163D2B] hover:bg-[#112F21] text-white rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>Pilih Coach Ini</span>
                        <HiArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-[#F0EEE8] border border-[rgba(24,26,24,0.09)] text-center text-xs text-[#525652]">
                {isHeadCoachPackage
                  ? 'Paket Head Coach hanya dapat dijadwalkan bersama Coach Abdi. Silakan pilih jam atau lapangan lain.'
                  : 'Tidak ada pelatih spesifik yang kosong di jam ini. Anda dapat memilih opsi Rekomendasi Admin di bawah.'}
              </div>
            )}
          </div>

          {!isHeadCoachPackage && (
            <div className="p-3.5 rounded-lg border border-dashed border-emerald-300 bg-emerald-50/40 hover:bg-emerald-50 transition-colors flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-md bg-[#163D2B] text-white flex items-center justify-center shrink-0 font-bold text-xs">
                  V
                </div>
                <div>
                  <h5 className="text-xs sm:text-sm font-bold text-emerald-950">
                    Ditentukan oleh Admin Volta
                  </h5>
                  <p className="text-xs text-emerald-800 leading-tight">
                    Admin akan menugaskan pelatih terbaik yang siap di jam {alternativeModal.slot}.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onSelectAutoAdmin}
                className="shrink-0 px-3.5 py-2 bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 rounded-xl text-xs font-bold transition-all shadow-xs"
              >
                Pilih Opsi Admin
              </button>
            </div>
          )}

          {alternativeModal.alternativeCourts && alternativeModal.alternativeCourts.length > 0 && (
            <div className="pt-2 border-t border-slate-100">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Atau Pindah ke Lapangan Basecamp Lain di Jam Ini
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {alternativeModal.alternativeCourts.map((court) => (
                  <button
                    key={court.id}
                    type="button"
                    onClick={() => onSelectCourt(court)}
                    className="p-2.5 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/30 text-left text-xs transition-all flex items-center justify-between"
                  >
                    <div>
                      <p className="font-bold text-slate-800">{court.name}</p>
                      <p className="text-[10px] text-slate-500">{court.locationName}</p>
                    </div>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                      Pindah
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 rounded-xl text-xs font-bold transition-all"
          >
            Pilih Jam Lain
          </button>
        </div>
      </div>
    </div>
  );
};

export default AlternativeCoachModal;
