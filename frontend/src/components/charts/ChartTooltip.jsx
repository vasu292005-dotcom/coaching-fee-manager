import { formatINR } from '../../utils/currency';

/**
 * Stripe / Vercel-grade obsidian floating chart tooltip.
 */
export function ChartTooltip({
  active,
  payload,
  label,
  valueFormatter = (val) => formatINR(val),
  labelPrefix = '',
}) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-xl bg-[#111214] text-white px-3.5 py-2.5 shadow-[0_14px_30px_-8px_rgba(17,18,20,0.45)] border border-white/10 text-xs min-w-[140px]">
      {label && (
        <p className="text-[11px] font-medium text-stone-400 mb-1.5">
          {labelPrefix}
          {label}
        </p>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={`${entry.name}-${idx}`} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-stone-300">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: entry.color || entry.payload?.fill || '#10b981' }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-semibold text-white tabular-nums">
              {valueFormatter(entry.value, entry.name)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
