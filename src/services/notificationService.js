import { apiRequest } from '../config/api';

/**
 * Buat notifikasi baru di MySQL melalui backend API
 */
export const createNotification = async ({
  type = 'SESSION_COMPLETED',
  title = '',
  message = '',
  bookingId = null,
  coachId = null,
  coachName = '',
  targetRole = 'admin',
  role = null,
  userId = null,
  link = null,
  metadata = {},
}) => {
  const data = await apiRequest('/api/notifications', {
    method: 'POST',
    body: JSON.stringify({
      type,
      title,
      message,
      bookingId,
      coachId,
      coachName,
      targetRole: targetRole || role || 'admin',
      userId,
      link,
      metadata,
    }),
  });
  return data.id;
};

/**
 * Berlangganan notifikasi secara berkala (polling setiap 5 detik)
 * Menjaga antarmuka tetap kompatibel dengan unsubscribe()
 */
export const subscribeToNotifications = (_targetRole, callback) => {
  let active = true;

  const fetchLatest = async () => {
    if (!active) return;
    try {
      const rows = await apiRequest('/api/notifications');
      if (!active) return;
      const normalized = (rows || []).map((n) => ({
        ...n,
        createdAt: n.createdAt ? new Date(n.createdAt) : new Date(),
      }));
      callback(normalized);
    } catch (err) {
      if (active) {
        console.error('Error fetching notifications:', err);
      }
    }
  };

  fetchLatest();
  const intervalId = setInterval(fetchLatest, 5000);

  return () => {
    active = false;
    clearInterval(intervalId);
  };
};

/**
 * Tandai notifikasi tertentu sebagai telah dibaca
 */
export const markNotificationAsRead = async (notificationId) => {
  try {
    await apiRequest(`/api/notifications/${encodeURIComponent(notificationId)}/read`, {
      method: 'PATCH',
    });
  } catch (error) {
    console.error('Error marking notification as read:', error);
  }
};

/**
 * Tandai seluruh notifikasi unread milik role tertentu sebagai telah dibaca
 */
export const markAllNotificationsAsRead = async () => {
  try {
    await apiRequest('/api/notifications/read-all', {
      method: 'POST',
    });
  } catch (error) {
    console.error('Error marking all notifications as read:', error);
  }
};
