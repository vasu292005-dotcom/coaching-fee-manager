import { formatINR } from '../../utils/currency';
import { formatMonthKey } from '../../utils/date';
import { ACTIVE_SESSION_MONTHS, getStudentMonthFeeStatus } from '../../utils/feeCalculator';

const CELL_STYLES = {
  paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  partial: 'bg-amber-50 text-amber-700 border-amber-200',
  pending: 'bg-amber-50/60 text-amber-800 border-amber-200',
  overdue: 'bg-rose-50 text-rose-700 border-rose-200',
  not_applicable: 'bg-slate-50 text-slate-400 border-slate-200',
};

const CELL_TEXT = {
  paid: 'Paid',
  partial: 'Part',
  pending: 'Due',
  overdue: 'Late',
  not_applicable: '—',
};

export function MonthlyFeeMatrix({ students, batches, payments, dueDay, onSelectPendingCell }) {
  const batchMap = new Map(batches.map((b) => [b.id, b]));
  const activeStudents = students.filter((s) => s.status === 'active');

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="px-4 py-3 text-xs font-semibold text-slate-600 uppercase sticky left-0 bg-slate-50 z-10 min-w-[180px]">
                Student
              </th>
              {ACTIVE_SESSION_MONTHS.map((mKey) => (
                <th
                  key={mKey}
                  className="px-2.5 py-3 text-xs font-semibold text-slate-600 uppercase text-center whitespace-nowrap"
                >
                  {formatMonthKey(mKey).replace(' 2026', '')}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {activeStudents.map((student) => {
              const batch = batchMap.get(student.batchId);
              return (
                <tr key={student.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-2.5 sticky left-0 bg-white border-r border-slate-100">
                    <p className="text-sm font-medium text-slate-900 whitespace-nowrap">
                      {student.name}
                    </p>
                    <p className="text-[11px] text-slate-500 whitespace-nowrap">
                      {batch?.name}
                    </p>
                  </td>
                  {ACTIVE_SESSION_MONTHS.map((mKey) => {
                    const info = getStudentMonthFeeStatus(student, mKey, payments, dueDay);
                    const clickable = info.pending > 0;
                    return (
                      <td key={mKey} className="px-2 py-2 text-center">
                        <button
                          type="button"
                          disabled={!clickable}
                          onClick={
                            clickable
                              ? () =>
                                  onSelectPendingCell({
                                    studentId: student.id,
                                    monthKey: mKey,
                                    pending: info.pending,
                                  })
                              : undefined
                          }
                          title={
                            clickable
                              ? `Pending ${formatINR(info.pending)} — click to record payment`
                              : formatINR(info.paid)
                          }
                          className={`w-14 py-1 rounded-md border text-[11px] font-semibold ${
                            CELL_STYLES[info.status]
                          } ${clickable ? 'cursor-pointer hover:ring-2 hover:ring-indigo-300' : 'cursor-default'}`}
                        >
                          {CELL_TEXT[info.status]}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
