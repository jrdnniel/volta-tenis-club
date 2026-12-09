import { useState, useEffect } from 'react';
import {
  BASECAMP_SCHEDULE_CONFIG,
  BASECAMP_MAX_COACHES,
  fetchBasecampScheduleConfig,
  saveBasecampScheduleConfig,
} from '../../services/courtService';
import { getAllCoaches } from '../../services/memberService';
import { getAllCoachSchedules } from '../../services/coachService';
import { TIME_SLOTS as ALL_SLOT_OPTIONS } from '../../utils/constants';
import Card from '../common/Card';
import Button from '../common/Button';
import Modal from '../common/Modal';
import Spinner from '../common/Spinner';
import {
  HiClock,
  HiCheckCircle,
  HiArrowPath,
  HiSparkles,
  HiExclamationTriangle,
  HiAcademicCap,
  HiUserPlus,
  HiTrash,
} from 'react-icons/hi2';

const ORDERED_DAYS = [
  { id: 1, short: 'Sen', full: 'Senin' },
  { id: 2, short: 'Sel', full: 'Selasa' },
  { id: 3, short: 'Rab', full: 'Rabu' },
  { id: 4, short: 'Kam', full: 'Kamis' },
  { id: 5, short: 'Jum', full: 'Jumat' },
  { id: 6, short: 'Sab', full: 'Sabtu' },
  { id: 0, short: 'Min', full: 'Minggu' },
];

const BASECAMP_TABS = [
  { id: 'kosek', label: 'Kosek Polonia' },
  { id: 'emerald', label: 'Emerald Garden' },
  { id: 'karya', label: 'Indoor Karya' },
];

const addOneHour = (hhmm) => {
  const [h, m] = String(hhmm || '').split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  return `${String((h + 1) % 24).padStart(2, '0')}.${String(m).padStart(2, '0')}`;
};

const formatSlotsSummary = (slots = []) => {
  if (!Array.isArray(slots) || slots.length === 0) return 'Belum ada jam';
  const sorted = [...slots].sort();
  return `${sorted[0].replace(':', '.')} – ${addOneHour(sorted[sorted.length - 1])} WIB`;
};

const ensureDaySchedules = (locCfg) => {
  const existing = locCfg?.daySchedules;
  const result = {};
  for (const d of ORDERED_DAYS) {
    const key = String(d.id);
    if (existing?.[key]) {
      const coachAssignments = Array.isArray(existing[key].coachAssignments)
        ? existing[key].coachAssignments.map((a) => ({
            coachId: a.coachId,
            coachName: a.coachName || '',
            slots: Array.isArray(a.slots) ? [...a.slots].filter((s) => /^\d{2}:00$/.test(s)).sort() : [],
          }))
        : [];
      const unionSlots = Array.from(
        new Set([
          ...(Array.isArray(existing[key].slots) ? existing[key].slots.filter((s) => /^\d{2}:00$/.test(s)) : []),
          ...coachAssignments.flatMap((a) => a.slots || []),
        ])
      ).sort();
      result[key] = {
        day: d.id,
        dayName: d.full,
        isOpen: Boolean(existing[key].isOpen),
        slots: unionSlots,
        coachIds: coachAssignments.map((a) => a.coachId),
        coachAssignments,
      };
    } else {
      const matching = (locCfg?.scheduleDescriptions || []).filter(
        (r) => Array.isArray(r?.days) && r.days.includes(d.id)
      );
      const slots = Array.from(
        new Set(matching.flatMap((r) => (Array.isArray(r.slots) ? r.slots : [])))
      ).sort();
      result[key] = {
        day: d.id,
        dayName: d.full,
        isOpen: slots.length > 0,
        slots,
        coachIds: [],
        coachAssignments: [],
      };
    }
  }
  return result;
};

