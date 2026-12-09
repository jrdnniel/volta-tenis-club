export {
  canFitCourtCapacity,
  canUseCourtAtVenue,
  getCourtCapacityUnits,
  isFullCourtPackage,
} from '../../../shared/courtCapacity.js';

const getPackageValue = (pkg, camelCase, snakeCase) =>
  String(pkg?.[camelCase] || pkg?.[snakeCase] || '').toLowerCase();

export const isHeadCoachPackage = (pkg = {}) => {
  const packageId = getPackageValue(pkg, 'packageId', 'package_id');
  const packageType = getPackageValue(pkg, 'packageType', 'package_type');
  const category = getPackageValue(pkg, 'packageCategory', 'package_category');
  return packageId.startsWith('rc_headcoach_') || packageType.startsWith('head_coach') || category === 'head_coach';
};

export const isJuniorGroupBooking = (pkg = {}) => {
  const packageId = getPackageValue(pkg, 'packageId', 'package_id');
  const packageType = getPackageValue(pkg, 'packageType', 'package_type');
  const category = getPackageValue(pkg, 'packageCategory', 'package_category');
  const packageName = getPackageValue(pkg, 'packageName', 'package_name');
  return (
    packageId === 'rc_junior_group' ||
    packageType === 'junior_group' ||
    category === 'junior_group' ||
    packageName.includes('junior group') ||
    packageName.includes('non-private')
  );
};

export const isCanonicalHeadCoachName = (name = '') =>
  /^(?:(?:coach\s+)?abdi(?:\s*\(head\s+coach\))?|head\s+coach\s+abdi)$/i.test(String(name).trim());

export const isCoachAllowedForPackage = (pkg, coachName) =>
  !isCanonicalHeadCoachName(coachName) || isHeadCoachPackage(pkg);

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
  return (
    Boolean(coachId && assignedCoachIds.some((id) => String(id).trim() === coachId)) ||
    Boolean(findCoachAssignmentForSchedule(schedule, coach))
  );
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
  for (const location of Object.values(scheduleConfig || {})) {
    const daySchedules = location?.daySchedules;
    if (!daySchedules || typeof daySchedules !== 'object') continue;
    for (const dayRule of Object.values(daySchedules)) {
      if (!dayRule?.isOpen) continue;
      const coachIds = Array.isArray(dayRule.coachIds) ? dayRule.coachIds : [];
      if (coachId && coachIds.some((id) => String(id).trim() === coachId)) return true;
      if (findCoachAssignmentForSchedule({ coachAssignments: dayRule.coachAssignments }, coach)) {
        return true;
      }
    }
  }
  return false;
};
