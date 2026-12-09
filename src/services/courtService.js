import { apiRequest } from '../config/api';
import { DAYS_OF_WEEK } from '../utils/constants';

export const BASECAMP_SCHEDULE_CONFIG = {
  kosek: {
    locationId: 'kosek',
    name: 'Kosek Polonia',
    scheduleBadge: 'Pagi: Sen, Rab, Kam | Sore/Malam: Setiap Hari',
    scheduleDescriptions: [
      {
        daysText: 'Senin, Rabu, Kamis',
        timeText: '08.00 – 10.00 WIB',
        days: [1, 3, 4],
        slots: ['08:00', '09:00'],
      },
      {
        daysText: 'Senin – Minggu',
        timeText: '17.00 – 21.00 WIB',
        days: [0, 1, 2, 3, 4, 5, 6],
        slots: ['17:00', '18:00', '19:00', '20:00'],
      },
    ],
  },
  karya: {
    locationId: 'karya',
    name: 'Indoor Karya',
    scheduleBadge: 'Senin – Kamis: 07.00 – 16.00 WIB',
    scheduleDescriptions: [
      {
        daysText: 'Senin – Kamis',
        timeText: '07.00 – 16.00 WIB',
        days: [1, 2, 3, 4],
        slots: ['07:00', '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00'],
      },
    ],
    closedDaysText: 'Jumat – Minggu Libur',
  },
  emerald: {
    locationId: 'emerald',
    name: 'Emerald Garden',
    scheduleBadge: 'Pagi: Sen, Sel, Jum | Malam: Sen–Sab',
    scheduleDescriptions: [
      {
        daysText: 'Senin, Selasa, Jumat',
        timeText: '07.00 – 10.00 WIB',
        days: [1, 2, 5],
        slots: ['07:00', '08:00', '09:00'],
      },
      {
        daysText: 'Senin – Sabtu',
        timeText: '19.00 – 22.00 WIB',
        days: [1, 2, 3, 4, 5, 6],
        slots: ['19:00', '20:00', '21:00'],
      },
    ],
    closedDaysText: 'Minggu Libur',
  },
};

let cachedScheduleConfig = null;

export const fetchBasecampScheduleConfig = async (forceRefresh = false) => {
  if (cachedScheduleConfig && !forceRefresh) {
    return cachedScheduleConfig;
  }
  try {
    const data = await apiRequest('/api/courts/basecamp-schedule');
    if (data?.config) {
      cachedScheduleConfig = data.config;
      return cachedScheduleConfig;
    }
  } catch (err) {
    console.warn('Gagal membaca jadwal basecamp dari API, memakai konfigurasi default:', err);
  }
  cachedScheduleConfig = BASECAMP_SCHEDULE_CONFIG;
  return cachedScheduleConfig;
};

export const saveBasecampScheduleConfig = async (newConfig) => {
  const res = await apiRequest('/api/courts/basecamp-schedule', {
    method: 'PUT',
    body: JSON.stringify({ config: newConfig }),
  });
  cachedScheduleConfig = res?.config || newConfig;
  return { success: true, config: cachedScheduleConfig };
};

export const BASECAMP_MAX_COACHES = {
  kosek: 4,
  emerald: 2,
  karya: 2,
};

export const getConfiguredCoachIdsFromSchedule = (scheduleConfig = BASECAMP_SCHEDULE_CONFIG) => {
  const ids = new Set();
  for (const locKey of ['kosek', 'karya', 'emerald']) {
    const dayMap = scheduleConfig?.[locKey]?.daySchedules;
    if (!dayMap || typeof dayMap !== 'object') continue;
    for (const dayKey of Object.keys(dayMap)) {
      const dayRule = dayMap[dayKey];
      if (!dayRule?.isOpen) continue;
      const assignments = Array.isArray(dayRule.coachAssignments) ? dayRule.coachAssignments : [];
      for (const a of assignments) {
        if (a?.coachId) ids.add(a.coachId);
      }
      const coachIds = Array.isArray(dayRule.coachIds) ? dayRule.coachIds : [];
      for (const cid of coachIds) {
        if (cid) ids.add(cid);
      }
    }
  }
  return ids;
};

export const isCanonicalHeadCoachName = (name = '') =>
  /^(?:(?:coach\s+)?abdi(?:\s*\(head\s+coach\))?|head\s+coach\s+abdi)$/i.test(String(name).trim());

export const findCoachAssignmentForSchedule = (schedule, coach) => {
  const assignments = Array.isArray(schedule?.coachAssignments) ? schedule.coachAssignments : [];
  const coachId = String(coach?.uid || coach?.id || '').trim();
  const assignmentById = coachId
    ? assignments.find((assignment) => String(assignment?.coachId || '').trim() === coachId)
    : null;
  if (assignmentById) return assignmentById;

  if (!isCanonicalHeadCoachName(coach?.displayName || coach?.name)) return null;
  return assignments.find((assignment) => isCanonicalHeadCoachName(assignment?.coachName)) || null;
};

