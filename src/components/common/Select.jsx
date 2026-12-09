const Select = ({
  label,
  id,
  value,
  onChange,
  options = [],
  placeholder = 'Pilih opsi',
  error,
  required = false,
  disabled = false,
  className = '',
}) => {
  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label htmlFor={id} className="block text-xs font-medium text-[#3D423D]">
          {label}
          {required && <span className="text-[#9D633D] ml-1">*</span>}
        </label>
      )}
      <select
        id={id}
        value={value}
        onChange={onChange}
        required={required}
        disabled={disabled}
        className={`
          block w-full h-10 rounded-lg border bg-white px-3 text-sm text-[#181A18]
          transition-colors duration-150
          ${
            error
              ? 'border-[#DC2626] focus:border-[#DC2626] focus:ring-1 focus:ring-[#DC2626]'
              : 'border-[rgba(24,26,24,0.14)] hover:border-[rgba(24,26,24,0.28)] focus:border-[#163D2B] focus:ring-1 focus:ring-[#163D2B]'
          }
          focus:outline-none
          disabled:bg-[#F0EEE8] disabled:text-[#666B66] disabled:cursor-not-allowed
        `}
      >
        <option value="">{placeholder}</option>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error && <p className="text-xs text-[#DC2626]">{error}</p>}
    </div>
  );
};

export default Select;
