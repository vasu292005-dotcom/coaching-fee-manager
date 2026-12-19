import { Link } from 'react-router-dom';
import { formatINR } from '../../utils/currency';
import { formatMonthKey } from '../../utils/date';
import { Badge } from '../common/Badge';
import { Card, CardHeader } from '../common/Card';

export function PendingDuesWidget({ dues }) {
  const topDues = dues.slice(0, 5);

  return (
    <Card>
      <CardHeader
        title="Priority Pending Dues"
        subtitle="Oldest & highest unpaid monthly balances"
        action={
          <Link to="/fees" className="text-xs font-medium text-indigo-600 hover:text-indigo-700">
            Manage all →
          </Link>
        }
      />

      {topDues.length === 0 ? (
        <div className="py-8 text-center text-sm text-emerald-700 font-medium">
          All monthly fees are cleared!
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {topDues.map((due) => (
            <div key={due.id} className="py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900 truncate">{due.studentName}</p>
                <p className="text-xs text-slate-500 truncate">
                  {due.batchName} · {formatMonthKey(due.monthKey)}
                  {due.overdueDays > 0 ? ` · ${due.overdueDays}d overdue` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-sm font-semibold text-slate-900 tabular-nums">
                  {formatINR(due.pending)}
                </span>
                <Badge variant={due.status} />
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
