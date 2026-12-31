import { Clock, Edit2, MapPin, Share2, Trash2, Users } from 'lucide-react';
import { formatTime12h } from '../../services/batchService';
import { formatINR } from '../../utils/currency';
import { getFeePatternMeta } from '../../utils/feeCalculator';
import { AvatarFanout } from '../common/AvatarFanout';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { Card } from '../common/Card';

const WEEK_DAYS = [
  { key: 'Monday', short: 'M' },
  { key: 'Tuesday', short: 'T' },
  { key: 'Wednesday', short: 'W' },
  { key: 'Thursday', short: 'T' },
  { key: 'Friday', short: 'F' },
  { key: 'Saturday', short: 'S' },
  { key: 'Sunday', short: 'S' },
];

export function BatchCard({
  batch,
  assignedStudents = [],
  assignedStudentsCount,
  activeStudentsCount,
  leadTeacherName,
  canManage = true,
  onViewStudents,
  onShareInvite,
  onEdit,
  onDelete,
}) {
  const fillPct =
    batch.capacity > 0 ? Math.min(100, Math.round((assignedStudentsCount / batch.capacity) * 100)) : 0;
  const canDelete = assignedStudentsCount === 0;
  const activeDays = new Set((batch.daysOfClasses || []).map((d) => d.toLowerCase()));
  const timeRange = `${formatTime12h(batch.startTime)} – ${formatTime12h(batch.endTime)}`;

  const handleCardKeyDown = (e) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onViewStudents(batch);
    }
  };

  return (
    <Card
      interactive
      role="button"
      tabIndex={0}
      aria-label={`Open ${batch.name} (${batch.batchCode || batch.id.toUpperCase()})`}
      onClick={() => onViewStudents(batch)}
      onKeyDown={handleCardKeyDown}
      className="flex flex-col justify-between gap-4 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111214]"
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onShareInvite?.(batch);
                }}
                title="Share batch invite card with code"
                className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#111214] text-white tracking-wide hover:bg-emerald-700 transition-colors cursor-pointer"
              >
                {batch.batchCode || batch.id.toUpperCase()}
              </button>
              <Badge variant={batch.classLevel} showDot={false} />
            </div>
            <h3 className="text-base font-bold font-display text-[#111214] mt-2.5 truncate">
              {batch.name}
            </h3>
            <p className="text-xs text-stone-500 mt-0.5">{batch.stream}</p>
          </div>

          {canManage && (
            <div
              className="flex items-center gap-1 shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              <Button
                variant="ghost"
                size="xs"
                onClick={() => onEdit(batch)}
                title="Edit batch"
                aria-label={`Edit ${batch.name}`}
              >
                <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="xs"
                onClick={() => onDelete(batch)}
                aria-label={
                  canDelete
                    ? `Delete ${batch.name}`
                    : `Cannot delete ${batch.name}: ${assignedStudentsCount} student(s) assigned`
                }
                title={
                  canDelete
                    ? 'Delete empty batch'
                    : `Cannot delete: ${assignedStudentsCount} student(s) assigned`
                }
                className={
                  canDelete
                    ? 'text-rose-700 hover:bg-rose-50 hover:text-rose-800'
                    : 'text-stone-400 hover:bg-amber-50 hover:text-amber-700'
                }
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </Button>
            </div>
          )}
        </div>

        {/* 7-Day Visual Schedule Strip */}
        <div className="mt-4">
          <div className="grid grid-cols-7 gap-1">
            {WEEK_DAYS.map((day) => {
              const isOn = activeDays.has(day.key.toLowerCase());
              return (
                <div
                  key={day.key}
                  title={day.key}
                  className={`h-7 rounded-md text-[11px] font-mono font-semibold flex items-center justify-center transition-colors ${
                    isOn
                      ? 'bg-[#111214] text-white'
                      : 'bg-[#f4f4f1] text-stone-600 border border-[#ecebe6]'
                  }`}
                >
                  {day.short}
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-3.5 space-y-1.5 text-xs text-stone-600">
          <p className="flex items-center gap-2 tabular-nums">
            <Clock className="w-3.5 h-3.5 text-stone-400 shrink-0" />
            <span className="font-medium text-[#111214]">{timeRange}</span>
          </p>
          <p className="flex items-center gap-2">
            <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0" />
            <span className="truncate">
              {batch.room} · {leadTeacherName}
            </span>
          </p>
        </div>
      </div>

      <div className="pt-3.5 border-t border-[#f1f0ec] space-y-3">
        <div className="flex items-center justify-between text-xs gap-2">
          <span className="inline-flex items-center gap-1.5 text-stone-600">
            <Users className="w-3.5 h-3.5 text-stone-400" />
            <span className="font-semibold text-[#111214] tabular-nums">
              {assignedStudentsCount}
            </span>
            <span className="text-stone-500">
              ({activeStudentsCount} active) / {batch.capacity} seats
            </span>
          </span>
          <span className="font-bold text-emerald-800 tabular-nums shrink-0">
            {formatINR(batch.monthlyFee)}
            <span className="font-normal text-stone-500">
              {getFeePatternMeta(batch.feePattern).shortSuffix}
            </span>
          </span>
        </div>

        <div className="w-full h-1.5 bg-[#ecebe6] rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              fillPct >= 90 ? 'bg-amber-600' : 'bg-[#111214]'
            }`}
            style={{ width: `${fillPct}%` }}
          />
        </div>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <AvatarFanout
            people={assignedStudents}
            maxVisible={4}
            emptyLabel="Empty batch — ready for enrollment"
            onClick={() => onViewStudents(batch)}
          />
          {assignedStudentsCount > 0 && (
            <span className="text-[10px] font-mono text-stone-500">hover to fan out</span>
          )}
        </div>

        <div
          className="grid grid-cols-1 sm:grid-cols-2 gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            variant="secondary"
            size="sm"
            className="w-full"
            onClick={() => onViewStudents(batch)}
          >
            Students ({assignedStudentsCount})
          </Button>
          {canManage && onShareInvite && (
            <Button
              variant="ghost"
              size="sm"
              className="w-full border border-[#e2e1dc] bg-emerald-50/60 text-emerald-900 hover:bg-emerald-50"
              onClick={() => onShareInvite(batch)}
            >
              <Share2 className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              Share Link
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
