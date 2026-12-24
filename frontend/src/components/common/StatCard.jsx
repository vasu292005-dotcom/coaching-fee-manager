const TONE_STYLES = {
  success: {
    iconWrap: 'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-500/15',
    valueText: 'text-emerald-700',
    trendBadge: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/15',
    accentBar: 'bg-emerald-500',
  },
  danger: {
    iconWrap: 'bg-rose-50 text-rose-600 ring-1 ring-rose-500/15',
    valueText: 'text-rose-700',
    trendBadge: 'bg-rose-50 text-rose-700 ring-1 ring-rose-600/15',
    accentBar: 'bg-rose-500',
  },
  neutral: {
    iconWrap: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
    valueText: 'text-slate-900',
    trendBadge: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200',
    accentBar: 'bg-slate-400',
  },
  navy: {
    iconWrap: 'bg-indigo-50 text-indigo-600 ring-1 ring-indigo-500/15',
    valueText: 'text-slate-900',
    trendBadge: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600/15',
    accentBar: 'bg-indigo-600',
  },
};

export function StatCard({
  label,
  value,
  subtext,
  trend,
  icon: Icon,
  tone = 'neutral',
  onClick,
  className = '',
}) {
  const styles = TONE_STYLES[tone] || TONE_STYLES.neutral;
  const Wrapper = onClick ? 'button' : 'div';

  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`group relative w-full text-left bg-white rounded-xl border border-slate-200/85 p-4.5 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-150 overflow-hidden ${
        onClick
          ? 'hover:border-slate-300 hover:shadow-[0_6px_16px_-4px_rgba(15,23,42,0.08)] hover:-translate-y-[1px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500'
          : ''
      } ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            {label}
          </p>
          <p
            className={`mt-2 text-2xl font-bold font-display tracking-tight tabular-nums truncate ${styles.valueText}`}
          >
            {value}
          </p>
        </div>
        {Icon && (
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-150 ${
              onClick ? 'group-hover:scale-105' : ''
            } ${styles.iconWrap}`}
          >
            <Icon className="w-[18px] h-[18px]" />
          </div>
        )}
      </div>

      {(subtext || trend) && (
        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
          {subtext && <span className="text-slate-500 truncate">{subtext}</span>}
          {trend && (
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${styles.trendBadge}`}
            >
              {trend}
            </span>
          )}
        </div>
      )}
    </Wrapper>
  );
}
