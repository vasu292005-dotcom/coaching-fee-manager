import { ArrowUpRight } from 'lucide-react';
import { NumberOdometer } from './NumberOdometer';

const TONE_STYLES = {
  success: {
    dot: 'bg-emerald-600',
    valueText: 'text-emerald-800',
    trendBadge: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-600/20',
  },
  danger: {
    dot: 'bg-rose-600',
    valueText: 'text-rose-700',
    trendBadge: 'bg-rose-50 text-rose-800 ring-1 ring-rose-600/20',
  },
  neutral: {
    dot: 'bg-stone-400',
    valueText: 'text-[#111214]',
    trendBadge: 'bg-stone-100 text-stone-700 ring-1 ring-stone-200',
  },
  navy: {
    dot: 'bg-[#111214]',
    valueText: 'text-[#111214]',
    trendBadge: 'bg-stone-100 text-[#111214] ring-1 ring-stone-300/70',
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
      className={`group relative w-full text-left bg-white rounded-2xl border border-[#e6e5e0] p-4.5 sm:p-5 shadow-[0_1px_2px_rgba(17,18,20,0.025)] transition-all duration-150 ${
        onClick
          ? 'hover:border-[#cfcec7] hover:shadow-[0_6px_18px_-6px_rgba(17,18,20,0.08)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111214]'
          : ''
      } ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${styles.dot}`} aria-hidden="true" />
          <p className="text-[11px] font-medium text-stone-500 uppercase tracking-[0.06em] truncate">
            {label}
          </p>
        </div>
        {onClick ? (
          <ArrowUpRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-[#111214] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
        ) : (
          Icon && <Icon className="w-3.5 h-3.5 text-stone-400 shrink-0" />
        )}
      </div>

      <p
        className={`mt-2.5 text-2xl sm:text-[26px] font-bold font-display tracking-[-0.03em] tabular-nums truncate ${styles.valueText}`}
      >
        <NumberOdometer value={value} />
      </p>

      {(subtext || trend) && (
        <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
          {subtext && <span className="text-stone-500 truncate">{subtext}</span>}
          {trend && (
            <span
              className={`px-2 py-0.5 rounded-md text-[11px] font-medium shrink-0 ${styles.trendBadge}`}
            >
              {trend}
            </span>
          )}
        </div>
      )}
    </Wrapper>
  );
}
