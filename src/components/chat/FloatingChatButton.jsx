import { useAuth } from '../../contexts/AuthContext';
import { ROLES } from '../../utils/constants';
import { HiChatBubbleLeftRight } from 'react-icons/hi2';

const FloatingChatButton = () => {
  const { userProfile } = useAuth();

  const isMember = userProfile?.role === ROLES.MEMBER;
  if (!isMember) return null;

  const waUrl =
    'https://wa.me/6282176938986?text=Halo%20Admin%20Volta%20Tennis%20Club,%20saya%20member%20ingin%20bertanya%20terkait%20jadwal%20latihan%20atau%20konfirmasi%20bukti%20transfer.';

  return (
    <div className="fixed bottom-6 right-6 z-40">
      <a
        href={waUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#163D2B] hover:bg-[#112F21] text-white shadow-[0_8px_24px_rgba(24,26,24,0.14)] border border-white/15 transition-colors duration-150"
        title="Hubungi Admin Resmi Volta via WhatsApp"
      >
        <HiChatBubbleLeftRight className="w-4 h-4 text-[#A9D1BA] shrink-0" />
        <div className="flex flex-col text-left">
          <span className="text-xs font-medium leading-none text-white">
            WhatsApp Admin
          </span>
          <span className="text-xs text-[#B9C5BD] leading-none mt-1 font-mono tabular-nums">
            0821 7693 8986
          </span>
        </div>
      </a>
    </div>
  );
};

export default FloatingChatButton;
