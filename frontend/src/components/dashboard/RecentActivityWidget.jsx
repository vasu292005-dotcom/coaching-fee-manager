import { BellRing, CheckCircle2, Clock, ScanLine } from 'lucide-react';
import { Card, CardHeader } from '../common/Card';

const ACTIVITY_STYLES = {
  payment_verified: {
    icon: CheckCircle2,
    dot: 'bg-emerald-600 ring-emerald-100',
    tag: 'text-emerald-700',
  },
  screenshot_ai: {
    icon: ScanLine,
    dot: 'bg-[#111214] ring-stone-200',
    tag: 'text-[#111214]',
  },
  reminder_sent: {
    icon: BellRing,
    dot: 'bg-rose-600 ring-rose-100',
    tag: 'text-rose-700',
  },
  payment_partial: {
    icon: Clock,
    dot: 'bg-amber-500 ring-amber-100',
    tag: 'text-amber-700',
  },
};

export function RecentActivityWidget({ activities }) {
  return (
    <Card>
      <CardHeader
        title="Activity Log"
        subtitle="Chronological ledger updates, WhatsApp receipt extractions, and reminders"
      />

      {activities.length === 0 ? (
        <p className="text-xs text-stone-500 py-8 text-center">No recent activity recorded.</p>
      ) : (
        <div className="relative pl-5 space-y-5 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-[#e6e5e0]">
          {activities.map((item) => {
            const cfg = ACTIVITY_STYLES[item.type] || ACTIVITY_STYLES.payment_verified;
            const Icon = cfg.icon;

            return (
              <div key={item.id} className="relative flex items-start justify-between gap-4">
                <span
                  className={`absolute -left-5 top-1 w-3.5 h-3.5 rounded-full ring-4 flex items-center justify-center ${cfg.dot}`}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${cfg.tag}`} />
                    <p className="text-[13px] font-semibold text-[#111214]">{item.title}</p>
                  </div>
                  <p className="text-xs text-stone-500 mt-0.5 leading-relaxed">{item.detail}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[11px] font-mono text-stone-600">{item.timestamp}</p>
                  <p className="text-[11px] text-stone-600 mt-0.5">{item.actor}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
