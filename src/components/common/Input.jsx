const Input = ({
  label,
  id,
  type = 'text',
  placeholder,
  value,
  onChange,
  error,
  required = false,
  disabled = false,
  icon: Icon,
  className = '',
  ...props
}) => {
  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label htmlFor={id} className="block text-xs font-medium text-[#3D423D]">
          {label}
          {required && <span className="text-[#9D633D] ml-1">*</span>}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Icon className="h-4 w-4 text-[#666B66]" />
          </div>
        )}
        <input
          id={id}
          type={type}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          required={required}
          disabled={disabled}
          className={`
            block w-full h-10 rounded-lg border bg-white text-sm text-[#181A18]
            placeholder-[#717671] transition-colors duration-150
            ${Icon ? 'pl-9' : 'pl-3.5'} pr-3.5
            ${
              error
                ? 'border-[#DC2626] focus:border-[#DC2626] focus:ring-1 focus:ring-[#DC2626]'
                : 'border-[rgba(24,26,24,0.14)] hover:border-[rgba(24,26,24,0.28)] focus:border-[#163D2B] focus:ring-1 focus:ring-[#163D2B]'
            }
            focus:outline-none
            disabled:bg-[#F0EEE8] disabled:text-[#666B66] disabled:cursor-not-allowed
          `}
          {...props}
        />
      </div>
      {error && <p className="text-xs text-[#DC2626]">{error}</p>}
    </div>
  );
};

export default Input;
