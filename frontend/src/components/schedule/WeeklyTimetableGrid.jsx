import { Clock, MapPin, Trash2 } from 'lucide-react';
import { DAYS_OF_WEEK, getTodayWeekday } from '../../utils/date';
import { Badge } from '../common/Badge';

export function WeeklyTimetableGrid({ slots, batches, users, canManage, onDeleteSlot }) {
  const batchMap = new Map(batches.map((b) => [b.id, b]));
  const userMap = new Map(users.map((u) => [u.id, u]));
  const today = getTodayWeekday();

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
      {DAYS_OF_WEEK.map((day) => {
        const daySlots = slots
          .filter((s) => s.day === day)
          .sort((a, b) => a.startTime.localeCompare(b.startTime));
        const isToday = day === today;

        return (
          <div
            key={day}
            className={`rounded-xl border bg-white shadow-xs flex flex-col overflow-hidden ${
              isToday ? 'border-indigo-400 ring-1 ring-indigo-200' : 'border-slate-200'
            }`}
          >
            <div
              className={`px-4 py-3 border-b flex items-center justify-between ${
                isToday ? 'bg-indigo-50/70 border-indigo-200' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <span className="text-sm font-semibold text-slate-900">{day}</span>
              {isToday ? (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-600 text-white">
                  Today
                </span>
              ) : (
                <span className="text-xs text-slate-500 tabular-nums">{daySlots.length}</span>
              )}
            </div>

            <div className="p-3 space-y-2.5 flex-1">
              {daySlots.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">No classes</p>
              ) : (
                daySlots.map((slot) => {
                  const batch = batchMap.get(slot.batchId);
                  const teacher = userMap.get(slot.teacherId);
                  return (
                    <div
                      key={slot.id}
                      className="p-3 rounded-lg border border-slate-200 bg-slate-50/60 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{slot.subject}</p>
                          {batch && (
                            <Badge variant={batch.classLevel} className="mt-1">
                              {batch.name}
                            </Badge>
                          )}
                        </div>
                        {canManage && (
                          <button
                            type="button"
                            onClick={() => onDeleteSlot(slot.id)}
                            aria-label="Remove schedule slot"
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <p className="text-xs text-slate-600">{slot.topicFocus}</p>

                      <div className="pt-1 text-[11px] text-slate-500 space-y-0.5 tabular-nums">
                        <p className="flex items-center gap-1.5">
                          <Clock className="w-3 h-3 text-indigo-500" />
                          {slot.startTime} – {slot.endTime}
                        </p>
                        <p className="flex items-center gap-1.5">
                          <MapPin className="w-3 h-3 text-slate-400" />
                          {slot.room} · {teacher?.name || 'Faculty'}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
