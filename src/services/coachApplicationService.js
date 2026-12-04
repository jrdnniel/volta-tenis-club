import { apiRequest } from '../config/api';

export const APPLICATION_STATUS = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
};

const normalizeApp = (d) => ({
  ...d,
  createdAt: d.createdAt ? new Date(d.createdAt) : null,
  updatedAt: d.updatedAt ? new Date(d.updatedAt) : null,
  reviewedAt: d.reviewedAt ? new Date(d.reviewedAt) : null,
});

export const submitCoachApplication = async (applicationData) => {
  const data = await apiRequest('/api/coach-applications', {
    method: 'POST',
    body: JSON.stringify(applicationData),
  });
  return data.id;
};

export const getAllApplications = async () => {
  const rows = await apiRequest('/api/coach-applications');
  return rows.map(normalizeApp);
};

export const getApplicationsByStatus = async (status) => {
  const rows = await apiRequest(`/api/coach-applications?status=${encodeURIComponent(status)}`);
  return rows.map(normalizeApp);
};

export const updateApplicationStatus = async (applicationId, status, _reviewedByUid, reviewNote = '') => {
  await apiRequest(`/api/coach-applications/${encodeURIComponent(applicationId)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status, reviewNote }),
  });
};

export const submitApplication = submitCoachApplication;
export const createCoachApplication = submitCoachApplication;
export const applyAsCoach = submitCoachApplication;
