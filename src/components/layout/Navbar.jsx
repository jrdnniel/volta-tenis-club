import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { HiBars3, HiArrowRightOnRectangle, HiUser } from 'react-icons/hi2';
import { useAuth } from '../../contexts/AuthContext';
import Avatar from '../common/Avatar';
import BrandMark from '../common/BrandMark';
import NotificationBell from './NotificationBell';

const Navbar = ({ onMenuToggle }) => {
  const { userProfile, logout } = useAuth();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  return (
    <header className="sticky top-0 z-40 h-16 bg-white border-b border-[rgba(24,26,24,0.09)]">
      <div className="flex items-center justify-between h-full px-4 sm:px-6">
        {/* Left */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onMenuToggle}
            aria-label="Buka menu navigasi"
            className="lg:hidden w-9 h-9 rounded-lg text-[#525652] hover:text-[#181A18] hover:bg-[#F0EEE8] flex items-center justify-center transition-colors duration-150 cursor-pointer"
          >
            <HiBars3 className="w-5 h-5" />
          </button>
          <Link to="/dashboard" className="inline-flex items-center">
            <BrandMark size="sm" subtitle="Club Portal" showSubtitle={false} />
          </Link>
        </div>

        {/* Right */}
        <div className="flex items-center gap-2 sm:gap-3">
          <NotificationBell />

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowUserMenu(!showUserMenu)}
              className="flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-[#F0EEE8] transition-colors duration-150 cursor-pointer"
            >
              <div className="hidden sm:block text-right">
                <p className="text-sm font-medium text-[#181A18] leading-tight">
                  {userProfile?.displayName || 'User'}
                </p>
                <p className="text-xs text-[#666B66] capitalize leading-tight mt-0.5">
                  {userProfile?.role}
                </p>
              </div>
              <Avatar src={userProfile?.photoURL} name={userProfile?.displayName} size="sm" />
            </button>

            {showUserMenu && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowUserMenu(false)} />
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-[0_8px_24px_rgba(24,26,24,0.08)] border border-[rgba(24,26,24,0.1)] p-1.5 z-50 animate-in">
                  <div className="px-3 py-2 border-b border-[rgba(24,26,24,0.08)] sm:hidden mb-1">
                    <p className="text-sm font-medium text-[#181A18] truncate">
                      {userProfile?.displayName}
                    </p>
                    <p className="text-xs text-[#666B66] truncate">{userProfile?.email}</p>
                  </div>
                  <Link
                    to="/dashboard/profile"
                    onClick={() => setShowUserMenu(false)}
                    className="flex items-center gap-2.5 px-3 h-9 rounded-lg text-sm text-[#181A18] hover:bg-[#F0EEE8] transition-colors"
                  >
                    <HiUser className="w-4 h-4 text-[#666B66]" />
                    <span>Profil Saya</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex items-center gap-2.5 w-full px-3 h-9 rounded-lg text-sm text-[#DC2626] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                  >
                    <HiArrowRightOnRectangle className="w-4 h-4" />
                    <span>Keluar</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
