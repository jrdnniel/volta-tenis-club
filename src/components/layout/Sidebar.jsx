import { NavLink } from 'react-router-dom';
import {
  HiHome,
  HiCalendarDays,
  HiClipboardDocumentList,
  HiUserGroup,
  HiBanknotes,
  HiUser,
  HiXMark,
  HiShieldCheck,
  HiAcademicCap,
  HiLink,
  HiDocumentText,
  HiChatBubbleLeftRight,
  HiSquare3Stack3D,
  HiClock,
  HiArrowUpRight,
  HiPhoto,
} from 'react-icons/hi2';
import { useAuth } from '../../contexts/AuthContext';
import { ROLES } from '../../utils/constants';
import Avatar from '../common/Avatar';
import BrandMark from '../common/BrandMark';

const Sidebar = ({ isOpen, onClose }) => {
  const { userProfile } = useAuth();
  const role = userProfile?.role;

  // Menu per role
  const adminMenuSections = [
    {
      title: 'Utama',
      items: [
        { label: 'Dashboard', icon: HiHome, path: '/dashboard', end: true },
      ],
    },
    {
      title: 'Manajemen & Layanan',
      items: [
        { label: 'Kelola Anggota', icon: HiUserGroup, path: '/dashboard/members' },
        { label: 'Kelola Pelatih', icon: HiAcademicCap, path: '/dashboard/coaches' },
        { label: 'Kelola Undangan', icon: HiLink, path: '/dashboard/invites' },
      ],
    },
    {
      title: 'Jadwal & Pelatihan',
      items: [
        { label: 'Semua Sesi Latihan', icon: HiCalendarDays, path: '/dashboard/all-bookings' },
        { label: 'Jadwal Operasional', icon: HiClock, path: '/dashboard/courts' },
        { label: 'Rate Card Resmi', icon: HiDocumentText, path: '/dashboard/rate-card' },
        { label: 'Paket Pelatihan', icon: HiSquare3Stack3D, path: '/dashboard/packages' },
      ],
    },
    {
      title: 'Konten Website',
      items: [
        { label: 'Konten Landing Page', icon: HiPhoto, path: '/dashboard/landing-content' },
      ],
    },
    {
      title: 'Keuangan',
      items: [
        { label: 'Pembayaran', icon: HiBanknotes, path: '/dashboard/dues' },
      ],
    },
    {
      title: 'Akun',
      items: [
        { label: 'Profil Admin', icon: HiShieldCheck, path: '/dashboard/profile' },
      ],
    },
  ];

  const coachMenuSections = [
    {
      title: 'Utama',
      items: [
        { label: 'Dashboard', icon: HiHome, path: '/dashboard', end: true },
      ],
    },
    {
      title: 'Pelatihan',
      items: [
        { label: 'Sesi Mengajar Saya', icon: HiClipboardDocumentList, path: '/dashboard/coach-sessions' },
        { label: 'Jadwal Ketersediaan', icon: HiCalendarDays, path: '/dashboard/coach-schedule' },
      ],
    },
    {
      title: 'Akun',
      items: [
        { label: 'Profil', icon: HiUser, path: '/dashboard/profile' },
      ],
    },
  ];

  const memberMenuSections = [
    {
      title: 'Utama',
      items: [
        { label: 'Dashboard', icon: HiHome, path: '/dashboard', end: true },
      ],
    },
    {
      title: 'Pelatihan',
      items: [
        { label: 'Daftar Pelatih', icon: HiAcademicCap, path: '/dashboard/coaches-list' },
        { label: 'Rate Card Resmi', icon: HiDocumentText, path: '/dashboard/rate-card' },
        { label: 'Pesan Sesi Latihan', icon: HiCalendarDays, path: '/dashboard/booking' },
        { label: 'Sesi Latihan Saya', icon: HiClipboardDocumentList, path: '/dashboard/my-bookings' },
      ],
    },
    {
      title: 'Keuangan',
      items: [
        { label: 'Pembayaran', icon: HiBanknotes, path: '/dashboard/my-dues' },
      ],
    },
    {
      title: 'Bantuan & Layanan',
      items: [
        {
          label: 'WhatsApp Admin',
          icon: HiChatBubbleLeftRight,
          isExternal: true,
          href: 'https://wa.me/6282176938986?text=Halo%20Admin%20Volta%20Tennis%20Club,%20saya%20ingin%20bertanya%20terkait%20jadwal%20latihan%20/%20pembayaran.',
        },
      ],
    },
    {
      title: 'Akun',
      items: [
        { label: 'Profil', icon: HiUser, path: '/dashboard/profile' },
      ],
    },
  ];

  const menuSections =
    role === ROLES.ADMIN
      ? adminMenuSections
      : role === ROLES.COACH
      ? coachMenuSections
      : memberMenuSections;

  const roleLabels = {
    [ROLES.ADMIN]: 'Administrator',
    [ROLES.COACH]: 'Pelatih',
    [ROLES.MEMBER]: 'Member',
  };

  const roleLabel = roleLabels[role] || roleLabels[ROLES.MEMBER];

  return (
    <>
      {/* Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-[#181A18]/35 z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed top-0 left-0 z-50 h-full w-64 bg-white border-r border-[rgba(24,26,24,0.09)]
          transform transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]
          lg:translate-x-0 lg:static lg:z-auto flex flex-col shrink-0
          ${isOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
      >
        {/* Mobile header */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-[rgba(24,26,24,0.09)] lg:hidden shrink-0">
          <BrandMark size="sm" showSubtitle={false} />
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup menu"
            className="w-8 h-8 rounded-lg text-[#666B66] hover:text-[#181A18] hover:bg-[#F0EEE8] flex items-center justify-center transition-colors cursor-pointer"
          >
            <HiXMark className="w-4 h-4" />
          </button>
        </div>

        {/* User Profile Card */}
        <div className="px-4 py-4 border-b border-[rgba(24,26,24,0.08)] shrink-0">
          <div className="flex items-center gap-3">
            <Avatar
              src={userProfile?.photoURL}
              name={userProfile?.displayName}
              size="md"
              className="shrink-0"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[#181A18] truncate leading-snug">
                {userProfile?.displayName || 'User'}
              </p>
              <p className="text-xs text-[#666B66] truncate mt-0.5">
                {roleLabel}
              </p>
            </div>
          </div>
        </div>

        {/* Menu Sections */}
        <nav className="px-3 pb-6 overflow-y-auto flex-1">
          {menuSections.map((section) => (
            <div key={section.title} className="mt-6 first:mt-4">
              <p className="px-3 mb-2 text-xs font-medium text-[#666B66]">
                {section.title}
              </p>
              <div className="space-y-1">
                {section.items.map((item) =>
                  item.isExternal ? (
                    <a
                      key={item.label}
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={onClose}
                      className="flex items-center justify-between h-9 px-3 rounded-lg text-sm font-normal transition-colors text-[#525652] hover:bg-[#F0EEE8] hover:text-[#181A18]"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <item.icon className="w-4 h-4 shrink-0 text-[#666B66]" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      <HiArrowUpRight className="w-3.5 h-3.5 text-[#666B66] shrink-0" />
                    </a>
                  ) : (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      end={item.end}
                      onClick={onClose}
                      className={({ isActive }) =>
                        `flex items-center h-9 px-3 rounded-lg text-sm transition-colors ${
                          isActive
                            ? 'bg-[#EDF3EF] text-[#163D2B] font-medium'
                            : 'text-[#525652] font-normal hover:bg-[#F0EEE8] hover:text-[#181A18]'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <span className="flex items-center gap-2.5 min-w-0 w-full">
                          <item.icon
                            className={`w-4 h-4 shrink-0 ${
                              isActive ? 'text-[#163D2B]' : 'text-[#666B66]'
                            }`}
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                      )}
                    </NavLink>
                  )
                )}
              </div>
            </div>
          ))}
        </nav>
      </aside>
    </>
  );
};

export default Sidebar;
