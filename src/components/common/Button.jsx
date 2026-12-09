const variants = {
  primary: 'bg-[#163D2B] hover:bg-[#113021] text-white border border-transparent',
  secondary:
    'bg-white hover:bg-[#F0EEE8] text-[#181A18] border border-[rgba(24,26,24,0.14)]',
  outline:
    'bg-white hover:bg-[#F0EEE8] text-[#181A18] border border-[rgba(24,26,24,0.14)]',
  danger: 'bg-[#DC2626] hover:bg-[#B91C1C] text-white border border-transparent',
  ghost: 'bg-transparent hover:bg-[#F0EEE8] text-[#181A18] border border-transparent',
  success: 'bg-[#15803D] hover:bg-[#166534] text-white border border-transparent',
  cta: 'bg-[#5C412B] hover:bg-[#493322] text-white border border-transparent',
};

const sizes = {
  sm: 'h-8 px-3 text-xs',
  md: 'h-9 px-4 text-xs sm:text-sm',
  lg: 'h-11 px-5 text-sm',
};

const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  loading = false,
  icon: Icon,
  onClick,
  type = 'button',
  ...props
}) => {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={`
        inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap
        transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]
        active:scale-[0.98]
        disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 cursor-pointer
        ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}
      `}
      {...props}
    >
      {loading ? (
        <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin shrink-0" />
      ) : Icon ? (
        <Icon className="w-4 h-4 shrink-0" />
      ) : null}
      {children}
    </button>
  );
};

export default Button;
