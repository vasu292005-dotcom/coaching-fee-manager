const CARD_SURFACES = {
  default:
    'bg-white border border-[#e6e5e0] shadow-[0_1px_2px_rgba(17,18,20,0.025)]',
  muted: 'bg-[#f4f4f1] border border-[#e6e5e0]',
  elevated:
    'bg-white border border-[#dfded8] shadow-[0_6px_20px_-6px_rgba(17,18,20,0.07),0_1px_3px_rgba(17,18,20,0.03)]',
};

export function Card({
  children,
  className = '',
  padding = 'p-5 sm:p-6',
  variant = 'default',
  interactive = false,
  ...props
}) {
  return (
    <div
      className={`rounded-2xl transition-all duration-150 ${CARD_SURFACES[variant] || CARD_SURFACES.default} ${
        interactive ? 'hover:border-[#cfcec7] hover:shadow-[0_8px_24px_-8px_rgba(17,18,20,0.08)]' : ''
      } ${padding} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action, icon: Icon, className = '' }) {
  return (
    <div className={`flex flex-wrap items-start justify-between gap-3 mb-5 ${className}`}>
      <div className="flex items-start gap-2.5 min-w-0">
        {Icon && (
          <div className="w-8 h-8 rounded-lg bg-[#f4f4f1] text-[#111214] border border-[#e6e5e0] flex items-center justify-center shrink-0 mt-0.5">
            <Icon className="w-4 h-4" />
          </div>
        )}
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold font-display text-[#111214] tracking-[-0.015em]">
            {title}
          </h3>
          {subtitle && (
            <p className="text-xs text-stone-500 mt-0.5 leading-relaxed">{subtitle}</p>
          )}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
