const parseTimeMinutes = (value) => {
  const match = String(value || '').match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = Number(match[3] || 0);
  if (hours > 23 || minutes > 59 || seconds !== 0) return null;
  return hours * 60 + minutes;
};

const formatTimeMinutes = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

export const getHourlySlotEnd = (startTime) => {
  const start = parseTimeMinutes(startTime);
  if (start === null || start % 60 !== 0 || start + 60 >= 24 * 60) return null;
  return formatTimeMinutes(start + 60);
};

export const isValidHourlyRange = (startTime, endTime) => {
  const start = parseTimeMinutes(startTime);
  const end = parseTimeMinutes(endTime);
  return start !== null && end !== null && start % 60 === 0 && end % 60 === 0 && start < end;
};

export const splitRangeAroundSlot = (rangeStart, rangeEnd, slotStart, slotEnd) => {
  const start = parseTimeMinutes(rangeStart);
  const end = parseTimeMinutes(rangeEnd);
  const removedStart = parseTimeMinutes(slotStart);
  const removedEnd = parseTimeMinutes(slotEnd);
  if (
    start === null ||
    end === null ||
    removedStart === null ||
    removedEnd === null ||
    start >= end ||
    removedStart >= removedEnd
  ) {
    return [];
  }

  const remaining = [];
  if (start < removedStart) {
    remaining.push({ startTime: formatTimeMinutes(start), endTime: formatTimeMinutes(Math.min(end, removedStart)) });
  }
  if (end > removedEnd) {
    remaining.push({ startTime: formatTimeMinutes(Math.max(start, removedEnd)), endTime: formatTimeMinutes(end) });
  }
  return remaining.filter((range) => range.startTime < range.endTime);
};
