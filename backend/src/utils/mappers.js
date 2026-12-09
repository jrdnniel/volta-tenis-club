import { createProofAccessUrl } from './privateProofs.js';

export const parseJsonSafe = (str, fallback = null) => {
  if (!str) return fallback;
  if (typeof str === 'object') return str;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
};

export const toMysqlDatetime = (val) => {
  if (!val) return null;
  if (val instanceof Date) {
    return Number.isNaN(val.getTime()) ? null : val.toISOString().slice(0, 19).replace('T', ' ');
  }
  if (typeof val === 'object' && typeof val.toDate === 'function') {
    const d = val.toDate();
    return d.toISOString().slice(0, 19).replace('T', ' ');
  }
  if (typeof val === 'object' && typeof val.seconds === 'number') {
    const d = new Date(val.seconds * 1000);
    return d.toISOString().slice(0, 19).replace('T', ' ');
  }
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 19).replace('T', ' ');
};

export const mapUser = (row) => {
  if (!row) return null;
  return {
    id: row.uid,
    uid: row.uid,
    email: row.email,
    displayName: row.display_name,
    phone: row.phone || '',
    address: row.address || '',
    photoURL: row.photo_url || '',
    role: row.role,
    isActive: Boolean(row.is_active),
    membershipType: row.membership_type || 'basic',
    hourlyRate: Number(row.hourly_rate ?? 150000),
    saldo: Number(row.saldo ?? 0),
    specialty: row.specialty || '',
    bio: row.bio || '',
    experienceYears: row.experience_years || '',
    joinDate: row.join_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

export const mapCourt = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    locationId: row.location_id || '',
    locationName: row.location_name || '',
    address: row.address || '',
    type: row.type || 'basecamp',
    environment: row.environment || 'outdoor',
    surface: row.surface || 'hard',
    pricePerHour: Number(row.price_per_hour ?? 0),
    isIndoor: Boolean(row.is_indoor),
    isActive: Boolean(row.is_active),
    maxConcurrentSessions: Number(row.max_concurrent_sessions ?? 2),
    description: row.description || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

export const mapPackage = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    category: row.category,
    categoryName: row.category_name || '',
    packageType: row.package_type || row.category,
    allowedCourtTypes: parseJsonSafe(row.allowed_court_types_json, ['basecamp', 'out_basecamp']),
    badge: row.badge || '',
    name: row.name,
    price: Number(row.price ?? 0),
    sessionCount: Number(row.session_count ?? 1),
    duration: row.duration || '',
    courtNote: row.court_note || '',
    courtPolicy: row.court_policy || '',
    coachPolicy: row.coach_policy || '',
    description: row.description || '',
    features: parseJsonSafe(row.features_json, []),
    popular: Boolean(row.popular),
    bgGradient: row.bg_gradient || '',
    themeColor: row.theme_color || '',
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

export const mapMemberPackage = (row) => {
  if (!row) return null;
  const extra = parseJsonSafe(row.extra_json, {});
  return {
    ...extra,
    id: row.id,
    userId: row.user_id,
    userName: row.user_name || '',
    userEmail: row.user_email || '',
    userPhone: row.user_phone || '',
    packageId: row.package_id || '',
    packageName: row.package_name || '',
    packageCategory: row.package_category || '',
    packageType: row.package_type || '',
    allowedCourtTypes: parseJsonSafe(row.allowed_court_types_json, ['basecamp', 'out_basecamp']),
    sessionCount: Number(row.session_count ?? 1),
    remainingSessions: Number(row.remaining_sessions ?? 0),
    usedSessions: Number(row.used_sessions ?? 0),
    duration: row.duration || '',
    courtNote: row.court_note || '',
    courtPolicy: row.court_policy || '',
    packagePrice: Number(row.package_price ?? 0),
    paidAmount: Number(row.paid_amount ?? 0),
    saldoUsed: Number(row.saldo_used ?? 0),
    coachId: row.coach_id || '',
    coachName: row.coach_name || '',
    coachEmail: row.coach_email || '',
    coachPhone: row.coach_phone || '',
    coachPhoto: row.coach_photo || null,
    coachSpecialty: row.coach_specialty || '',
    paymentMethod: row.payment_method || '',
    paymentBank: row.payment_bank || '',
    vaNumber: row.va_number || '',
    proofUrl: createProofAccessUrl(row.proof_url || ''),
    status: row.status,
    paymentStatus: row.payment_status,
    purchaseDate: row.purchase_date,
    expiryDate: row.expiry_date,
    paidAt: row.paid_at,
    confirmedBy: row.confirmed_by || null,
    confirmedAt: row.confirmed_at,
    rejectReason: row.reject_reason || '',
    rejectedBy: row.rejected_by || null,
    rejectedAt: row.rejected_at,
    lastModifiedByAdmin: row.last_modified_by_admin || null,
    lastModifiedReason: row.last_modified_reason || '',
    lastReminderSentAt: row.last_reminder_sent_at,
    lastReminderSentBy: row.last_reminder_sent_by || null,
    reminderCount: Number(row.reminder_count ?? 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

export const mapDues = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    type: row.type || 'package_dues',
    packageDocId: row.package_doc_id || null,
    packageId: row.package_id || null,
    packageName: row.package_name || '',
    packageCategory: row.package_category || '',
    sessionCount: Number(row.session_count ?? 1),
    remainingSessions: Number(row.remaining_sessions ?? 1),
    duration: row.duration || '',
    courtNote: row.court_note || '',
    userId: row.user_id,
    userName: row.user_name || '',
    userEmail: row.user_email || '',
    userPhone: row.user_phone || '',
    amount: Number(row.amount ?? 0),
    amountPaid: Number(row.amount_paid ?? 0),
    paymentMethod: row.payment_method || '',
    paymentBank: row.payment_bank || '',
    vaNumber: row.va_number || '',
    proofUrl: createProofAccessUrl(row.proof_url || ''),
    status: row.status,
    paymentStatus: row.payment_status,
    year: row.year,
    month: row.month,
    notes: row.notes || '',
    rejectReason: row.reject_reason || '',
    verifiedBy: row.verified_by || null,
    paidAt: row.paid_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

export const mapPayment = (row) => {
  if (!row) return null;
  const extra = parseJsonSafe(row.extra_json, {});
  return {
    ...extra,
    id: row.id,
    duesId: row.dues_id,
    userId: row.user_id,
    amount: Number(row.amount ?? 0),
    paymentMethod: row.payment_method || '',
    proofUrl: createProofAccessUrl(row.proof_url || ''),
    notes: row.notes || '',
    status: row.status || 'Menunggu Verifikasi',
    verificationStatus: row.verification_status,
    verifiedBy: row.verified_by || null,
    paidAt: row.paid_at,
  };
};

export const mapBooking = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    userName: row.user_name || '',
    userEmail: row.user_email || '',
    userPhone: row.user_phone || '',
    packageDocId: row.package_doc_id || null,
    packageId: row.package_id || null,
    packageName: row.package_name || '',
    juniorGroupSessionId: row.junior_group_session_id || null,
    coachId: row.coach_id || '',
    coachName: row.coach_name || '',
    coachEmail: row.coach_email || '',
    coachPhone: row.coach_phone || '',
    coachPhoto: row.coach_photo || null,
    coachSpecialty: row.coach_specialty || '',
    date: row.date,
    startTime: row.start_time,
    endTime: row.end_time,
    notes: row.notes || '',
    trainingLevel: row.training_level || '',
    courtType: row.court_type || 'basecamp',
    courtId: row.court_id || '',
    courtLocationId: row.court_location_id || '',
    courtName: row.court_name || '',
    courtLocation: row.court_location || '',
    courtAddress: row.court_address || '',
    environment: row.environment || 'outdoor',
    isIndoor: Boolean(row.is_indoor),
    rainPolicy: row.rain_policy || '',
    rainCondition: row.rain_condition || '',
    sessionDeduction: Number(row.session_deduction ?? 1),
    outBasecampDescription: row.out_basecamp_description || '',
    courtStatus: row.court_status || 'assigned',
    assignedBy: row.assigned_by || null,
    assignedAt: row.assigned_at,
    assignedCoachByAdmin: row.assigned_coach_by_admin || null,
    assignedCoachAt: row.assigned_coach_at,
    status: row.status,
    paymentStatus: row.payment_status || 'paid',
    paymentMethod: row.payment_method || '',
    paymentBank: row.payment_bank || '',
    paidAmount: Number(row.paid_amount ?? 0),
    saldoUsed: Number(row.saldo_used ?? 0),
    saldoRefunded: Number(row.saldo_refunded ?? 0),
    paidAt: row.paid_at,
    completedAt: row.completed_at,
    completedByCoach: row.completed_by_coach || null,
    coachNotes: row.coach_notes || '',
    coachReady: Boolean(row.coach_ready),
    memberConfirmedAt: row.member_confirmed_at || null,
    verifiedAt: row.verified_at,
    verifiedByAdmin: row.verified_by_admin || null,
    cancelledBy: row.cancelled_by || null,
    cancelledAt: row.cancelled_at || null,
    cancelReason: row.cancel_reason || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

export const mapCoachSchedule = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    coachId: row.coach_id,
    coachName: row.coach_name || '',
    dayOfWeek: Number(row.day_of_week),
    startTime: row.start_time,
    endTime: row.end_time,
    isAvailable: Boolean(row.is_available),
    createdAt: row.created_at,
  };
};

export const mapCoachApplication = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    fullName: row.full_name || row.name || '',
    name: row.name || row.full_name || '',
    email: row.email || '',
    phone: row.phone || '',
    experience: row.experience || '',
    experienceYears: Number(row.experience_years ?? 0),
    certifications: row.certifications || '',
    specialty: row.specialty || '',
    portfolioUrl: row.portfolio_url || '',
    motivation: row.motivation || '',
    status: row.status,
    reviewedBy: row.reviewed_by || null,
    reviewedAt: row.reviewed_at,
    reviewNote: row.review_note || '',
    appliedAt: row.applied_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

export const mapInviteToken = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    code: row.code,
    role: row.role,
    targetEmail: row.target_email || '',
    targetName: row.target_name || '',
    createdBy: row.created_by || null,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    isUsed: Boolean(row.is_used),
    usedBy: row.used_by || null,
    usedAt: row.used_at,
  };
};

export const mapNotification = (row) => {
  if (!row) return null;
  const meta = parseJsonSafe(row.metadata_json, {});
  return {
    ...meta,
    id: row.id,
    type: row.type || 'SESSION_COMPLETED',
    title: row.title || '',
    message: row.message || '',
    bookingId: row.booking_id || null,
    coachId: row.coach_id || null,
    coachName: row.coach_name || '',
    targetRole: row.target_role || 'admin',
    userId: row.user_id || null,
    read: Boolean(row.is_read),
    readAt: row.read_at,
    metadata: meta,
    createdAt: row.created_at,
  };
};
