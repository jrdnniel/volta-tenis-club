const FULL_COURT_PACKAGE_RATIOS = [
  [2, 1],
  [2, 2],
  [3, 2],
];

const matchesPackageRatio = (value, players, coaches) => {
  const normalized = String(value || '');
  const namedRatio = new RegExp(
    `(?:^|[^a-z0-9])${players}\\s*players?\\s*[,/-]?\\s*${coaches}\\s*coach(?:es)?(?:$|[^a-z0-9])`,
    'i'
  );
  const compactRatio = new RegExp(
    `(?:^|[^a-z0-9])${players}p[_-]?${coaches}c(?:$|[^a-z0-9])`,
    'i'
  );
  return namedRatio.test(normalized) || compactRatio.test(normalized);
};

export const isFullCourtPackage = (pkg = {}) => {
  const packageInfo = pkg && typeof pkg === 'object' ? pkg : {};
  const packageId = typeof pkg === 'string'
    ? pkg
    : packageInfo.packageId || packageInfo.package_id || packageInfo.id || '';
  const packageName = typeof pkg === 'string'
    ? pkg
    : packageInfo.packageName || packageInfo.package_name || packageInfo.name || '';

  return FULL_COURT_PACKAGE_RATIOS.some(([players, coaches]) =>
    matchesPackageRatio(packageId, players, coaches) ||
    matchesPackageRatio(packageName, players, coaches)
  );
};

export const getCourtCapacityUnits = (pkg) => isFullCourtPackage(pkg) ? 1 : 0.5;

export const canFitCourtCapacity = (existingBookings, requestedPackage) => {
  const occupiedCapacity = (Array.isArray(existingBookings) ? existingBookings : [])
    .reduce((total, booking) => total + getCourtCapacityUnits(booking), 0);
  return occupiedCapacity + getCourtCapacityUnits(requestedPackage) <= 1;
};

export const canUseCourtAtVenue = (existingBookings, requestedPackage) => {
  const bookings = Array.isArray(existingBookings) ? existingBookings : [];
  return isFullCourtPackage(requestedPackage)
    ? bookings.length === 0
    : !bookings.some((booking) => isFullCourtPackage(booking));
};
