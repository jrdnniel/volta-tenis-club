import { apiRequest } from '../config/api';

export const createInviteToken = async (
  _createdByUid,
  roleOrPayload,
  expiresInHours = 72,
  extra = {}
) => {
  const payload =
    typeof roleOrPayload === 'object' && roleOrPayload !== null
      ? roleOrPayload
      : {
          role: roleOrPayload,
          expiresInHours,
          ...extra,
        };

  const data = await apiRequest('/api/invites', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return {
    ...data,
    expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
  };
};

export const validateInviteToken = async (code) => {
  if (!code) return null;
  const data = await apiRequest(`/api/invites/validate/${encodeURIComponent(code)}`);
  if (!data) return null;
  return {
    ...data,
    createdAt: data.createdAt ? new Date(data.createdAt) : null,
    expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
    usedAt: data.usedAt ? new Date(data.usedAt) : null,
  };
};

export const markTokenUsed = async (tokenId, usedByUid = null) => {
  await apiRequest(`/api/invites/${encodeURIComponent(tokenId)}/use`, {
    method: 'POST',
    body: JSON.stringify({ usedByUid }),
  });
};

export const markInviteUsed = async (tokenIdOrCode, usedByUid = null) => {
  await markTokenUsed(tokenIdOrCode, usedByUid);
};

export const verifyInvite = validateInviteToken;
export const getInviteByToken = validateInviteToken;

export const getInviteTokensByAdmin = async (adminUid) => {
  const rows = await apiRequest(`/api/invites?createdBy=${encodeURIComponent(adminUid)}`);
  return rows.map((d) => ({
    ...d,
    createdAt: d.createdAt ? new Date(d.createdAt) : null,
    expiresAt: d.expiresAt ? new Date(d.expiresAt) : null,
    usedAt: d.usedAt ? new Date(d.usedAt) : null,
  }));
};

export const getAllInviteTokens = async () => {
  const rows = await apiRequest('/api/invites');
  return rows.map((d) => ({
    ...d,
    createdAt: d.createdAt ? new Date(d.createdAt) : null,
    expiresAt: d.expiresAt ? new Date(d.expiresAt) : null,
    usedAt: d.usedAt ? new Date(d.usedAt) : null,
  }));
};

export const deleteInviteToken = async (tokenId) => {
  await apiRequest(`/api/invites/${encodeURIComponent(tokenId)}`, {
    method: 'DELETE',
  });
};
