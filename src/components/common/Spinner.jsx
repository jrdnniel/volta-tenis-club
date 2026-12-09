const Spinner = ({ size = 'md', className = '' }) => {
  const sizes = {
    xs: 'w-3.5 h-3.5 border-2',
    sm: 'w-5 h-5 border-2',
    md: 'w-8 h-8 border-2',
    lg: 'w-10 h-10 border-[3px]',
  };

  return (
    <div className={`flex items-center justify-center ${className}`}>
      <div
        className={`${sizes[size] || sizes.md} border-[#163D2B] border-t-transparent rounded-full animate-spin`}
      />
    </div>
  );
};

export default Spinner;
