const TONE_STYLES = {
  success: {
    iconWrap: 'bg-emerald-100 text-emerald-700',
    valueText: 'text-emerald-700',
    trendBadge: 'bg-emerald-100 text-emerald-700',
  },
  danger: {
    iconWrap: 'bg-red-100 text-red-700',
    valueText: 'text-red-700',
    trendBadge: 'bg-red-100 text-red-700',
  },
  neutral: {
    iconWrap: 'bg-slate-200/80 text-slate-700',
    valueText: 'text-slate-900',
    trendBadge: 'bg-slate-200/80 text-slate-700',
  },
  navy: {
    iconWrap: 'bg-slate-900 text-white',
    valueText: 'text-slate-900',
    trendBadge: 'bg-slate-200/80 text-slate-700',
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
      className={`w-full text-left bg-slate-50 rounded-xl border border-slate-200/90 p-5 shadow-xs transition-all ${
        onClick ? 'hover:border-slate-300 hover:shadow-sm cursor-pointer' : ''
      } ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">{label}</p>
          <p className={`mt-2 text-2xl font-bold tabular-nums truncate ${styles.valueText}`}>
            {value}
          </p>
        </div>
        {Icon && (
          <div className={`p-2.5 rounded-xl shrink-0 ${styles.iconWrap}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>

      {(subtext || trend) && (
        <div className="mt-3 flex items-center justify-between gap-2 text-xs">
          {subtext && <span className="text-slate-500 truncate">{subtext}</span>}
          {trend && (
            <span className={`px-2 py-0.5 rounded-full font-medium shrink-0 ${styles.trendBadge}`}>
              {trend}
            </span>
          )}
        </div>
      )}
    </Wrapper>
  );
}
