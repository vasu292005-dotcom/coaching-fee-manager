import { BellRing, CheckCircle2, Clock, ScanLine } from 'lucide-react';
import { Card, CardHeader } from '../common/Card';

const ACTIVITY_STYLES = {
  payment_verified: {
    icon: CheckCircle2,
    badge: 'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-500/20',
  },
  screenshot_ai: {
    icon: ScanLine,
    badge: 'bg-indigo-50 text-indigo-600 ring-1 ring-indigo-500/20',
  },
  reminder_sent: {
    icon: BellRing,
    badge: 'bg-rose-50 text-rose-600 ring-1 ring-rose-500/20',
  },
  payment_partial: {
    icon: Clock,
    badge: 'bg-amber-50 text-amber-600 ring-1 ring-amber-500/20',
  },
};

export function RecentActivityWidget({ activities }) {
  return (
    <Card>
      <CardHeader
        title="Recent Activity"
        subtitle="Latest collections, WhatsApp AI receipts, and reminders"
      />

      {activities.length === 0 ? (
        <p className="text-xs text-slate-500 py-8 text-center">No recent activity recorded.</p>
      ) : (
        <div className="divide-y divide-slate-100">
          {activities.map((item) => {
            const cfg = ACTIVITY_STYLES[item.type] || ACTIVITY_STYLES.payment_verified;
            const Icon = cfg.icon;

            return (
              <div
                key={item.id}
                className="py-3.5 first:pt-0 last:pb-0 flex items-start gap-3.5 group"
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${cfg.badge}`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                    <p className="text-[13px] font-semibold text-slate-900 truncate">
                      {item.title}
                    </p>
                    <span className="text-[11px] text-slate-400 shrink-0">
                      {item.timestamp}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{item.detail}</p>
                  <p className="text-[11px] text-slate-400 mt-1">Recorded by {item.actor}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
