import { apiRequest } from '../config/api';
import { getAllCourts as fetchCourts } from './courtService';

export const createBooking = async (bookingData) => {
  const data = await apiRequest('/api/bookings', {
    method: 'POST',
    body: JSON.stringify(bookingData),
  });
  return data.id;
};

export const assignCourtToBooking = async (bookingId, courtId, courtName, date, startTime, endTime) => {
  await apiRequest(`/api/bookings/${encodeURIComponent(bookingId)}/assign-court`, {
    method: 'PATCH',
    body: JSON.stringify({ courtId, courtName, date, startTime, endTime }),
  });
};

export const assignCoachToBooking = async (bookingId, coachData) => {
  await apiRequest(`/api/bookings/${encodeURIComponent(bookingId)}/assign-coach`, {
    method: 'PATCH',
    body: JSON.stringify(coachData),
  });
};

export const getAllBookings = async () => {
  return await apiRequest('/api/bookings?scope=all');
};

export const getBookingsByDate = async (date) => {
  return await apiRequest(`/api/bookings?date=${encodeURIComponent(date)}&status=confirmed`);
};

export const getMyBookings = async () => {
  return await apiRequest('/api/bookings/my');
};

export const cancelBooking = async (bookingId, reason = '') => {
  await apiRequest(`/api/bookings/${encodeURIComponent(bookingId)}/cancel`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
};

export const memberConfirmBooking = async (bookingId) => {
  await apiRequest(`/api/bookings/${encodeURIComponent(bookingId)}/member-confirm`, {
    method: 'POST',
  });
};

export const getAllCourts = async () => {
  return await fetchCourts(false);
};

export const getCoachBookings = async (coachId) => {
  const qs = coachId ? `?coachId=${encodeURIComponent(coachId)}` : '';
  return await apiRequest(`/api/bookings/coach${qs}`);
};

export const reportBookingCompleted = async (
  bookingId,
  { coachNotes = '', coachName, bookingData = {}, rainCondition = 'full' }
) => {
  await apiRequest(`/api/bookings/${encodeURIComponent(bookingId)}/report-completed`, {
    method: 'POST',
    body: JSON.stringify({ coachNotes, coachName, bookingData, rainCondition }),
  });
};

export const confirmBookingCompletedByAdmin = async (bookingId, options = {}) => {
  return await apiRequest(`/api/bookings/${encodeURIComponent(bookingId)}/confirm-completed`, {
    method: 'POST',
    body: JSON.stringify(options),
  });
};
