const CARD_SURFACES = {
  default:
    'bg-white border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.03),0_1px_1px_rgba(15,23,42,0.02)]',
  muted: 'bg-slate-50/80 border border-slate-200/80',
  elevated:
    'bg-white border border-slate-200/90 shadow-[0_4px_12px_-2px_rgba(15,23,42,0.06),0_1px_2px_rgba(15,23,42,0.03)]',
};

export function Card({
  children,
  className = '',
  padding = 'p-5',
  variant = 'default',
  interactive = false,
}) {
  return (
    <div
      className={`rounded-xl transition-all duration-150 ${CARD_SURFACES[variant] || CARD_SURFACES.default} ${
        interactive ? 'hover:border-slate-300 hover:shadow-[0_6px_18px_-4px_rgba(15,23,42,0.08)]' : ''
      } ${padding} ${className}`}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action, icon: Icon, className = '' }) {
  return (
    <div className={`flex flex-wrap items-start justify-between gap-3 mb-4 ${className}`}>
      <div className="flex items-start gap-2.5 min-w-0">
        {Icon && (
          <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 border border-slate-200/70 flex items-center justify-center shrink-0 mt-0.5">
            <Icon className="w-4 h-4" />
          </div>
        )}
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold text-slate-900 tracking-[-0.01em]">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
