import { apiRequest } from '../config/api';
import { DUES_STATUS } from '../utils/constants';

export const normalizeDuesItem = (item, source = 'dues') => {
  const isPaid =
    item.status === DUES_STATUS.PAID ||
    item.status === 'active' ||
    item.paymentStatus === 'paid' ||
    item.verificationStatus === 'verified';

  const amount =
    Number(item.amount) ||
    Number(item.packagePrice) ||
    Number(item.paidAmount) ||
    Number(item.price) ||
    0;

  const rawCreatedAt = item.createdAt || item.created_at || item.paidAt || item.paid_at || item.date;
  let createdAtDate = null;
  if (rawCreatedAt?.toDate) {
    createdAtDate = rawCreatedAt.toDate();
  } else if (rawCreatedAt?.seconds) {
    createdAtDate = new Date(rawCreatedAt.seconds * 1000);
  } else if (rawCreatedAt) {
    createdAtDate = new Date(rawCreatedAt);
  } else {
    createdAtDate = new Date();
  }

  const rawPaidAt = item.paidAt || item.paid_at || item.confirmedAt || item.confirmed_at;
  let paidAtDate = null;
  if (rawPaidAt?.toDate) {
    paidAtDate = rawPaidAt.toDate();
  } else if (rawPaidAt?.seconds) {
    paidAtDate = new Date(rawPaidAt.seconds * 1000);
  } else if (rawPaidAt) {
    paidAtDate = new Date(rawPaidAt);
  }

  return {
    id: item.id,
    duesDocId: source === 'dues' ? item.id : item.duesDocId || null,
    packageDocId: source === 'member_packages' ? item.id : item.packageDocId || null,
    source,
    isPackage: true,
    packageName:
      item.packageName ||
      item.package_name ||
      (item.month && item.year ? `Iuran Anggota Bulan ${item.month}/${item.year}` : 'Paket Pelatihan Volta'),
    packageCategory: item.packageCategory || item.package_category || item.category || 'Paket Pelatihan',
    sessionCount: item.sessionCount || item.session_count || item.remainingSessions || item.remaining_sessions || 1,
    duration: item.duration || '60 Menit',
    courtNote: item.courtNote || item.court_note || 'Basecamp / Out Basecamp',
    userId: item.userId || item.user_id,
    userName: item.userName || item.user_name || 'Member Volta',
    userEmail: item.userEmail || item.user_email || '',
    userPhone: item.userPhone || item.user_phone || '',
    amount,
    amountPaid: isPaid ? amount : (Number(item.amountPaid ?? item.amount_paid) || 0),
    status: isPaid ? DUES_STATUS.PAID : DUES_STATUS.UNPAID,
    paymentStatus: isPaid ? 'paid' : (item.paymentStatus || item.payment_status || 'pending_confirmation'),
    paymentMethod:
      item.paymentMethod ||
      item.payment_method ||
      (item.paymentBank || item.payment_bank ? `VA ${item.paymentBank || item.payment_bank}` : 'Transfer Bank'),
    paymentBank: item.paymentBank || item.payment_bank || '',
    vaNumber: item.vaNumber || item.va_number || '',
    proofUrl: item.proofUrl || item.proof_url || '',
    rejectReason: item.rejectReason || item.reject_reason || '',
    saldoUsed: Number(item.saldoUsed ?? item.saldo_used ?? 0),
    notes: item.notes || '',
    createdAtDate,
    paidAtDate,
    createdAt: rawCreatedAt,
    paidAt: rawPaidAt,
    confirmedBy: item.confirmedBy || item.confirmed_by || item.verifiedBy || item.verified_by || null,
  };
};

const mergeDuesAndPackages = (duesItems = [], packageItems = []) => {
  const mergedMap = new Map();

  duesItems.forEach((d) => {
    const normalized = normalizeDuesItem(d, 'dues');
    const key = d.packageDocId || d.id;
    mergedMap.set(key, normalized);
  });

  packageItems.forEach((p) => {
    const normalized = normalizeDuesItem(p, 'member_packages');
    if (mergedMap.has(p.id)) {
      const existing = mergedMap.get(p.id);
      if (normalized.status === DUES_STATUS.PAID && existing.status !== DUES_STATUS.PAID) {
        mergedMap.set(p.id, { ...existing, ...normalized, status: DUES_STATUS.PAID, paymentStatus: 'paid' });
      } else {
        mergedMap.set(p.id, {
          ...existing,
          userPhone: existing.userPhone || normalized.userPhone,
          userEmail: existing.userEmail || normalized.userEmail,
          packageDocId: p.id,
        });
      }
    } else {
      mergedMap.set(p.id, normalized);
    }
  });

  const results = Array.from(mergedMap.values());
  results.sort((a, b) => {
    const tA = a.createdAtDate ? a.createdAtDate.getTime() : 0;
    const tB = b.createdAtDate ? b.createdAtDate.getTime() : 0;
    return tB - tA;
  });

  return results;
};

export const getUserDues = async (userId) => {
  if (!userId) return [];
  try {
    const { dues, memberPackages } = await apiRequest('/api/dues/my');
    return mergeDuesAndPackages(dues, memberPackages);
  } catch (error) {
    console.error('Error fetching user dues:', error);
    return [];
  }
};

export const getAllDuesPaymentsForAdmin = async () => {
  try {
    const { dues, memberPackages } = await apiRequest('/api/dues/admin/all');
    return mergeDuesAndPackages(dues, memberPackages);
  } catch (error) {
    console.error('Error fetching all dues for admin:', error);
    return [];
  }
};

export const confirmDuesPaymentByAdmin = async (item) => {
  await apiRequest('/api/dues/confirm', {
    method: 'POST',
    body: JSON.stringify({ item }),
  });
  return true;
};

export const rejectDuesPaymentByAdmin = async (item, reason = '') => {
  await apiRequest('/api/dues/reject', {
    method: 'POST',
    body: JSON.stringify({ item, reason }),
  });
  return true;
};

export const reuploadDuesProof = async (duesId, { proofUrl, notes = '' }) => {
  return await apiRequest(`/api/dues/${encodeURIComponent(duesId)}/reupload-proof`, {
    method: 'POST',
    body: JSON.stringify({ proofUrl, notes }),
  });
};

export const generateMonthlyDues = async (year, month, amount, members) => {
  const data = await apiRequest('/api/dues/generate', {
    method: 'POST',
    body: JSON.stringify({ year, month, amount, members }),
  });
  return data.results || [];
};

export const getDuesByStatus = async (status) => {
  if (Array.isArray(status)) {
    return await apiRequest(`/api/dues?statuses=${encodeURIComponent(status.join(','))}`);
  }
  return await apiRequest(`/api/dues?status=${encodeURIComponent(status)}`);
};

export const getDuesByPeriod = async (year, month) => {
  return await apiRequest(`/api/dues?year=${year}&month=${month}`);
};

export const recordPayment = async (paymentData) => {
  const data = await apiRequest('/api/dues/payments', {
    method: 'POST',
    body: JSON.stringify(paymentData),
  });
  return data.id;
};

export const getUserPayments = async () => {
  return await apiRequest('/api/dues/payments/my');
};

export const verifyPayment = async (paymentId, _adminUid, status) => {
  await apiRequest(`/api/dues/payments/${encodeURIComponent(paymentId)}/verify`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
};

export const getPendingPayments = async () => {
  return await apiRequest('/api/dues/payments/pending');
};