export const isCoachAssignedToSchedule = (schedule, coach) => {
  const coachId = String(coach?.uid || coach?.id || '').trim();
  const assignedCoachIds = Array.isArray(schedule?.assignedCoachIds) ? schedule.assignedCoachIds : [];
  return Boolean(coachId && assignedCoachIds.some((id) => String(id).trim() === coachId)) ||
    Boolean(findCoachAssignmentForSchedule(schedule, coach));
};

export const getCoachAssignmentSlots = (schedule, coach) => {
  const coachId = String(coach?.uid || coach?.id || '').trim();
  const slotsFromMap = coachId ? schedule?.coachSlotsMap?.[coachId] : null;
  if (Array.isArray(slotsFromMap) && slotsFromMap.length > 0) return slotsFromMap;

  const assignment = findCoachAssignmentForSchedule(schedule, coach);
  return Array.isArray(assignment?.slots) ? assignment.slots : [];
};

export const isCoachConfiguredForSchedule = (scheduleConfig, coach) => {
  const coachId = String(coach?.uid || coach?.id || '').trim();
  const configuredIds = getConfiguredCoachIdsFromSchedule(scheduleConfig);
  if (coachId && Array.from(configuredIds).some((id) => String(id).trim() === coachId)) return true;

  if (!isCanonicalHeadCoachName(coach?.displayName || coach?.name)) return false;
  for (const location of Object.values(scheduleConfig || {})) {
    const daySchedules = location?.daySchedules;
    if (!daySchedules || typeof daySchedules !== 'object') continue;
    for (const dayRule of Object.values(daySchedules)) {
      if (!dayRule?.isOpen) continue;
      if (findCoachAssignmentForSchedule({ coachAssignments: dayRule.coachAssignments }, coach)) return true;
    }
  }
  return false;
};

export const getBasecampScheduleForDate = (courtOrLocationId, date, overrideConfig = null) => {
  let locId = 'kosek';
  const idStr = String(courtOrLocationId || '').toLowerCase();
  if (idStr.includes('karya')) {
    locId = 'karya';
  } else if (idStr.includes('emerald')) {
    locId = 'emerald';
  } else {
    locId = 'kosek';
  }

  const activeFullConfig = overrideConfig || cachedScheduleConfig || BASECAMP_SCHEDULE_CONFIG;
  const config = activeFullConfig[locId] || BASECAMP_SCHEDULE_CONFIG[locId] || BASECAMP_SCHEDULE_CONFIG.kosek;

  if (!date) {
    return {
      isOpen: true,
      locId,
      locName: config.name,
      dayName: '',
      slots: [],
      rules: config.scheduleDescriptions,
      allRules: config.scheduleDescriptions,
    };
  }

  const dateStr = typeof date === 'string' ? date.slice(0, 10) : '';
  const dateParts = dateStr ? dateStr.split('-').map(Number) : null;
  const d = dateParts && dateParts.length === 3
    ? new Date(dateParts[0], dateParts[1] - 1, dateParts[2])
    : new Date(date);

  const dayOfWeek = d.getDay();
  const dayName = DAYS_OF_WEEK[dayOfWeek] || '';

  const dayRule = config.daySchedules?.[String(dayOfWeek)];
  if (dayRule) {
    const coachAssignments = Array.isArray(dayRule.coachAssignments)
      ? dayRule.coachAssignments.filter((a) => a?.coachId && Array.isArray(a.slots) && a.slots.length > 0)
      : [];
    const coachSlotsMap = {};
    for (const a of coachAssignments) {
      coachSlotsMap[a.coachId] = Array.from(new Set(a.slots)).sort();
    }
    const assignmentSlots = coachAssignments.flatMap((a) => a.slots || []);
    const daySlots = Array.from(
      new Set([...(Array.isArray(dayRule.slots) ? dayRule.slots : []), ...assignmentSlots])
    ).sort();
    const assignedCoachIds = Array.from(
      new Set([
        ...coachAssignments.map((a) => a.coachId),
        ...(Array.isArray(dayRule.coachIds) ? dayRule.coachIds.filter(Boolean) : []),
      ])
    );

    if (!dayRule.isOpen || daySlots.length === 0) {
      return {
        isOpen: false,
        locId,
        locName: config.name,
        dayOfWeek,
        dayName,
        slots: [],
        assignedCoachIds: [],
        coachAssignments: [],
        coachSlotsMap: {},
        rules: [],
        allRules: config.scheduleDescriptions || [],
        closedReason: `Lapangan ${config.name} tidak memiliki jadwal operasional pada hari ${dayName}. ${config.closedDaysText ? `(${config.closedDaysText})` : ''}`,
      };
    }

    return {
      isOpen: true,
      locId,
      locName: config.name,
      dayOfWeek,
      dayName,
      slots: daySlots,
      assignedCoachIds,
      coachAssignments,
      coachSlotsMap,
      rules: [
        {
          daysText: dayName,
          timeText: `${daySlots[0].replace(':', '.')} – ${daySlots[daySlots.length - 1].replace(':', '.')} WIB`,
          days: [dayOfWeek],
          slots: daySlots,
        },
      ],
      allRules: config.scheduleDescriptions || [],
    };
  }

  const matchingSchedules = (config.scheduleDescriptions || []).filter(
    (s) => Array.isArray(s.days) && s.days.includes(dayOfWeek)
  );

  if (matchingSchedules.length === 0) {
    return {
      isOpen: false,
      locId,
      locName: config.name,
      dayOfWeek,
      dayName,
      slots: [],
      assignedCoachIds: [],
      rules: [],
      allRules: config.scheduleDescriptions || [],
      closedReason: `Lapangan ${config.name} tidak memiliki jadwal operasional pada hari ${dayName}. ${config.closedDaysText ? `(${config.closedDaysText})` : ''}`,
    };
  }

  const rawSlots = Array.from(new Set(matchingSchedules.flatMap((s) => s.slots || [])));
  rawSlots.sort();

  return {
    isOpen: true,
    locId,
    locName: config.name,
    dayOfWeek,
    dayName,
    slots: rawSlots,
    assignedCoachIds: [],
    rules: matchingSchedules,
    allRules: config.scheduleDescriptions || [],
  };
};

