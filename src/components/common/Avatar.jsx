import { useState, useEffect } from 'react';
import { HiUser } from 'react-icons/hi2';

const sizes = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-xl',
  '2xl': 'w-24 h-24 text-2xl',
  '3xl': 'w-32 h-32 text-3xl',
};

const Avatar = ({ src, name, size = 'md', className = '' }) => {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  const initials = name
    ? name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : '';

  if (src && !hasError) {
    return (
      <img
        src={src}
        alt={name || 'Avatar'}
        onError={() => setHasError(true)}
        className={`${sizes[size] || sizes.md} rounded-full object-cover border border-[rgba(24,26,24,0.1)] ${className}`}
      />
    );
  }

  if (initials) {
    return (
      <div
        className={`${sizes[size] || sizes.md} rounded-full bg-[#E5EDE8] text-[#163D2B] font-medium flex items-center justify-center border border-[#163D2B]/15 ${className}`}
      >
        {initials}
      </div>
    );
  }

  return (
    <div
      className={`${sizes[size] || sizes.md} rounded-full bg-[#F0EEE8] text-[#666B66] flex items-center justify-center border border-[rgba(24,26,24,0.1)] ${className}`}
    >
      <HiUser className="w-1/2 h-1/2" />
    </div>
  );
};

export default Avatar;
