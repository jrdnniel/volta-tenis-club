import { apiRequest } from '../config/api';

// Get all members (admin)
export const getAllMembers = async (activeOnly = false) => {
  const qs = activeOnly ? '?activeOnly=true' : '';
  return await apiRequest(`/api/users/members${qs}`);
};

// Get all coaches
export const getAllCoaches = async (includeInactive = false) => {
  const qs = includeInactive ? '?all=true' : '';
  return await apiRequest(`/api/users/coaches${qs}`);
};

// Get user by UID
export const getUserById = async (uid) => {
  try {
    return await apiRequest(`/api/users/${encodeURIComponent(uid)}`);
  } catch (err) {
    if (err.status === 404) return null;
    throw err;
  }
};

// Update user profile
export const updateUserProfile = async (uid, data) => {
  return await apiRequest(`/api/users/${encodeURIComponent(uid)}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
};

// Toggle user active status
export const toggleUserActive = async (uid, isActive) => {
  return await apiRequest(`/api/users/${encodeURIComponent(uid)}/active`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  });
};

// Update user role (admin only)
export const updateUserRole = async (uid, role) => {
  return await apiRequest(`/api/users/${encodeURIComponent(uid)}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  });
};
