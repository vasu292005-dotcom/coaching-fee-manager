import { CalendarClock, Clock, MapPin, Users } from 'lucide-react';
import { formatTime12h } from '../../services/batchService';
import { formatINR } from '../../utils/currency';
import { getFeePatternMeta } from '../../utils/feeCalculator';

/**
 * Visual invitation banner displayed inside both the Teacher Share Modal
 * and the Public Student Join Page, prominently featuring the Batch Code.
 */
export function BatchInvitePhotoCard({
  centreName = 'Your Teacher',
  batchName,
  batchCode,
  classLevel,
  stream,
  daysOfClasses = [],
  startTime,
  endTime,
  room,
  monthlyFee,
  feePattern = 'monthly',
  seatsRemaining = null,
  isFull = false,
  compact = false,
}) {
  const feeMeta = getFeePatternMeta(feePattern);
  const timeRange = `${formatTime12h(startTime)} – ${formatTime12h(endTime)}`;

  return (
    <div
      className={`rounded-2xl overflow-hidden text-white relative bg-gradient-to-br from-slate-900 via-[#111214] to-emerald-950 border border-white/10 shadow-sm ${
        compact ? 'p-4 space-y-3' : 'p-5 sm:p-6 space-y-4'
      }`}
    >
      <div className="absolute -top-12 -right-12 w-40 h-40 rounded-full bg-emerald-400/15 blur-2xl pointer-events-none" />

      <div className="relative flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-bold tracking-wider uppercase text-emerald-200">
          Batch Invitation
        </span>
        <span className="text-xs font-semibold text-emerald-300 tabular-nums">
          {formatINR(monthlyFee)}
          <span className="font-normal text-stone-300">{feeMeta.shortSuffix}</span>
        </span>
      </div>

      <div className="relative space-y-1">
        <p className="text-xs text-stone-300 leading-snug">
          <strong className="text-white">{centreName}</strong> is inviting you to join
        </p>
        <h2
          className={`font-bold font-display text-white tracking-[-0.02em] leading-tight ${
            compact ? 'text-lg' : 'text-2xl'
          }`}
        >
          {batchName}
        </h2>
        <p className="text-[11px] text-stone-300">
          Class {classLevel}
          {stream ? ` · ${stream}` : ''}
        </p>
      </div>

      {/* Prominent Batch Code Photo Strip */}
      <div className="relative rounded-xl bg-white text-[#111214] px-4 py-3 flex items-center justify-between gap-3 shadow-xs">
        <div className="min-w-0">
          <p className="text-[10px] font-bold tracking-[0.14em] uppercase text-stone-500">
            Batch Code
          </p>
          <p
            className={`font-mono font-extrabold tracking-wide text-[#111214] truncate ${
              compact ? 'text-lg' : 'text-2xl'
            }`}
          >
            {String(batchCode || 'BATCH').toUpperCase()}
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-800 shrink-0">
          No Login Needed
        </span>
      </div>

      <div className="relative grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 text-[11px] text-stone-200">
        <p className="flex items-center gap-1.5 min-w-0">
          <CalendarClock className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
          <span className="truncate">{(daysOfClasses || []).join(', ') || 'Schedule TBD'}</span>
        </p>
        <p className="flex items-center gap-1.5 min-w-0">
          <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
          <span className="truncate">{timeRange}</span>
        </p>
        {room && (
          <p className="flex items-center gap-1.5 min-w-0">
            <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
            <span className="truncate">{room}</span>
          </p>
        )}
        {seatsRemaining !== null && (
          <p className="flex items-center gap-1.5 min-w-0">
            <Users className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {isFull ? 'Batch is currently full' : `${seatsRemaining} seat(s) open`}
            </span>
          </p>
        )}
      </div>
    </div>
  );
}