export const VOLTA_BASECAMP_LOCATIONS = [
  {
    id: 'kosek',
    name: 'Kosek Polonia',
    address: 'Basecamp Kosek Polonia Volta Tenis Club',
    courtCount: 2,
    environment: 'outdoor',
    isIndoor: false,
    badge: '2 Lapangan (Outdoor)',
    scheduleBadge: 'Pagi: Sen, Rab, Kam | Sore/Malam: Setiap Hari',
    scheduleSummary: [
      'Senin, Rabu, Kamis: pukul 08.30–10.30 WIB',
      'Senin–Minggu: pukul 17.00–21.00 WIB',
    ],
    description: 'Fasilitas outdoor utama Volta dengan 2 hard court berkualitas tinggi di Kosek Polonia.',
    courts: [
      {
        id: 'kosek_1',
        name: 'Kosek Polonia - Court 1',
        courtNumber: 1,
        locationId: 'kosek',
        locationName: 'Kosek Polonia',
        address: 'Basecamp Kosek Polonia Volta Tenis Club',
        type: 'basecamp',
        environment: 'outdoor',
        isIndoor: false,
        surface: 'Hard Court',
        maxConcurrentSessions: 2,
        description: 'Kosek Court 1 Outdoor (Kapasitas maks. 2 slot latihan bersamaan)',
      },
      {
        id: 'kosek_2',
        name: 'Kosek Polonia - Court 2',
        courtNumber: 2,
        locationId: 'kosek',
        locationName: 'Kosek Polonia',
        address: 'Basecamp Kosek Polonia Volta Tenis Club',
        type: 'basecamp',
        environment: 'outdoor',
        isIndoor: false,
        surface: 'Hard Court',
        maxConcurrentSessions: 2,
        description: 'Kosek Court 2 Outdoor (Kapasitas maks. 2 slot latihan bersamaan)',
      },
    ],
  },
  {
    id: 'emerald',
    name: 'Emerald Garden',
    address: 'Basecamp Emerald Garden Volta Tenis Club',
    courtCount: 1,
    environment: 'outdoor',
    isIndoor: false,
    badge: '1 Lapangan (Outdoor)',
    scheduleBadge: 'Pagi: Sen, Sel, Jum | Malam: Sen–Sab',
    scheduleSummary: [
      'Senin, Selasa, Jumat: pukul 07.30–10.30 WIB',
      'Senin–Sabtu: pukul 19.00–22.00 WIB',
      'Minggu: Libur',
    ],
    description: 'Lapangan outdoor privat Volta di Emerald Garden dengan suasana asri dan tenang.',
    courts: [
      {
        id: 'emerald_1',
        name: 'Emerald Garden - Court 1',
        courtNumber: 1,
        locationId: 'emerald',
        locationName: 'Emerald Garden',
        address: 'Basecamp Emerald Garden Volta Tenis Club',
        type: 'basecamp',
        environment: 'outdoor',
        isIndoor: false,
        surface: 'Hard Court',
        maxConcurrentSessions: 2,
        description: 'Emerald Court 1 Outdoor (Kapasitas maks. 2 slot latihan bersamaan)',
      },
    ],
  },
  {
    id: 'karya',
    name: 'Indoor Karya',
    address: 'Basecamp Indoor Karya Volta Tenis Club',
    courtCount: 1,
    environment: 'indoor',
    isIndoor: true,
    badge: '1 Lapangan (Indoor Tertutup)',
    scheduleBadge: 'Senin–Kamis: 07.30–16.30 WIB',
    scheduleSummary: [
      'Senin–Kamis: pukul 07.30–16.30 WIB',
      'Jumat–Minggu: Libur',
    ],
    description: 'Lapangan indoor tertutup resmi Volta di Karya. Latihan sejuk dan bebas gangguan hujan.',
    courts: [
      {
        id: 'karya_1',
        name: 'Indoor Karya - Court 1',
        courtNumber: 1,
        locationId: 'karya',
        locationName: 'Indoor Karya',
        address: 'Basecamp Indoor Karya Volta Tenis Club',
        type: 'basecamp',
        environment: 'indoor',
        isIndoor: true,
        surface: 'Hard Court (Indoor)',
        maxConcurrentSessions: 2,
        description: 'Indoor Karya Court 1 Tertutup Bebas Cuaca (Kapasitas maks. 2 slot bersamaan)',
      },
    ],
  },
];

