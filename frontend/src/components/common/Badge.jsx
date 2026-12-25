const STYLES = {
  // Class levels
  '11th': {
    pill: 'bg-stone-100 text-stone-800 ring-stone-300/80',
    dot: 'bg-stone-600',
  },
  '12th': {
    pill: 'bg-[#111214]/[0.06] text-[#111214] ring-[#111214]/15',
    dot: 'bg-[#111214]',
  },
  // Student active state
  active: {
    pill: 'bg-emerald-50/90 text-emerald-800 ring-emerald-600/20',
    dot: 'bg-emerald-600',
  },
  inactive: {
    pill: 'bg-stone-100 text-stone-500 ring-stone-300/70',
    dot: 'bg-stone-400',
  },
  // Monthly dues status
  paid: {
    pill: 'bg-emerald-50/90 text-emerald-800 ring-emerald-600/20',
    dot: 'bg-emerald-600',
  },
  settled: {
    pill: 'bg-emerald-50/90 text-emerald-800 ring-emerald-600/20',
    dot: 'bg-emerald-600',
  },
  partial: {
    pill: 'bg-amber-50/90 text-amber-800 ring-amber-600/25',
    dot: 'bg-amber-500',
  },
  pending: {
    pill: 'bg-rose-50/90 text-rose-800 ring-rose-600/20',
    dot: 'bg-rose-600',
  },
  overdue: {
    pill: 'bg-rose-100/80 text-rose-900 ring-rose-600/25',
    dot: 'bg-rose-700',
  },
  // Payment ledger reconciliation statuses
  recorded: {
    pill: 'bg-stone-100 text-stone-700 ring-stone-300/80',
    dot: 'bg-stone-500',
  },
  needs_verification: {
    pill: 'bg-amber-50/90 text-amber-800 ring-amber-600/25',
    dot: 'bg-amber-500',
  },
  reconciled: {
    pill: 'bg-emerald-50/90 text-emerald-800 ring-emerald-600/20',
    dot: 'bg-emerald-600',
  },
  reversed: {
    pill: 'bg-rose-50/90 text-rose-800 ring-rose-600/20',
    dot: 'bg-rose-600',
  },
  rejected: {
    pill: 'bg-rose-50/90 text-rose-800 ring-rose-600/20',
    dot: 'bg-rose-600',
  },
  // Roles
  admin: {
    pill: 'bg-stone-100 text-[#111214] ring-stone-300/80',
    dot: 'bg-[#111214]',
  },
  teacher: {
    pill: 'bg-emerald-50/80 text-emerald-800 ring-emerald-600/20',
    dot: 'bg-emerald-600',
  },
  staff: {
    pill: 'bg-stone-100 text-stone-700 ring-stone-300/80',
    dot: 'bg-stone-500',
  },
  // Billing cycles / Fee patterns
  monthly: {
    pill: 'bg-stone-100 text-stone-700 ring-stone-300/80',
    dot: 'bg-stone-500',
  },
  quarterly: {
    pill: 'bg-sky-50/90 text-sky-800 ring-sky-600/20',
    dot: 'bg-sky-600',
  },
  half_yearly: {
    pill: 'bg-teal-50/90 text-teal-800 ring-teal-600/20',
    dot: 'bg-teal-600',
  },
  annual: {
    pill: 'bg-amber-50/90 text-amber-800 ring-amber-600/25',
    dot: 'bg-amber-600',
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
  const fallbackLabel =
    LABELS[variant] || (/^\d+(st|nd|rd|th)$/i.test(String(variant || '')) ? `Class ${variant}` : variant);

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium ring-1 ring-inset whitespace-nowrap leading-4 ${cfg.pill} ${className}`}
    >
      {showDot && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cfg.dot}`} aria-hidden="true" />}
      {children || fallbackLabel}
    </span>
  );
}
