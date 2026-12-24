const STYLES = {
  // Class levels
  '11th': {
    pill: 'bg-sky-50 text-sky-700 ring-sky-600/20',
    dot: 'bg-sky-500',
  },
  '12th': {
    pill: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
    dot: 'bg-indigo-500',
  },
  // Student active state
  active: {
    pill: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    dot: 'bg-emerald-500',
  },
  inactive: {
    pill: 'bg-slate-100 text-slate-600 ring-slate-500/20',
    dot: 'bg-slate-400',
  },
  // Monthly dues status
  paid: {
    pill: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    dot: 'bg-emerald-500',
  },
  settled: {
    pill: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    dot: 'bg-emerald-500',
  },
  partial: {
    pill: 'bg-amber-50 text-amber-800 ring-amber-600/20',
    dot: 'bg-amber-500',
  },
  pending: {
    pill: 'bg-rose-50 text-rose-700 ring-rose-600/20',
    dot: 'bg-rose-500',
  },
  overdue: {
    pill: 'bg-red-50 text-red-700 ring-red-600/20',
    dot: 'bg-red-500',
  },
  // Payment ledger reconciliation statuses
  recorded: {
    pill: 'bg-slate-100 text-slate-700 ring-slate-500/20',
    dot: 'bg-slate-500',
  },
  needs_verification: {
    pill: 'bg-amber-50 text-amber-800 ring-amber-600/20',
    dot: 'bg-amber-500',
  },
  reconciled: {
    pill: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    dot: 'bg-emerald-500',
  },
  reversed: {
    pill: 'bg-rose-50 text-rose-700 ring-rose-600/20',
    dot: 'bg-rose-500',
  },
  rejected: {
    pill: 'bg-rose-50 text-rose-700 ring-rose-600/20',
    dot: 'bg-rose-500',
  },
  // Roles
  admin: {
    pill: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
    dot: 'bg-indigo-500',
  },
  teacher: {
    pill: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
    dot: 'bg-indigo-500',
  },
  staff: {
    pill: 'bg-slate-100 text-slate-700 ring-slate-500/20',
    dot: 'bg-slate-500',
  },
  // Billing cycles / Fee patterns
  monthly: {
    pill: 'bg-slate-100 text-slate-700 ring-slate-500/20',
    dot: 'bg-slate-500',
  },
  quarterly: {
    pill: 'bg-violet-50 text-violet-700 ring-violet-600/20',
    dot: 'bg-violet-500',
  },
  half_yearly: {
    pill: 'bg-cyan-50 text-cyan-700 ring-cyan-600/20',
    dot: 'bg-cyan-500',
  },
  annual: {
    pill: 'bg-amber-50 text-amber-800 ring-amber-600/20',
    dot: 'bg-amber-500',
  },
};

const LABELS = {
  '11th': 'Class 11th',
  '12th': 'Class 12th',
  active: 'Active',
  inactive: 'Inactive',
  paid: 'Paid',
  settled: 'Settled',
  partial: 'Partial',
  pending: 'Pending',
  overdue: 'Overdue',
  recorded: 'Recorded',
  needs_verification: 'Needs verification',
  reconciled: 'Reconciled',
  reversed: 'Reversed',
  rejected: 'Rejected',
  admin: 'Admin',
  teacher: 'Teacher',
  staff: 'Staff',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  half_yearly: 'Half-Yearly',
  annual: 'Annual',
};

export function Badge({ variant = 'recorded', children, className = '', showDot = true }) {
  const cfg = STYLES[variant] || STYLES.recorded;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium ring-1 ring-inset whitespace-nowrap leading-4 ${cfg.pill} ${className}`}
    >
      {showDot && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cfg.dot}`} aria-hidden="true" />}
      {children || LABELS[variant] || variant}
    </span>
  );
}
