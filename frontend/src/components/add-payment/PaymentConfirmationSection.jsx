import { AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import { formatINR } from '../../utils/currency';
import { formatDate, formatMonthKey } from '../../utils/date';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { Card, CardHeader } from '../common/Card';

export function PaymentConfirmationSection({
  student,
  batch,
  extracted,
  outstandingMonths,
  allocationsMap,
  isDuplicateTxn,
  duplicateScreenshotMatch = null,
  canRecordPayments = true,
  isSubmitting = false,
  confirmError = '',
  onConfirm,
}) {
  const paymentAmount = Math.max(0, Number(extracted.amount) || 0);

  const allocationBreakdown = outstandingMonths
    .map((m) => ({
      monthKey: m.monthKey,
      amountDueBefore: m.pending,
      allocatedAmount: Math.max(0, Number(allocationsMap[m.monthKey] || 0)),
    }))
    .filter((a) => a.allocatedAmount > 0);

  const totalAllocated = allocationBreakdown.reduce((sum, a) => sum + a.allocatedAmount, 0);
  const exceedsDue = allocationBreakdown.some((a) => a.allocatedAmount > a.amountDueBefore);

  const validationErrors = [];
  if (!student) validationErrors.push('Select a registered student in Section 3.');
  if (paymentAmount <= 0) validationErrors.push('Enter a valid payment amount greater than ₹0.');
  if (extracted.paymentMethod !== 'Cash' && !extracted.transactionId?.trim()) {
    validationErrors.push('Transaction ID is required for UPI / Bank Transfer payments.');
  }
  if (!extracted.transactionDate?.trim()) validationErrors.push('Transaction date is required.');
  if (!extracted.senderName?.trim()) validationErrors.push('Sender name is required.');
  if (allocationBreakdown.length === 0) {
    validationErrors.push('Allocate at least one fee month in Section 4.');
  }
  if (exceedsDue) {
    validationErrors.push('Allocation for a month cannot exceed its outstanding due.');
  }
  if (totalAllocated > paymentAmount) {
    validationErrors.push('Total allocated amount cannot exceed the payment amount.');
  } else if (paymentAmount > 0 && totalAllocated !== paymentAmount) {
    validationErrors.push(
      `Allocate the full payment amount (${formatINR(paymentAmount - totalAllocated)} remaining unallocated).`,
    );
  }
  if (isDuplicateTxn) {
    validationErrors.push(
      'Duplicate Transaction ID rejected: this UTR / reference already exists on a non-reversed payment.',
    );
  }
  if (duplicateScreenshotMatch) {
    validationErrors.push(
      `Duplicate screenshot rejected (${duplicateScreenshotMatch.similarityPct}% match): already submitted on ${duplicateScreenshotMatch.paymentId} (${duplicateScreenshotMatch.studentName}).`,
    );
  }

  const canConfirm = canRecordPayments && !isSubmitting && validationErrors.length === 0;

  return (
    <Card variant="elevated" className="border-slate-200/90">
      <CardHeader
        title="5. Confirmation Summary"
        subtitle="Review every detail and allocation line before confirming and recording this payment"
        action={<Badge variant={extracted.paymentStatus || 'needs_verification'} />}
      />

      <div className="space-y-4">
        {/* Core Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 p-4 rounded-xl bg-slate-50/80 border border-slate-200/80 text-xs">
          <div>
            <p className="text-slate-500">Student</p>
            <p className="font-semibold text-slate-900 mt-0.5">
              {student ? `${student.name} (${student.rollNo})` : 'Not selected'}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Class &amp; Batch</p>
            <p className="font-semibold text-slate-900 mt-0.5">
              {student ? `${student.classLevel} · ${batch?.name || 'Batch'}` : '—'}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Payment Amount</p>
            <p className="font-bold text-emerald-700 tabular-nums mt-0.5">
              {formatINR(paymentAmount)}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Transaction ID</p>
            <p className="font-mono font-semibold text-slate-900 mt-0.5">
              {extracted.transactionId || (extracted.paymentMethod === 'Cash' ? 'Cash' : 'Missing')}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Transaction Date</p>
            <p className="font-semibold text-slate-900 tabular-nums mt-0.5">
              {formatDate(extracted.transactionDate)}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Method &amp; Sender</p>
            <p className="font-semibold text-slate-900 mt-0.5">
              {extracted.paymentMethod} · {extracted.senderName || 'Missing'}
            </p>
          </div>

          <div className="col-span-2 sm:col-span-3 pt-2 border-t border-slate-100">
            <p className="text-slate-500 mb-1.5">Selected Fee Months</p>
            {allocationBreakdown.length === 0 ? (
              <span className="text-slate-400">No months selected yet</span>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {allocationBreakdown.map((item) => (
                  <span
                    key={item.monthKey}
                    className="px-2.5 py-0.5 rounded-full bg-slate-900 text-white font-medium text-[11px]"
                  >
                    {formatMonthKey(item.monthKey)}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Allocation Breakdown */}
        {allocationBreakdown.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
              Allocation Breakdown
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {allocationBreakdown.map((item) => (
                <div key={item.monthKey} className="px-4 py-2.5 flex items-center justify-between">
                  <div>
                    <span className="font-semibold text-slate-900">
                      {formatMonthKey(item.monthKey)}
                    </span>
                    <span className="text-slate-500 ml-2 tabular-nums">
                      (Due: {formatINR(item.amountDueBefore)} → Remaining:{' '}
                      {formatINR(Math.max(0, item.amountDueBefore - item.allocatedAmount))})
                    </span>
                  </div>
                  <span className="font-bold text-emerald-700 tabular-nums">
                    {formatINR(item.allocatedAmount)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Verification & Settlement Notice */}
        <div className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-100 border border-slate-200 text-xs text-slate-700">
          <AlertTriangle className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
          <span>
            Screenshot status does <strong>not prove bank settlement</strong>. Confirming records
            these allocations with the original screenshot reference for reconciliation.
          </span>
        </div>

        {validationErrors.length > 0 && (
          <ul className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1 list-disc list-inside">
            {validationErrors.map((msg) => (
              <li key={msg}>{msg}</li>
            ))}
          </ul>
        )}

        {confirmError && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {confirmError}
          </div>
        )}

        <div className="flex justify-end pt-1">
          {canRecordPayments ? (
            <Button
              type="button"
              variant="success"
              size="lg"
              disabled={!canConfirm}
              onClick={onConfirm}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Recording Payment...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Confirm Payment
                </>
              )}
            </Button>
          ) : (
            <div className="w-full p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
              Your teacher account can upload and analyse screenshots, but is not authorized by the
              Administrator to confirm and save payments.
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
