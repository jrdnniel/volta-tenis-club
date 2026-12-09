const colorMap = {
  green: 'bg-[#EDF5F0] text-[#163D2B] ring-[#163D2B]/15',
  red: 'bg-[#FEF2F2] text-[#B91C1C] ring-[#DC2626]/20',
  yellow: 'bg-[#FFFBEB] text-[#92400E] ring-[#D97706]/20',
  blue: 'bg-[#F0F7FF] text-[#075985] ring-[#0369A1]/20',
  gray: 'bg-[#F0EEE8] text-[#525652] ring-[#181A18]/10',
  purple: 'bg-[#F6EDE7] text-[#5C412B] ring-[#7C4D30]/20',
  clay: 'bg-[#F6EDE7] text-[#5C412B] ring-[#7C4D30]/20',
};

const variantMap = {
  success: 'green',
  danger: 'red',
  warning: 'yellow',
  info: 'blue',
  neutral: 'gray',
};

const Badge = ({ children, color, variant, className = '' }) => {
  const resolvedColor = color || variantMap[variant] || 'gray';

  return (
    <span
      className={`
        inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium
        ring-1 ring-inset ${colorMap[resolvedColor] || colorMap.gray} ${className}
      `}
    >
      {children}
    </span>
  );
};

export default Badge;
