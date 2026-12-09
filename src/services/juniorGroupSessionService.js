import { apiRequest } from '../config/api';

export const getJuniorGroupSessions = async (includeClosed = false) => {
  const query = includeClosed ? '?all=true' : '';
  return apiRequest(`/api/junior-group-sessions${query}`);
};

export const createJuniorGroupSession = async (sessionData) =>
  apiRequest('/api/junior-group-sessions', {
    method: 'POST',
    body: JSON.stringify(sessionData),
  });

export const closeJuniorGroupSession = async (sessionId) =>
  apiRequest(`/api/junior-group-sessions/${encodeURIComponent(sessionId)}/close`, {
    method: 'PATCH',
    body: JSON.stringify({}),
  });
