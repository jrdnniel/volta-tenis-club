const BrandMark = ({
  tone = 'light',
  subtitle = 'Medan',
  showSubtitle = true,
  size = 'md',
  className = '',
}) => {
  const isDarkSurface = tone === 'dark';
  const circleSize = size === 'sm' ? 'w-10 h-10' : size === 'lg' ? 'w-14 h-14' : 'w-11 h-11';
  const titleSize = size === 'sm' ? 'text-[15px]' : size === 'lg' ? 'text-lg' : 'text-base';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <span
        className={`${circleSize} rounded-full bg-white overflow-hidden flex items-center justify-center border ${
          isDarkSurface ? 'border-white/30' : 'border-[rgba(24,26,24,0.12)]'
        } shadow-[0_1px_3px_rgba(24,26,24,0.08)] shrink-0`}
      >
        <img
          src="/images/volta-logo.jpg"
          alt="Volta Tennis Club"
          className="w-full h-full object-contain scale-[1.28]"
        />
      </span>
      <span className="leading-none text-left">
        <span
          className={`${titleSize} font-semibold tracking-[-0.015em] block ${
            isDarkSurface ? 'text-[#FAF8F3]' : 'text-[#181A18]'
          }`}
        >
          Volta Tennis Club
        </span>
        {showSubtitle && subtitle && subtitle !== 'Training Club' && (
          <span
            className={`text-xs block mt-1 ${
              isDarkSurface ? 'text-[#B9C5BD]' : 'text-[#666B66]'
            }`}
          >
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
};

export default BrandMark;
