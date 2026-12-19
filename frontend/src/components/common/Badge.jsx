const BADGE_STYLES = {
  paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  reconciled: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  recorded: 'bg-sky-50 text-sky-700 border-sky-200',
  needs_verification: 'bg-amber-50 text-amber-700 border-amber-200',
  needs_review: 'bg-amber-50 text-amber-700 border-amber-200',
  partial: 'bg-amber-50 text-amber-700 border-amber-200',
  unpaid: 'bg-red-50 text-red-700 border-red-200',
  reversed: 'bg-red-50 text-red-700 border-red-200',
  pending: 'bg-red-50 text-red-700 border-red-200',
  overdue: 'bg-red-50 text-red-700 border-red-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  inactive: 'bg-slate-100 text-slate-600 border-slate-200',
  '11th': 'bg-sky-50 text-sky-700 border-sky-200',
  '12th': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  admin: 'bg-slate-900 text-white border-slate-900',
  teacher: 'bg-slate-100 text-slate-700 border-slate-200',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
};

const LABELS = {
  paid: 'Paid',
  verified: 'Verified',
  reconciled: 'Reconciled',
  recorded: 'Recorded',
  needs_verification: 'Needs verification',
  needs_review: 'Needs Review',
  partial: 'Partial',
  unpaid: 'Unpaid',
  reversed: 'Reversed',
  pending: 'Pending',
  overdue: 'Overdue',
  rejected: 'Rejected',
  active: 'Active',
  inactive: 'Inactive',
  '11th': 'Class 11th',
  '12th': 'Class 12th',
  admin: 'Owner / Admin',
  teacher: 'Teacher',
};

export function Badge({ variant = 'neutral', children, className = '' }) {
  const style = BADGE_STYLES[variant] || BADGE_STYLES.neutral;
  const text = children ?? LABELS[variant] ?? variant;

  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${style} ${className}`}
    >
      {text}
    </span>
  );
}
