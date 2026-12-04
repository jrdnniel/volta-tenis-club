import { apiRequest } from '../config/api';
import { OFFICIAL_RATE_CARD_PACKAGES } from './memberPackageService';

export const getAllPackages = async () => {
  try {
    const list = await apiRequest('/api/packages');
    if (!list || list.length === 0) {
      return OFFICIAL_RATE_CARD_PACKAGES.map((p) => ({ ...p, isActive: true }));
    }
    return list;
  } catch (error) {
    console.error('Error fetching all packages:', error);
    return OFFICIAL_RATE_CARD_PACKAGES.map((p) => ({ ...p, isActive: true }));
  }
};

export const getActivePackages = async () => {
  const all = await getAllPackages();
  return all.filter((p) => p.isActive !== false);
};

export const createPackage = async (packageData) => {
  const data = await apiRequest('/api/packages', {
    method: 'POST',
    body: JSON.stringify(packageData),
  });
  return data.id;
};

export const updatePackage = async (packageId, data) => {
  await apiRequest(`/api/packages/${encodeURIComponent(packageId)}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
};

export const togglePackageActive = async (packageId, isActive) => {
  await apiRequest(`/api/packages/${encodeURIComponent(packageId)}/active`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  });
};

export const deletePackage = async (packageId) => {
  await apiRequest(`/api/packages/${encodeURIComponent(packageId)}`, {
    method: 'DELETE',
  });
};

export const resetToOfficialPackages = async () => {
  return await apiRequest('/api/packages/reset', {
    method: 'POST',
  });
};
