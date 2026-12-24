export function FilterBar({ children, className = '' }) {
  return (
    <div
      className={`flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 bg-white p-3 sm:p-3.5 rounded-xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${className}`}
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
      className={`h-9 px-3 text-[13px] bg-white border border-slate-200/90 rounded-lg text-slate-700 font-medium shadow-[0_1px_2px_rgba(15,23,42,0.02)] transition-all hover:border-slate-300 focus:outline-none focus:ring-3 focus:ring-indigo-500/12 focus:border-indigo-500 cursor-pointer ${className}`}
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}
