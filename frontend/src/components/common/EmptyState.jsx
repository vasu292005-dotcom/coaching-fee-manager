export function EmptyState({ icon: Icon, title, description, action, className = '' }) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center py-14 px-6 bg-white rounded-2xl border border-dashed border-[#dcdbd4] ${className}`}
    >
      {Icon && (
        <div className="w-11 h-11 rounded-xl bg-[#f7f7f5] border border-[#e6e5e0] text-stone-500 flex items-center justify-center mb-3.5">
          <Icon className="w-5 h-5" />
        </div>
      )}
      <h3 className="text-sm font-semibold font-display text-[#111214]">{title}</h3>
      {description && (
        <p className="text-xs text-stone-500 mt-1 max-w-sm leading-relaxed">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