const syncRulesFromDays = (locCfg) => {
  const daySchedules = ensureDaySchedules(locCfg);
  const openDays = ORDERED_DAYS.filter(
    (d) => daySchedules[String(d.id)]?.isOpen && daySchedules[String(d.id)]?.slots?.length > 0
  );
  const closedDays = ORDERED_DAYS.filter((d) => !openDays.some((od) => od.id === d.id));

  const groups = new Map();
  for (const d of openDays) {
    const slots = daySchedules[String(d.id)].slots;
    const sig = slots.join(',');
    if (!groups.has(sig)) {
      groups.set(sig, { days: [], slots });
    }
    groups.get(sig).days.push(d);
  }

  const scheduleDescriptions = Array.from(groups.values()).map((g) => ({
    daysText: g.days.length === 7 ? 'Setiap Hari' : g.days.map((d) => d.short).join(', '),
    timeText: formatSlotsSummary(g.slots),
    days: g.days.map((d) => d.id),
    slots: g.slots,
  }));

  const closedDaysText =
    closedDays.length > 0 ? `${closedDays.map((d) => d.full).join(', ')} Libur` : '';

  return {
    ...locCfg,
    daySchedules,
    scheduleDescriptions,
    closedDaysText,
  };
};

const cloneConfig = (cfg) => JSON.parse(JSON.stringify(cfg));

