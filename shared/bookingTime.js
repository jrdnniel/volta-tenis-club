const getWibDateParts = (value) => {
  if (value instanceof Date || (typeof value === 'string' && value.includes('T'))) {
    const instant = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(instant.getTime())) return null;

    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(instant);
    const values = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
    return [Number(values.year), Number(values.month), Number(values.day)];
  }

  const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? match.slice(1).map(Number) : null;
};

export const parseWibDateTime = (date, time) => {
  const dateParts = getWibDateParts(date);
  const timeMatch = String(time || '').match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!dateParts || !timeMatch) return null;

  const [year, month, day] = dateParts;
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  const second = Number(timeMatch[3] || 0);
  const parsedDate = new Date(Date.UTC(year, month - 1, day));
  if (
    parsedDate.getUTCFullYear() !== year ||
    parsedDate.getUTCMonth() !== month - 1 ||
    parsedDate.getUTCDate() !== day ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return null;
  }

  return new Date(Date.UTC(year, month - 1, day, hour - 7, minute, second));
};

export const isMemberCancellationAllowed = (date, time, now = Date.now()) => {
  const sessionStart = parseWibDateTime(date, time);
  const currentTime = now instanceof Date ? now.getTime() : Number(now);
  return Boolean(
    sessionStart &&
    Number.isFinite(currentTime) &&
    sessionStart.getTime() - currentTime >= 24 * 60 * 60 * 1000
  );
};
