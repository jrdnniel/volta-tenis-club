const Card = ({ children, className = '', padding = true, hover = false, onClick }) => {
  return (
    <div
      onClick={onClick}
      className={`
        bg-white rounded-xl border border-[rgba(24,26,24,0.09)]
        shadow-[0_1px_2px_rgba(24,26,24,0.04)]
        ${padding ? 'p-5 sm:p-6' : ''}
        ${
          hover
            ? 'hover:border-[rgba(24,26,24,0.2)] transition-colors duration-150 cursor-pointer'
            : ''
        }
        ${className}
      `}
    >
      {children}
    </div>
  );
};

const CardHeader = ({ children, className = '' }) => (
  <div className={`flex items-center justify-between mb-4 ${className}`}>{children}</div>
);

const CardTitle = ({ children, className = '' }) => (
  <h3 className={`text-base sm:text-lg font-medium text-[#181A18] tracking-tight ${className}`}>
    {children}
  </h3>
);

Card.Header = CardHeader;
Card.Title = CardTitle;

export default Card;
