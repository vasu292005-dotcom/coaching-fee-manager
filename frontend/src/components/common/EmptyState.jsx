export function EmptyState({ icon: Icon, title, description, action, className = '' }) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center py-12 px-5 bg-slate-50 rounded-xl border border-dashed border-slate-300 shadow-xs ${className}`}
    >
      {Icon && (
        <div className="w-11 h-11 rounded-full bg-white border border-slate-200 text-slate-500 flex items-center justify-center mb-3 shadow-xs">
          <Icon className="w-5 h-5" />
        </div>
      )}
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {description && <p className="text-xs text-slate-500 mt-1 max-w-sm">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
