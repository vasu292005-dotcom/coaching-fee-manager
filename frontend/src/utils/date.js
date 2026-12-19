export const ACADEMIC_MONTHS = [
  { key: '2026-04', label: 'Apr 2026', short: 'Apr' },
  { key: '2026-05', label: 'May 2026', short: 'May' },
  { key: '2026-06', label: 'Jun 2026', short: 'Jun' },
  { key: '2026-07', label: 'Jul 2026', short: 'Jul' },
  { key: '2026-08', label: 'Aug 2026', short: 'Aug' },
  { key: '2026-09', label: 'Sep 2026', short: 'Sep' },
  { key: '2026-10', label: 'Oct 2026', short: 'Oct' },
  { key: '2026-11', label: 'Nov 2026', short: 'Nov' },
  { key: '2026-12', label: 'Dec 2026', short: 'Dec' },
  { key: '2027-01', label: 'Jan 2027', short: 'Jan' },
  { key: '2027-02', label: 'Feb 2027', short: 'Feb' },
  { key: '2027-03', label: 'Mar 2027', short: 'Mar' },
];

export const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/**
 * Format an ISO date string (YYYY-MM-DD) into readable DD MMM YYYY.
 */
export function formatDate(isoDate) {
  if (!isoDate) return '—';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Convert month key (YYYY-MM) to human label (e.g. Dec 2026).
 */
export function formatMonthKey(monthKey) {
  const found = ACADEMIC_MONTHS.find((m) => m.key === monthKey);
  if (found) return found.label;
  if (!monthKey) return '—';
  const [y, m] = monthKey.split('-');
  const d = new Date(Number(y), Number(m) - 1, 1);
  return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

/**
 * Return current weekday name (e.g., "Saturday").
 */
export function getTodayWeekday() {
  return new Date().toLocaleDateString('en-US', { weekday: 'long' });
}

/**
 * Compute days elapsed after the monthly due day (e.g., 10th of the month).
 */
export function getOverdueDays(monthKey, dueDay = 10, referenceDate = new Date('2026-12-12')) {
  if (!monthKey) return 0;
  const [year, month] = monthKey.split('-').map(Number);
  const dueDate = new Date(year, month - 1, dueDay);
  const diffMs = referenceDate.getTime() - dueDate.getTime();
  return diffMs > 0 ? Math.floor(diffMs / (1000 * 60 * 60 * 24)) : 0;
}
