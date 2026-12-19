import { BellRing, CheckCircle2, Clock, ScanLine } from 'lucide-react';
import { Card, CardHeader } from '../common/Card';

const ACTIVITY_STYLES = {
  payment_verified: {
    icon: CheckCircle2,
    badge: 'bg-emerald-100 text-emerald-700',
  },
  screenshot_ai: {
    icon: ScanLine,
    badge: 'bg-slate-200 text-slate-800',
  },
  reminder_sent: {
    icon: BellRing,
    badge: 'bg-red-100 text-red-700',
  },
  payment_partial: {
    icon: Clock,
    badge: 'bg-amber-100 text-amber-700',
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
        <p className="text-xs text-slate-500 py-6 text-center">No recent activity recorded.</p>
      ) : (
        <div className="divide-y divide-slate-200/70">
          {activities.map((item) => {
            const cfg = ACTIVITY_STYLES[item.type] || ACTIVITY_STYLES.payment_verified;
            const Icon = cfg.icon;

            return (
              <div key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-start gap-3">
                <div className={`p-2 rounded-lg shrink-0 mt-0.5 ${cfg.badge}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-900">{item.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{item.detail}</p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {item.timestamp} · {item.actor}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
