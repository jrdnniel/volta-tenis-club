import { apiRequest } from '../config/api';

// Get schedule for a specific coach
export const getCoachSchedule = async (coachId) => {
  return await apiRequest(`/api/coach-schedules?coachId=${encodeURIComponent(coachId)}`);
};

// Get all coaches' availability schedules
export const getAllCoachSchedules = async () => {
  return await apiRequest('/api/coach-schedules');
};

// Add a schedule slot for a coach
export const addCoachSchedule = async (scheduleData) => {
  const data = await apiRequest('/api/coach-schedules', {
    method: 'POST',
    body: JSON.stringify(scheduleData),
  });
  return data.id;
};

export const toggleCoachScheduleSlot = async (scheduleData) => {
  return await apiRequest('/api/coach-schedules/toggle-slot', {
    method: 'POST',
    body: JSON.stringify(scheduleData),
  });
};

// Update a schedule slot
export const updateCoachSchedule = async (scheduleId, data) => {
  await apiRequest(`/api/coach-schedules/${encodeURIComponent(scheduleId)}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
};

// Delete a schedule slot
export const deleteCoachSchedule = async (scheduleId) => {
  await apiRequest(`/api/coach-schedules/${encodeURIComponent(scheduleId)}`, {
    method: 'DELETE',
  });
};

export const deleteCoachSchedules = async (scheduleIds) => {
  return await apiRequest('/api/coach-schedules/bulk', {
    method: 'DELETE',
    body: JSON.stringify({ scheduleIds }),
  });
};

// Get available coaches for a specific day and time
export const getAvailableCoaches = async (dayOfWeek, startTime, endTime) => {
  const params = new URLSearchParams({
    dayOfWeek: String(dayOfWeek),
    startTime: startTime || '',
    endTime: endTime || '',
  });
  return await apiRequest(`/api/coach-schedules?${params.toString()}`);
};