export const OUTDOOR_RAIN_POLICY = {
  lessThan15Min: {
    duration: '< 15 Menit',
    condition: 'Latihan berlangsung di bawah 15 menit lalu turun hujan',
    compensation: 'Free Reschedule (Kuota Paket Dikembalikan Otomatis)',
    detail: 'Coach melaporkan kejadian hujan di sistem dan Admin memverifikasinya. Sistem otomatis mengembalikan kuota sesi hari itu sehingga murid dapat menentukan dan membuat jadwal ulang secara gratis (free reschedule) di web.',
    badge: 'Reschedule Free (Kuota Utuh)',
    badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  },
  between15And30Min: {
    duration: '15 - 30 Menit',
    condition: 'Latihan berlangsung antara menit ke-15 hingga ke-30 lalu turun hujan',
    compensation: 'Bayar 1/2 Harga Paket per Hari via Admin (Kuota Tetap Utuh)',
    detail: 'Coach melaporkan hujan di menit 15–30 dan Admin memverifikasi secara manual. Member membayar setengah (1/2) iuran sesuai harga paket per hari langsung melalui Admin agar kuota sesi paket hari itu dikembalikan utuh.',
    badge: 'Bayar 1/2 Harga via Admin',
    badgeColor: 'bg-amber-100 text-amber-900 border-amber-300',
  },
  moreThan30Min: {
    duration: '> 30 - 60 Menit',
    condition: 'Latihan berlangsung di atas 30 hingga 60 menit lalu turun hujan',
    compensation: 'Paket (Per Hari) Otomatis Hangus',
    detail: 'Jika hujan turun setelah latihan berjalan di atas 30 hingga 60 menit, setelah laporan Coach diverifikasi Admin maka kuota paket (per hari) yang dipakai otomatis hangus / terpakai penuh dari sistem.',
    badge: 'Terpakai Penuh / Hangus',
    badgeColor: 'bg-slate-100 text-slate-700 border-slate-300',
  },
};

export const ALL_BASECAMP_COURTS = VOLTA_BASECAMP_LOCATIONS.flatMap((loc) => loc.courts);

export const getBasecampCourtById = (courtId) => {
  return ALL_BASECAMP_COURTS.find((c) => c.id === courtId) || null;
};

export const getAllCourts = async (includeInactive = false) => {
  try {
    const qs = includeInactive ? '?all=true' : '';
    const dbCourts = await apiRequest(`/api/courts${qs}`);
    if (includeInactive) return dbCourts;

    const merged = [...ALL_BASECAMP_COURTS];
    dbCourts.forEach((dbC) => {
      if (!merged.some((m) => m.id === dbC.id || m.name === dbC.name)) {
        merged.push(dbC);
      }
    });
    return merged;
  } catch (error) {
    console.error('Error fetching courts, fallback to static basecamp courts:', error);
    return ALL_BASECAMP_COURTS;
  }
};

export const addCourt = async (courtData) => {
  const data = await apiRequest('/api/courts', {
    method: 'POST',
    body: JSON.stringify(courtData),
  });
  return data.id;
};

export const updateCourt = async (courtId, data) => {
  await apiRequest(`/api/courts/${encodeURIComponent(courtId)}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
};

export const toggleCourtActive = async (courtId, isActive) => {
  await apiRequest(`/api/courts/${encodeURIComponent(courtId)}/active`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  });
};
