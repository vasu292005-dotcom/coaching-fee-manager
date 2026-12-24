export function EmptyState({ icon: Icon, title, description, action, className = '' }) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center py-12 px-6 bg-white rounded-xl border border-dashed border-slate-300/90 shadow-[0_1px_2px_rgba(15,23,42,0.02)] ${className}`}
    >
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-200/80 text-slate-500 flex items-center justify-center mb-3.5 shadow-xs">
          <Icon className="w-5 h-5" />
        </div>
      )}
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {description && (
        <p className="text-xs text-slate-500 mt-1 max-w-sm leading-relaxed">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
