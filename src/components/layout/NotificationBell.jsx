import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  subscribeToNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from '../../services/notificationService';
import { confirmBookingCompletedByAdmin } from '../../services/bookingService';
import {
  HiBell,
  HiCheckCircle,
  HiCheck,
  HiExclamationTriangle,
} from 'react-icons/hi2';

export default function NotificationBell() {
  const { userProfile, currentUser, isAdmin, isCoach } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [confirmingId, setConfirmingId] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const dropdownRef = useRef(null);

  const targetRole = isAdmin ? 'admin' : isCoach ? 'coach' : 'member';
  const userId = currentUser?.uid;

  useEffect(() => {
    if (!currentUser) return;

    const unsubscribe = subscribeToNotifications(
      targetRole,
      (data) => {
        setNotifications(data);
      },
      userId
    );

    return () => unsubscribe && unsubscribe();
  }, [currentUser, targetRole, userId]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  if (!currentUser) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleNotificationClick = async (notif) => {
    if (!notif.read) {
      await markNotificationAsRead(notif.id);
    }
    setIsOpen(false);

    if (notif.link || notif.metadata?.link) {
      navigate(notif.link || notif.metadata?.link);
    } else if (isAdmin && notif.bookingId) {
      navigate('/dashboard/all-bookings');
    } else if (!isAdmin) {
      navigate('/dashboard/booking');
    }
  };

  const handleConfirmDirectly = async (e, notif) => {
    e.stopPropagation();
    if (!notif.bookingId) return;

    setConfirmingId(notif.id);
    try {
      const adminId = userProfile?.uid || currentUser?.uid || null;
      await confirmBookingCompletedByAdmin(notif.bookingId, adminId);
      await markNotificationAsRead(notif.id);
    } catch (err) {
      console.error('Gagal mengonfirmasi sesi:', err);
    } finally {
      setConfirmingId(null);
    }
  };

  const handleMarkAllRead = async () => {
    await markAllNotificationsAsRead(targetRole, userId);
  };

  const formatTimeAgo = (date) => {
    if (!date) return '';
    const diffMs = nowMs - date.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return 'Baru saja';
    if (diffMin < 60) return `${diffMin} mnt lalu`;
    const diffHour = Math.floor(diffMin / 60);
    if (diffHour < 24) return `${diffHour} jam lalu`;
    return `${Math.floor(diffHour / 24)} hari lalu`;
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => {
          if (!isOpen) setNowMs(Date.now());
          setIsOpen(!isOpen);
        }}
        className="relative w-9 h-9 rounded-lg text-[#525652] hover:text-[#181A18] hover:bg-[#F0EEE8] flex items-center justify-center transition-colors cursor-pointer"
        title="Notifikasi"
        aria-label="Notifikasi"
      >
        <HiBell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-[#DC2626] text-[10px] font-mono font-medium tabular-nums text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-xl shadow-[0_12px_32px_rgba(24,26,24,0.1)] border border-[rgba(24,26,24,0.1)] py-3 z-50 animate-in">
          <div className="flex items-center justify-between px-4 pb-2.5 border-b border-[rgba(24,26,24,0.08)]">
            <div className="flex items-center gap-2">
              <span className="font-medium text-[#181A18] text-sm">
                {isAdmin ? 'Notifikasi Admin' : 'Notifikasi'}
              </span>
              {unreadCount > 0 && (
                <span className="bg-[#EEF4F0] text-[#163D2B] text-xs font-mono tabular-nums px-2 py-0.5 rounded-md">
                  {unreadCount} baru
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-xs font-medium text-[#163D2B] hover:underline transition-colors cursor-pointer"
              >
                Tandai semua dibaca
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-[rgba(24,26,24,0.07)]">
            {notifications.length === 0 ? (
              <div className="py-8 text-center px-4">
                <div className="w-10 h-10 bg-[#F0EEE8] rounded-lg flex items-center justify-center mx-auto mb-2 text-[#666B66]">
                  <HiBell className="w-4 h-4" />
                </div>
                <p className="text-sm font-medium text-[#181A18]">Belum ada notifikasi</p>
                <p className="text-xs text-[#666B66] mt-1">
                  {isAdmin
                    ? 'Laporan penyelesaian latihan dan verifikasi akan muncul di sini.'
                    : 'Pengingat paket latihan dan pembaruan jadwal akan muncul di sini.'}
                </p>
              </div>
            ) : (
              notifications.map((notif) => (
                <div
                  key={notif.id}
                  onClick={() => handleNotificationClick(notif)}
                  className={`p-3.5 hover:bg-[#F7F6F2] transition-colors cursor-pointer flex gap-3 ${
                    !notif.read ? 'bg-[#F3F8F5]' : ''
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                      notif.type === 'PACKAGE_EXPIRING'
                        ? 'bg-[#FFFBEB] text-[#B45309]'
                        : 'bg-[#EEF4F0] text-[#163D2B]'
                    }`}
                  >
                    {notif.type === 'PACKAGE_EXPIRING' ? (
                      <HiExclamationTriangle className="w-4 h-4" />
                    ) : (
                      <HiCheckCircle className="w-4 h-4" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <p className="text-xs font-medium text-[#181A18] truncate">
                        {notif.title}
                      </p>
                      <span className="text-xs font-mono tabular-nums text-[#666B66] shrink-0">
                        {formatTimeAgo(notif.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-[#525652] leading-relaxed mb-2 line-clamp-3">
                      {notif.message}
                    </p>

                    {isAdmin && notif.type === 'COACH_SESSION_COMPLETED' && notif.bookingId && (
                      <div className="flex items-center gap-2 mt-1.5">
                        <button
                          type="button"
                          onClick={(e) => handleConfirmDirectly(e, notif)}
                          disabled={confirmingId === notif.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#163D2B] hover:bg-[#112F21] text-white rounded-md text-xs font-medium transition-colors cursor-pointer"
                        >
                          <HiCheck className="w-3.5 h-3.5" />
                          <span>
                            {confirmingId === notif.id ? 'Memproses...' : 'Konfirmasi selesai'}
                          </span>
                        </button>
                      </div>
                    )}

                    {!isAdmin && (notif.link || notif.metadata?.link) && (
                      <div className="mt-1">
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#163D2B] hover:underline">
                          Lihat Rate Card &rarr;
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="border-t border-[rgba(24,26,24,0.08)] px-4 pt-2.5 text-center">
            {isAdmin ? (
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  navigate('/dashboard/all-bookings');
                }}
                className="text-xs font-medium text-[#163D2B] hover:underline transition-colors cursor-pointer"
              >
                Buka semua sesi latihan &rarr;
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  navigate('/dashboard/rate-card');
                }}
                className="text-xs font-medium text-[#163D2B] hover:underline transition-colors cursor-pointer"
              >
                Lihat Rate Card &amp; pesan paket &rarr;
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
