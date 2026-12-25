import { ArrowUpRight } from 'lucide-react';
import { NumberOdometer } from './NumberOdometer';

const TONE_MAP = {
  success: { dot: 'bg-emerald-600', value: 'text-emerald-800' },
  danger: { dot: 'bg-rose-600', value: 'text-rose-700' },
  warning: { dot: 'bg-amber-500', value: 'text-amber-800' },
  neutral: { dot: 'bg-stone-400', value: 'text-[#111214]' },
  ink: { dot: 'bg-[#111214]', value: 'text-[#111214]' },
};

/**
 * Architectural hairline-divided KPI rail (Mercury / Stripe Dashboard aesthetic).
 */
export function MetricStrip({ items = [], columnsClass = '' }) {
  const cols =
    columnsClass ||
    (items.length === 3
      ? 'grid-cols-1 sm:grid-cols-3'
      : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4');

  return (
    <div className="bg-white rounded-2xl border border-[#e6e5e0] shadow-[0_1px_2px_rgba(17,18,20,0.025)] overflow-hidden">
      <div className={`grid ${cols} divide-y sm:divide-y-0 sm:divide-x divide-[#ecebe6]`}>
        {items.map((item) => {
          const tone = TONE_MAP[item.tone] || TONE_MAP.neutral;
          const Tag = item.onClick ? 'button' : 'div';
          return (
            <Tag
              key={item.key || item.label}
              type={item.onClick ? 'button' : undefined}
              onClick={item.onClick}
              className={`group text-left px-5 py-4.5 transition-colors ${
                item.active ? 'bg-[#fafaf8]' : ''
              } ${item.onClick ? 'hover:bg-[#fafaf8] cursor-pointer focus-visible:outline-none focus-visible:bg-[#fafaf8]' : ''}`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${tone.dot}`} />
                  <span className="text-[11px] font-medium text-stone-500 uppercase tracking-[0.06em] truncate">
                    {item.label}
                  </span>
                </div>
                {item.onClick && (
                  <ArrowUpRight className="w-3.5 h-3.5 text-stone-300 group-hover:text-[#111214] transition-colors shrink-0" />
                )}
              </div>

              <p
                className={`mt-2 text-2xl font-bold font-display tracking-[-0.03em] tabular-nums truncate ${tone.value}`}
              >
                <NumberOdometer value={item.value} />
              </p>

              {item.subtext && (
                <p className="mt-1 text-xs text-stone-500 truncate">{item.subtext}</p>
              )}
            </Tag>
          );
        })}
      </div>
    </div>
  );
}
