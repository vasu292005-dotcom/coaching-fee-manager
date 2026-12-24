import { AlertTriangle, Calendar, RotateCcw, Wand2 } from 'lucide-react';
import { formatINR } from '../../utils/currency';
import { formatMonthKey } from '../../utils/date';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { Card, CardHeader } from '../common/Card';
import { EmptyState } from '../common/EmptyState';

export function FeeAllocationSection({
  student,
  outstandingMonths,
  paymentAmount,
  allocationsMap,
  onChangeAllocation,
  onAutoAllocate,
  onClearAllocations,
}) {
  if (!student) {
    return (
      <Card>
        <CardHeader
          title="4. Fee Allocation"
          subtitle="Select a registered student above to allocate this payment across outstanding months"
        />
        <EmptyState
          icon={Calendar}
          title="No student selected"
          description="Choose a student in Section 3 to inspect their outstanding fee months."
        />
      </Card>
    );
  }

  const totalDueAllMonths = outstandingMonths.reduce((sum, m) => sum + m.pending, 0);
  const totalAllocated = outstandingMonths.reduce(
    (sum, m) => sum + Math.max(0, Number(allocationsMap[m.monthKey] || 0)),
    0,
  );
  const numericPayment = Math.max(0, Number(paymentAmount) || 0);
  const remainingPaymentAmount = numericPayment - totalAllocated;

  const hasOverMonthDue = outstandingMonths.some(
    (m) => Number(allocationsMap[m.monthKey] || 0) > m.pending,
  );
  const isOverPaymentAmount = totalAllocated > numericPayment;

  return (
    <Card>
      <CardHeader
        title="4. Fee Allocation (Partial &amp; Multi-Month)"
        subtitle={`Allocate ${formatINR(numericPayment)} across ${student.name}'s outstanding months`}
        action={
          outstandingMonths.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="secondary" onClick={onAutoAllocate}>
                <Wand2 className="w-3.5 h-3.5" />
                Auto-Allocate
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={onClearAllocations}>
                <RotateCcw className="w-3.5 h-3.5" />
                Clear
              </Button>
            </div>
          )
        }
      />

      {outstandingMonths.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="No outstanding fee months"
          description={`${student.name} has cleared all monthly fees across Apr–Dec 2026.`}
        />
      ) : (
        <div className="space-y-4">
          {/* Totals Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-xl bg-white border border-slate-200">
              <p className="text-[11px] text-slate-500">Payment Amount</p>
              <p className="text-base font-bold text-slate-900 tabular-nums mt-0.5">
                {formatINR(numericPayment)}
              </p>
              <p className="text-[11px] text-slate-400 tabular-nums">
                Total Outstanding: {formatINR(totalDueAllMonths)}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
              <p className="text-[11px] text-emerald-700">Total Allocated</p>
              <p className="text-base font-bold text-emerald-700 tabular-nums mt-0.5">
                {formatINR(totalAllocated)}
              </p>
              <p className="text-[11px] text-emerald-700/80">
                Across {outstandingMonths.filter((m) => Number(allocationsMap[m.monthKey] || 0) > 0).length} month(s)
              </p>
            </div>

            <div
              className={`p-3 rounded-xl border ${
                remainingPaymentAmount < 0
                  ? 'bg-red-50 border-red-200'
                  : remainingPaymentAmount === 0
                    ? 'bg-emerald-50 border-emerald-200'
                    : 'bg-amber-50 border-amber-200'
              }`}
            >
              <p
                className={`text-[11px] ${
                  remainingPaymentAmount < 0
                    ? 'text-red-700'
                    : remainingPaymentAmount === 0
                      ? 'text-emerald-700'
                      : 'text-amber-800'
                }`}
              >
                Remaining Payment Amount
              </p>
              <p
                className={`text-base font-bold tabular-nums mt-0.5 ${
                  remainingPaymentAmount < 0
                    ? 'text-red-700'
                    : remainingPaymentAmount === 0
                      ? 'text-emerald-700'
                      : 'text-amber-900'
                }`}
              >
                {formatINR(remainingPaymentAmount)}
              </p>
              <p className="text-[11px] text-slate-600">
                {remainingPaymentAmount === 0
                  ? 'Fully allocated'
                  : remainingPaymentAmount < 0
                    ? 'Exceeds payment amount!'
                    : 'Unallocated remainder'}
              </p>
            </div>
          </div>

          {/* Validation Alerts */}
          {(hasOverMonthDue || isOverPaymentAmount) && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>
                {isOverPaymentAmount
                  ? `Total allocated (${formatINR(totalAllocated)}) cannot exceed the payment amount (${formatINR(numericPayment)}). `
                  : ''}
                {hasOverMonthDue
                  ? 'One or more month allocations exceed that month’s outstanding balance.'
                  : ''}
              </span>
            </div>
          )}

          {/* Outstanding Months Allocation Table */}
          <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
            {outstandingMonths.map((item) => {
              const allocatedVal = Number(allocationsMap[item.monthKey] || 0);
              const exceedsDue = allocatedVal > item.pending;
              const remainingForRow = Math.max(0, item.pending - allocatedVal);
              const canFill = Math.max(
                0,
                Math.min(item.pending, allocatedVal + Math.max(0, remainingPaymentAmount)),
              );

              return (
                <div
                  key={item.monthKey}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-slate-900">
                        {formatMonthKey(item.monthKey)}
                      </span>
                      <Badge variant={item.status} />
                      {item.paid > 0 && (
                        <span className="text-[11px] text-slate-500 tabular-nums">
                          (Previously paid {formatINR(item.paid)})
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 mt-1 tabular-nums">
                      Amount Due: <strong className="text-red-600">{formatINR(item.pending)}</strong>{' '}
                      · Remaining After:{' '}
                      <strong className="text-slate-900">{formatINR(remainingForRow)}</strong>
                    </p>
                    {exceedsDue && (
                      <p className="text-[11px] text-red-600 mt-0.5">
                        Allocated amount cannot exceed {formatINR(item.pending)}.
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="w-32">
                      <label className="sr-only" htmlFor={`alloc-${item.monthKey}`}>
                        Allocated amount for {formatMonthKey(item.monthKey)}
                      </label>
                      <input
                        id={`alloc-${item.monthKey}`}
                        type="number"
                        min="0"
                        max={item.pending}
                        value={allocationsMap[item.monthKey] ?? ''}
                        placeholder="0"
                        onChange={(e) => onChangeAllocation(item.monthKey, e.target.value)}
                        className={`w-full h-9 px-3 text-sm rounded-lg border tabular-nums transition-all focus:outline-none focus:ring-3 ${
                          exceedsDue
                            ? 'border-rose-400 bg-rose-50 focus:border-rose-600 focus:ring-rose-500/15'
                            : 'border-[#e2e1dc] bg-[#fafaf8] focus:bg-white focus:border-[#111214] focus:ring-[#111214]/8'
                        }`}
                      />
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={canFill <= allocatedVal}
                      onClick={() => onChangeAllocation(item.monthKey, String(canFill))}
                    >
                      Fill
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Card>
  );
}
