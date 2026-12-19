import { Clock, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../common/Badge';
import { Card, CardHeader } from '../common/Card';

export function TodayScheduleWidget({ todayName, slots, batches, users }) {
  const batchMap = new Map(batches.map((b) => [b.id, b]));
  const userMap = new Map(users.map((u) => [u.id, u]));

  return (
    <Card>
      <CardHeader
        title={`Today's Classes (${todayName})`}
        subtitle={`${slots.length} scheduled session${slots.length === 1 ? '' : 's'}`}
        action={
          <Link to="/schedule" className="text-xs font-medium text-indigo-600 hover:text-indigo-700">
            Full timetable →
          </Link>
        }
      />

      {slots.length === 0 ? (
        <div className="py-8 text-center text-sm text-slate-500">
          No classes scheduled for {todayName}.
        </div>
      ) : (
        <div className="space-y-3">
          {slots.map((slot) => {
            const batch = batchMap.get(slot.batchId);
            const teacher = userMap.get(slot.teacherId);
            return (
              <div
                key={slot.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200/80"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-slate-900">{slot.subject}</span>
                    {batch && <Badge variant={batch.classLevel}>{batch.name}</Badge>}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    {slot.topicFocus} · {teacher?.name || 'Faculty'}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-600 shrink-0 tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-indigo-500" />
                    {slot.startTime}–{slot.endTime}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    {slot.room}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