const BasecampScheduleManager = ({ onSaved }) => {
  const [config, setConfig] = useState(() => {
    const base = cloneConfig(BASECAMP_SCHEDULE_CONFIG);
    for (const loc of ['kosek', 'karya', 'emerald']) {
      base[loc] = syncRulesFromDays(base[loc]);
    }
    return base;
  });
  const [coaches, setCoaches] = useState([]);
  const [coachSchedules, setCoachSchedules] = useState([]);
  const [loadingCoachSchedules, setLoadingCoachSchedules] = useState(false);
  const [activeLoc, setActiveLoc] = useState('kosek');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Modal Pemilihan Pelatih + Jam Ketersediaan Coach
  const [pickerDayId, setPickerDayId] = useState(null);
  const [focusedCoachId, setFocusedCoachId] = useState(null);
  const [pickerError, setPickerError] = useState('');

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    Promise.all([
      fetchBasecampScheduleConfig(true),
      getAllCoaches(true).catch(() => []),
    ])
      .then(([cfg, coachList]) => {
        if (!mounted) return;
        const normalized = cloneConfig(BASECAMP_SCHEDULE_CONFIG);
        for (const loc of ['kosek', 'karya', 'emerald']) {
          if (cfg?.[loc]) {
            normalized[loc] = syncRulesFromDays({
              ...normalized[loc],
              ...cfg[loc],
            });
          } else {
            normalized[loc] = syncRulesFromDays(normalized[loc]);
          }
        }
        setConfig(normalized);
        setCoaches(Array.isArray(coachList) ? coachList : []);
      })
      .catch(() => {
        if (mounted) setError('Gagal memuat konfigurasi jam operasional basecamp.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const currentLoc = config[activeLoc] || BASECAMP_SCHEDULE_CONFIG[activeLoc];
  const maxCoachesForLoc = BASECAMP_MAX_COACHES[activeLoc] || 2;
  const daySchedules = ensureDaySchedules(currentLoc);

  const updateDay = (dayId, updater) => {
    const key = String(dayId);
    setConfig((prev) => {
      const loc = prev[activeLoc];
      const ensured = ensureDaySchedules(loc);
      const updatedDay = updater(ensured[key]);
      const assignments = Array.isArray(updatedDay.coachAssignments)
        ? updatedDay.coachAssignments
        : [];
      const unionSlots = Array.from(
        new Set([...(updatedDay.slots || []), ...assignments.flatMap((a) => a.slots || [])])
      ).sort();
      const nextDays = {
        ...ensured,
        [key]: {
          ...updatedDay,
          slots: unionSlots,
          coachIds: assignments.map((a) => a.coachId),
        },
      };
      return {
        ...prev,
        [activeLoc]: syncRulesFromDays({ ...loc, daySchedules: nextDays }),
      };
    });
  };

  const handleToggleDayOpen = (dayId) => {
    updateDay(dayId, (d) => ({
      ...d,
      isOpen: !d.isOpen,
      slots: !d.isOpen && d.slots.length === 0 ? ['08:00', '17:00', '18:00'] : d.slots,
    }));
  };

  const handleToggleDaySlot = (dayId, slot) => {
    updateDay(dayId, (d) => {
      const nextSlots = d.slots.includes(slot)
        ? d.slots.filter((s) => s !== slot)
        : [...d.slots, slot].sort();
      return {
        ...d,
        isOpen: nextSlots.length > 0 ? true : d.isOpen,
        slots: nextSlots,
      };
    });
  };

  const getCoachAvailabilityRanges = (coachUid, dayId) => {
    return coachSchedules.filter(
      (s) => s.coachId === coachUid && Number(s.dayOfWeek) === dayId && s.isAvailable !== false
    );
  };

  const isSlotWithinCoachAvailability = (ranges, slot) => {
    if (!ranges || ranges.length === 0) return false;
    const [h, m] = slot.split(':').map(Number);
    const endStr = `${String((h + 1) % 24).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    return ranges.some((s) => s.startTime <= slot && s.endTime >= endStr);
  };

  const openCoachPicker = (dayId) => {
    setPickerDayId(dayId);
    setPickerError('');
    const existing = daySchedules[String(dayId)]?.coachAssignments || [];
    setFocusedCoachId(existing[0]?.coachId || null);
    refreshCoachSchedules();
  };

  const refreshCoachSchedules = async () => {
    setLoadingCoachSchedules(true);
    setPickerError('');
    setCoachSchedules([]);
    try {
      const schedules = await getAllCoachSchedules();
      setCoachSchedules(Array.isArray(schedules) ? schedules : []);
    } catch (err) {
      setPickerError(err?.message || 'Gagal memuat jadwal ketersediaan coach. Coba muat ulang.');
    } finally {
      setLoadingCoachSchedules(false);
    }
  };

  const handleSelectCoachInPicker = (coach) => {
    if (pickerDayId === null) return;
    setPickerError('');
    const cid = coach.uid || coach.id;
    const cname = coach.displayName || coach.name || 'Coach';
    const dayCfg = daySchedules[String(pickerDayId)];
    const assignments = Array.isArray(dayCfg?.coachAssignments) ? dayCfg.coachAssignments : [];
    const alreadyExists = assignments.some((a) => a.coachId === cid);

    if (!alreadyExists && assignments.length >= maxCoachesForLoc) {
      setPickerError(
        `Maksimal ${maxCoachesForLoc} pelatih untuk ${currentLoc.name}. Hapus salah satu pelatih terlebih dahulu jika ingin mengganti.`
      );
      return;
    }

    setFocusedCoachId(cid);

    if (!alreadyExists) {
      // Otomatis sarankan slot yang sesuai dengan jam ketersediaan coach jika ada
      const ranges = getCoachAvailabilityRanges(cid, pickerDayId);
      const matchingSlots = ALL_SLOT_OPTIONS.filter((slot) =>
        isSlotWithinCoachAvailability(ranges, slot)
      );
      const defaultSlots =
        matchingSlots.length > 0
          ? matchingSlots.filter((s) => dayCfg?.slots?.includes(s)).length > 0
            ? matchingSlots.filter((s) => dayCfg?.slots?.includes(s))
            : matchingSlots
          : [];

      updateDay(pickerDayId, (d) => ({
        ...d,
        isOpen: true,
        coachAssignments: [
          ...(d.coachAssignments || []),
          { coachId: cid, coachName: cname, slots: defaultSlots },
        ],
      }));
    }
  };

  const handleToggleCoachSlotInPicker = (coachId, slot) => {
    if (pickerDayId === null) return;
    setPickerError('');
    updateDay(pickerDayId, (d) => {
      const nextAssignments = (d.coachAssignments || []).map((a) => {
        if (a.coachId !== coachId) return a;
        const curSlots = Array.isArray(a.slots) ? a.slots : [];
        const nextSlots = curSlots.includes(slot)
          ? curSlots.filter((s) => s !== slot)
          : [...curSlots, slot].sort();
        return { ...a, slots: nextSlots };
      });
      return { ...d, coachAssignments: nextAssignments };
    });
  };

  const handleRemoveCoachAssignment = (dayId, coachId) => {
    setPickerError('');
    updateDay(dayId, (d) => ({
      ...d,
      coachAssignments: (d.coachAssignments || []).filter((a) => a.coachId !== coachId),
    }));
    if (focusedCoachId === coachId) {
      setFocusedCoachId(null);
    }
  };

  const handleAutoGenerateBadge = () => {
    const synced = syncRulesFromDays(currentLoc);
    const badge =
      synced.scheduleDescriptions.length > 0
        ? synced.scheduleDescriptions.map((r) => `${r.daysText}: ${r.timeText}`).join(' | ')
        : 'Tutup Sementara';
    setConfig((prev) => ({
      ...prev,
      [activeLoc]: { ...synced, scheduleBadge: badge },
    }));
  };

  const handleResetDefaultLoc = () => {
    const def = syncRulesFromDays(cloneConfig(BASECAMP_SCHEDULE_CONFIG[activeLoc]));
    setConfig((prev) => ({ ...prev, [activeLoc]: def }));
    setSuccess(`Konfigurasi ${def.name} dikembalikan ke standar awal (klik Simpan untuk menerapkan).`);
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const payload = cloneConfig(config);
      for (const loc of ['kosek', 'karya', 'emerald']) {
        payload[loc] = syncRulesFromDays(payload[loc]);
      }
      const res = await saveBasecampScheduleConfig(payload);
      if (res?.config) {
        setConfig(cloneConfig(res.config));
      }
      setSuccess('Jadwal operasional In Basecamp & daftar Coach berhasil disimpan.');
      if (onSaved) onSaved();
      setTimeout(() => setSuccess(''), 5000);
    } catch (err) {
      setError(err.message || 'Gagal menyimpan konfigurasi jadwal basecamp.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48">
        <Spinner size="lg" />
      </div>
    );
  }

  const pickerDayInfo = pickerDayId !== null ? ORDERED_DAYS.find((d) => d.id === pickerDayId) : null;
  const pickerDayCfg = pickerDayId !== null ? daySchedules[String(pickerDayId)] : null;
  const pickerAssignments = pickerDayCfg?.coachAssignments || [];
  const focusedCoachObj = focusedCoachId
    ? coaches.find((c) => (c.uid || c.id) === focusedCoachId)
    : null;
  const focusedAssignment = focusedCoachId
    ? pickerAssignments.find((a) => a.coachId === focusedCoachId)
    : null;
  const focusedCoachRanges =
    focusedCoachId && pickerDayId !== null
      ? getCoachAvailabilityRanges(focusedCoachId, pickerDayId)
      : [];

  return (
    <div className="space-y-6">
      {/* Info Banner */}
      <div className="p-4 bg-[#EEF4F0] border border-[#BDD3C5] rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <HiClock className="w-5 h-5 text-[#163D2B] shrink-0 mt-0.5" />
          <div className="text-xs text-[#181A18] leading-relaxed">
            <p className="font-medium">Jadwal Operasional &amp; Penugasan Coach In Basecamp</p>
            <p className="text-[#525652] mt-0.5 font-mono tabular-nums">
              Pilih hari aktif dan Coach per Basecamp (Maks: Kosek 4, Emerald 2, Karya 2 Coach). Hanya Coach di daftar ini yang tersedia untuk Member.
            </p>
          </div>
        </div>
        <Button onClick={handleSave} loading={saving} icon={HiCheckCircle} className="shrink-0">
          Simpan Semua Jadwal
        </Button>
      </div>

      {error && (
        <div className="bg-[#FCEEEE] border border-[#E7BDBD] text-[#8E2A2A] px-4 py-3 rounded-lg text-sm flex items-center gap-2">
          <HiExclamationTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="bg-[#EEF4F0] border border-[#BDD3C5] text-[#163D2B] px-4 py-3 rounded-lg text-sm">
          {success}
        </div>
      )}

      {/* Sub-Tabs Pilih Basecamp */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {BASECAMP_TABS.map((tab) => {
            const isActive = activeLoc === tab.id;
            const maxCap = BASECAMP_MAX_COACHES[tab.id];
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveLoc(tab.id)}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium border transition-colors cursor-pointer flex items-center gap-2 ${
                  isActive
                    ? 'bg-[#163D2B] text-white border-[#163D2B]'
                    : 'bg-white text-[#181A18] border-[rgba(24,26,24,0.12)] hover:bg-[#F4F2EC]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[11px] px-1.5 py-0.5 rounded-md font-mono tabular-nums font-medium ${
                    isActive ? 'bg-white/15 text-[#FAF8F3]' : 'bg-[#F4F2EC] text-[#525652]'
                  }`}
                >
                  Maks {maxCap}
                </span>
              </button>
            );
          })}
        </div>

        <Button variant="secondary" size="sm" icon={HiArrowPath} onClick={handleResetDefaultLoc}>
          Reset {currentLoc.name} ke Default
        </Button>
      </div>

      {/* Ringkasan Landing Page */}
      <Card>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-[#181A18]">
                Ringkasan tampil di Landing Page ({currentLoc.name})
              </label>
              <button
                type="button"
                onClick={handleAutoGenerateBadge}
                className="text-xs font-medium text-[#163D2B] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <HiSparkles className="w-3.5 h-3.5" />
                Buat otomatis
              </button>
            </div>
            <input
              type="text"
              value={currentLoc.scheduleBadge || ''}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  [activeLoc]: { ...prev[activeLoc], scheduleBadge: e.target.value },
                }))
              }
              className="w-full h-10 px-3 text-sm border border-[rgba(24,26,24,0.16)] rounded-lg bg-white text-[#181A18] focus:outline-none focus:border-[#163D2B] focus:ring-1 focus:ring-[#163D2B]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#181A18] mb-1.5">
              Catatan hari libur (opsional)
            </label>
            <input
              type="text"
              value={currentLoc.closedDaysText || ''}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  [activeLoc]: { ...prev[activeLoc], closedDaysText: e.target.value },
                }))
              }
              className="w-full h-10 px-3 text-sm border border-[rgba(24,26,24,0.16)] rounded-lg bg-white text-[#181A18] focus:outline-none focus:border-[#163D2B] focus:ring-1 focus:ring-[#163D2B]"
              placeholder="Contoh: Minggu Libur"
            />
          </div>
        </div>
      </Card>

      {/* Daftar Hari Senin - Minggu */}
      <div className="space-y-4">
        {ORDERED_DAYS.map((dayInfo) => {
          const dayCfg = daySchedules[String(dayInfo.id)];
          const isOpen = Boolean(dayCfg?.isOpen);
          const assignments = Array.isArray(dayCfg?.coachAssignments) ? dayCfg.coachAssignments : [];

          return (
            <Card key={dayInfo.id}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-[rgba(24,26,24,0.08)]">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-base font-medium text-[#181A18]">{dayInfo.full}</span>
                  <span
                    className={`px-2.5 py-0.5 rounded-md text-xs font-mono tabular-nums font-medium ${
                      isOpen
                        ? 'bg-[#EEF4F0] text-[#163D2B]'
                        : 'bg-[#F4F2EC] text-[#666B66]'
                    }`}
                  >
                    {isOpen ? `Buka (${dayCfg.slots.length} slot)` : 'Tutup / Libur'}
                  </span>
                  {isOpen && (
                    <span className="px-2.5 py-0.5 rounded-md text-xs font-mono tabular-nums font-medium bg-[#EDF3F8] text-[#234A6E]">
                      {assignments.length}/{maxCoachesForLoc} coach
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 self-start sm:self-auto">
                  {isOpen && (
                    <Button
                      type="button"
                      size="sm"
                      icon={HiUserPlus}
                      onClick={() => openCoachPicker(dayInfo.id)}
                    >
                      Pilih Pelatih ({assignments.length}/{maxCoachesForLoc})
                    </Button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleToggleDayOpen(dayInfo.id)}
                    className={`h-8 px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      isOpen
                        ? 'bg-[#FCEEEE] text-[#8E2A2A] border-[#E7BDBD] hover:bg-[#F9DFDF]'
                        : 'bg-[#163D2B] text-white border-[#163D2B] hover:bg-[#112F21]'
                    }`}
                  >
                    {isOpen ? 'Tutup Hari Ini' : 'Buka Hari Ini'}
                  </button>
                </div>
              </div>

              {isOpen && (
                <div className="pt-4 space-y-4">
                  {/* Daftar Pelatih & Jamnya pada Blok Hari Ini */}
                  <div>
                    <label className="text-xs font-medium text-[#181A18] flex items-center gap-1.5 mb-2">
                      <HiAcademicCap className="w-4 h-4 text-[#163D2B]" />
                      <span>Pelatih &amp; jam bertugas di {currentLoc.name} ({dayInfo.full}):</span>
                    </label>
                    {assignments.length === 0 ? (
                      <div className="p-3 rounded-lg bg-[#FDF8EB] border border-[#E5CFA0] text-xs text-[#7C5314]">
                        Belum ada pelatih yang dipilih untuk hari {dayInfo.full}. Klik tombol <strong>&ldquo;Pilih Pelatih&rdquo;</strong> di atas agar pelatih tersedia untuk Member.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {assignments.map((asg) => {
                          const coachInfo = coaches.find((c) => (c.uid || c.id) === asg.coachId);
                          const displayName = coachInfo?.displayName || coachInfo?.name || asg.coachName || 'Coach';
                          return (
                            <div
                              key={asg.coachId}
                              className="p-3 rounded-lg bg-[#F2F7F4] border border-[#BDD3C5] flex items-start justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-[#181A18] truncate">
                                  {displayName}
                                </p>
                                <p className="text-xs font-mono tabular-nums text-[#163D2B] mt-1">
                                  {asg.slots && asg.slots.length > 0
                                    ? `Jam: ${asg.slots.join(', ')}`
                                    : 'Belum ada jam dipilih'}
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    openCoachPicker(dayInfo.id);
                                    setFocusedCoachId(asg.coachId);
                                  }}
                                  className="text-xs font-medium px-2.5 py-1 rounded-md bg-white border border-[rgba(24,26,24,0.16)] text-[#163D2B] hover:bg-[#EEF4F0] cursor-pointer transition-colors"
                                >
                                  Ubah jam
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveCoachAssignment(dayInfo.id, asg.coachId)}
                                  className="p-1.5 rounded-md text-[#8E2A2A] hover:bg-[#FCEEEE] cursor-pointer transition-colors"
                                  title="Hapus Coach dari hari ini"
                                >
                                  <HiTrash className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Jam Operasional Umum Hari Ini */}
                  <div className="pt-3 border-t border-[rgba(24,26,24,0.08)]">
                    <label className="block text-xs font-medium text-[#181A18] mb-2">
                      Slot jam operasional lapangan ({dayInfo.full}):
                    </label>
                    <div className="grid grid-cols-4 sm:grid-cols-8 md:grid-cols-11 gap-1.5">
                      {ALL_SLOT_OPTIONS.map((slot) => {
                        const active = dayCfg.slots.includes(slot);
                        return (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => handleToggleDaySlot(dayInfo.id, slot)}
                            className={`py-1.5 px-1 rounded-md text-xs font-mono tabular-nums font-medium border transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#163D2B] text-[#FAF8F3] border-[#163D2B]'
                                : 'bg-white text-[#525652] border-[rgba(24,26,24,0.12)] hover:bg-[#F4F2EC]'
                            }`}
                          >
                            {slot}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {/* Modal Counter Pemilihan Coach & Jam Ketersediaan */}
      <Modal
        isOpen={pickerDayId !== null}
        onClose={() => {
          setPickerDayId(null);
          setFocusedCoachId(null);
          setPickerError('');
        }}
        title={`Pilih Pelatih — ${currentLoc.name} (${pickerDayInfo?.full || ''})`}
        size="lg"
      >
        <div className="space-y-4">
          {/* Counter Pemilihan Coach */}
          <div className="p-3.5 rounded-xl bg-[#181A18] text-[#FAF8F3] flex items-center justify-between">
            <div>
              <p className="text-xs text-[#A3ABA5]">Counter pemilihan pelatih ({currentLoc.name})</p>
              <p className="text-sm font-mono tabular-nums font-medium text-white mt-0.5">
                Terpilih: <span className="text-[#B8D1C2]">{pickerAssignments.length}</span> / {maxCoachesForLoc} coach
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums font-medium px-2.5 py-1 rounded-md bg-white/10 text-[#E5EDE8]">
              Maks {maxCoachesForLoc} coach
            </span>
          </div>

          {pickerError && (
            <div className="p-3 rounded-lg bg-[#FCEEEE] border border-[#E7BDBD] text-xs text-[#8E2A2A] flex items-center gap-2">
              <HiExclamationTriangle className="w-4 h-4 shrink-0" />
              <span>{pickerError}</span>
            </div>
          )}

          {/* Daftar Semua Coach */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <label className="block text-xs font-medium text-[#181A18]">
                1. Klik Coach untuk memilih &amp; melihat jam ketersediaannya:
              </label>
              <button
                type="button"
                onClick={refreshCoachSchedules}
                disabled={loadingCoachSchedules}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#163D2B] hover:underline disabled:opacity-50"
              >
                <HiArrowPath className={`w-3.5 h-3.5 ${loadingCoachSchedules ? 'animate-spin' : ''}`} />
                Segarkan
              </button>
            </div>
            {loadingCoachSchedules ? (
              <p className="text-xs text-[#666B66]">Memuat jadwal ketersediaan coach...</p>
            ) : coaches.length === 0 ? (
              <p className="text-xs text-[#666B66]">Belum ada data pelatih terdaftar.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                {coaches.map((coach) => {
                  const cid = coach.uid || coach.id;
                  const asg = pickerAssignments.find((a) => a.coachId === cid);
                  const isAssigned = Boolean(asg);
                  const isFocused = focusedCoachId === cid;
                  const ranges = pickerDayId !== null ? getCoachAvailabilityRanges(cid, pickerDayId) : [];

                  return (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => handleSelectCoachInPicker(coach)}
                      className={`p-3 rounded-lg text-left border transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                        isFocused
                          ? 'bg-[#163D2B] text-white border-[#163D2B]'
                          : isAssigned
                          ? 'bg-[#EEF4F0] text-[#181A18] border-[#163D2B]/40'
                          : 'bg-white text-[#181A18] border-[rgba(24,26,24,0.12)] hover:bg-[#F7F6F2]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium truncate">
                          {coach.displayName || coach.name}
                        </p>
                        <p
                          className={`text-[11px] font-mono tabular-nums mt-0.5 truncate ${
                            isFocused ? 'text-[#DCE7E0]' : 'text-[#666B66]'
                          }`}
                        >
                          {ranges.length > 0
                            ? `Tersedia: ${ranges.map((r) => `${r.startTime}–${r.endTime}`).join(', ')}`
                            : 'Belum isi jadwal ketersediaan'}
                        </p>
                        {isAssigned && (
                          <p
                            className={`text-[11px] font-mono tabular-nums mt-1 truncate ${
                              isFocused ? 'text-[#E5CFA0]' : 'text-[#163D2B] font-medium'
                            }`}
                          >
                            Dipilih: {asg.slots.length > 0 ? asg.slots.join(', ') : 'Pilih jam di bawah'}
                          </p>
                        )}
                      </div>
                      <span
                        className={`text-[11px] font-medium px-2 py-0.5 rounded-md shrink-0 ${
                          isAssigned
                            ? isFocused
                              ? 'bg-white text-[#163D2B]'
                              : 'bg-[#163D2B] text-white'
                            : 'bg-[#F4F2EC] text-[#525652]'
                        }`}
                      >
                        {isAssigned ? 'Terpilih' : 'Pilih'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Panel Jam Ketersediaan Coach Terpilih */}
          {focusedCoachId && focusedAssignment && (
            <div className="p-4 rounded-xl bg-[#F7F6F2] border border-[rgba(24,26,24,0.1)] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-medium text-[#181A18]">
                    2. Jam ketersediaan {focusedCoachObj?.displayName || focusedAssignment.coachName} ({pickerDayInfo?.full})
                  </h4>
                  <p className="text-xs text-[#525652] mt-0.5">
                    {focusedCoachRanges.length > 0 ? (
                      <>
                        Jadwal Coach:{' '}
                        <strong className="font-mono tabular-nums text-[#163D2B]">
                          {focusedCoachRanges.map((r) => `${r.startTime} – ${r.endTime}`).join(', ')}
                        </strong>
                        . Pilih jam sesi yang sesuai di bawah ini:
                      </>
                    ) : (
                      'Coach belum mengisi jadwal ketersediaan pada hari ini. Anda dapat memilih jam secara manual:'
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveCoachAssignment(pickerDayId, focusedCoachId)}
                  className="text-xs text-[#8E2A2A] hover:underline font-medium flex items-center gap-1 self-start sm:self-auto cursor-pointer"
                >
                  <HiTrash className="w-3.5 h-3.5" />
                  Hapus coach ini
                </button>
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                {ALL_SLOT_OPTIONS.map((slot) => {
                  const isPicked = focusedAssignment.slots.includes(slot);
                  const matchesAvail = isSlotWithinCoachAvailability(focusedCoachRanges, slot);
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => handleToggleCoachSlotInPicker(focusedCoachId, slot)}
                      className={`py-1.5 px-1 rounded-md text-xs font-mono tabular-nums font-medium border transition-colors cursor-pointer ${
                        isPicked
                          ? 'bg-[#163D2B] text-white border-[#163D2B]'
                          : matchesAvail
                          ? 'bg-[#EEF4F0] text-[#163D2B] border-[#BDD3C5] hover:bg-[#E1ECE5]'
                          : 'bg-white text-[#8A908A] border-[rgba(24,26,24,0.12)] hover:bg-[#F4F2EC]'
                      }`}
                      title={matchesAvail ? 'Sesuai jam ketersediaan Coach' : 'Di luar jam ketersediaan Coach'}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end pt-3 border-t border-[rgba(24,26,24,0.08)]">
            <Button
              type="button"
              onClick={() => {
                setPickerDayId(null);
                setFocusedCoachId(null);
                setPickerError('');
              }}
            >
              Selesai &amp; Terapkan ke {pickerDayInfo?.full}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default BasecampScheduleManager;
