export function FilterBar({ children, className = '' }) {
  return (
    <div
      className={`flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 bg-white p-3 rounded-2xl border border-[#e6e5e0] shadow-[0_1px_2px_rgba(17,18,20,0.025)] ${className}`}
    >
      {children}
    </div>
  );
}

export function SelectFilter({ label, value, onChange, options, className = '' }) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`h-9 px-3 text-[13px] bg-[#fafaf8] border border-[#e2e1dc] rounded-lg text-[#111214] font-medium transition-all hover:bg-white hover:border-[#cfcec7] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#111214]/8 focus:border-[#111214] cursor-pointer ${className}`}
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}
