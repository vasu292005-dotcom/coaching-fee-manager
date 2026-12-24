import { Calendar, Clock, Edit2, MapPin, Trash2, Users } from 'lucide-react';
import { formatTime12h } from '../../services/batchService';
import { formatINR } from '../../utils/currency';
import { getFeePatternMeta } from '../../utils/feeCalculator';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { Card } from '../common/Card';

export function BatchCard({
  batch,
  assignedStudentsCount,
  activeStudentsCount,
  leadTeacherName,
  canManage = true,
  onViewStudents,
  onEdit,
  onDelete,
}) {
  const fillPct =
    batch.capacity > 0 ? Math.min(100, Math.round((assignedStudentsCount / batch.capacity) * 100)) : 0;
  const canDelete = assignedStudentsCount === 0;
  const daysText = (batch.daysOfClasses || []).join(', ') || 'Schedule TBD';
  const timeRange = `${formatTime12h(batch.startTime)} – ${formatTime12h(batch.endTime)}`;

  return (
    <Card interactive className="flex flex-col justify-between gap-4">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-900 text-white tracking-wide">
                {batch.batchCode || batch.id.toUpperCase()}
              </span>
              <Badge variant={batch.classLevel} />
            </div>
            <h3 className="text-base font-bold font-display text-slate-900 mt-2.5 truncate">
              {batch.name}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">{batch.stream}</p>
          </div>

          {canManage && (
            <div className="flex items-center gap-1 shrink-0">
              <Button variant="ghost" size="sm" onClick={() => onEdit(batch)} title="Edit batch">
                <Edit2 className="w-3.5 h-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={!canDelete}
                onClick={() => onDelete(batch)}
                title={
                  canDelete
                    ? 'Delete empty batch'
                    : `Cannot delete: ${assignedStudentsCount} student(s) assigned`
                }
                className={canDelete ? 'text-rose-600 hover:bg-rose-50 hover:text-rose-700' : ''}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          )}
        </div>

        <div className="mt-4 space-y-2 text-xs text-slate-600">
          <p className="flex items-start gap-2">
            <Calendar className="w-3.5 h-3.5 text-indigo-500 shrink-0 mt-0.5" />
            <span className="font-medium text-slate-800">{daysText}</span>
          </p>
          <p className="flex items-center gap-2 tabular-nums">
            <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>{timeRange}</span>
          </p>
          <p className="flex items-center gap-2">
            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">
              {batch.room} · {leadTeacherName}
            </span>
          </p>
        </div>
      </div>

      <div className="pt-3.5 border-t border-slate-100 space-y-3">
        <div className="flex items-center justify-between text-xs gap-2">
          <span className="inline-flex items-center gap-1.5 text-slate-600">
            <Users className="w-3.5 h-3.5 text-slate-500" />
            <span className="font-semibold text-slate-900 tabular-nums">
              {assignedStudentsCount}
            </span>
            <span className="text-slate-500">
              assigned ({activeStudentsCount} active) / {batch.capacity}
            </span>
          </span>
          <span className="font-bold text-emerald-700 tabular-nums shrink-0">
            {formatINR(batch.monthlyFee)}
            {getFeePatternMeta(batch.feePattern).shortSuffix}
          </span>
        </div>

        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              fillPct >= 90 ? 'bg-amber-500' : 'bg-indigo-600'
            }`}
            style={{ width: `${fillPct}%` }}
          />
        </div>

        <div className="pt-0.5">
          <Button
            variant="secondary"
            size="sm"
            className="w-full"
            onClick={() => onViewStudents(batch)}
          >
            <Users className="w-3.5 h-3.5" />
            View &amp; Manage Students ({assignedStudentsCount})
          </Button>
        </div>
      </div>
    </Card>
  );
}
