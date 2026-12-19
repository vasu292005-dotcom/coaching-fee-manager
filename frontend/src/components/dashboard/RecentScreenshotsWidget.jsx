import { ScanLine } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatINR } from '../../utils/currency';
import { Badge } from '../common/Badge';
import { Card, CardHeader } from '../common/Card';

export function RecentScreenshotsWidget({ screenshots, students }) {
  const studentMap = new Map(students.map((s) => [s.id, s]));
  const items = screenshots.slice(0, 4);

  return (
    <Card>
      <CardHeader
        title="Recent WhatsApp Screenshots"
        subtitle="AI-extracted UPI receipts"
        action={
          <Link
            to="/screenshots"
            className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
          >
            Open AI queue →
          </Link>
        }
      />

      {items.length === 0 ? (
        <div className="py-8 text-center text-sm text-slate-500">No screenshots uploaded yet.</div>
      ) : (
        <div className="space-y-2.5">
          {items.map((scr) => {
            const student = studentMap.get(scr.extracted?.matchedStudentId);
            return (
              <div
                key={scr.id}
                className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-slate-200/80 hover:bg-slate-50"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                    <ScanLine className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {student?.name || scr.extracted?.payerName}
                    </p>
                    <p className="text-xs text-slate-500 truncate tabular-nums">
                      UTR {scr.extracted?.utr} · {Math.round((scr.confidence || 0.9) * 100)}% AI match
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-sm font-semibold text-slate-900 tabular-nums">
                    {formatINR(scr.extracted?.amount)}
                  </span>
                  <Badge variant={scr.status} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
