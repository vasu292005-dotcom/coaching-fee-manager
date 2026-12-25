import { CheckCircle2, FileImage, History, RotateCcw } from 'lucide-react';
import { formatINR } from '../../utils/currency';
import { formatDate, formatMonthKey } from '../../utils/date';
import { computeStudentFeeSummary } from '../../utils/feeCalculator';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { Drawer } from '../common/Drawer';

export function PaymentDetailDrawer({
  payment,
  student,
  batch,
  allPayments,
  dueDay,
  canManagePayments = true,
  onClose,
  onOpenScreenshot,
  onUpdateStatus,
  onOpenStudentHistory,
}) {
  if (!payment) return null;

  const studentPayments = allPayments
    .filter((p) => p.studentId === payment.studentId)
    .sort((a, b) => String(b.paidDate || '').localeCompare(String(a.paidDate || '')));

  const studentSummary = student
    ? computeStudentFeeSummary(student, allPayments, dueDay)
    : { totalPaid: 0, totalPending: 0 };

  return (
    <Drawer
      isOpen={Boolean(payment)}
      onClose={onClose}
      title={`Transaction ${payment.paymentId || payment.receiptNo}`}
      subtitle={`${student?.name || 'Student'} · ${batch?.name || 'Batch'}`}
    >
      <div className="space-y-6">
        {/* Status & Amount Header */}
        <div className="p-4 rounded-xl bg-slate-50/85 border border-slate-200/85 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
              Transaction Amount
            </p>
            <p
              className={`text-2xl font-bold font-display tabular-nums mt-1 ${
                payment.status === 'reversed' ? 'text-rose-600 line-through' : 'text-emerald-700'
              }`}
            >
              {formatINR(payment.amount)}
            </p>
          </div>
          <Badge variant={payment.status} />
        </div>

        {/* Full Metadata Grid */}
        <div className="grid grid-cols-2 gap-3.5 p-4 rounded-xl bg-white border border-slate-200 text-xs">
          <div>
            <p className="text-slate-500">Payment ID</p>
            <p className="font-mono font-semibold text-slate-900 mt-0.5">
              {payment.paymentId || payment.receiptNo}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Fee Month(s)</p>
            <p className="font-semibold text-slate-900 mt-0.5">
              {Array.isArray(payment.allocations) && payment.allocations.length > 0
                ? payment.allocations
                    .map((a) => `${formatMonthKey(a.monthKey)} (${formatINR(a.allocatedAmount)})`)
                    .join(' · ')
                : formatMonthKey(payment.monthKey)}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Student &amp; Class</p>
            <p className="font-semibold text-slate-900 mt-0.5">
              {student?.name} ({student?.classLevel})
            </p>
          </div>
          <div>
            <p className="text-slate-500">Batch</p>
            <p className="font-semibold text-slate-900 mt-0.5">{batch?.name || 'Unassigned'}</p>
          </div>
          <div>
            <p className="text-slate-500">Payment Method</p>
            <p className="font-semibold text-slate-900 mt-0.5">{payment.mode}</p>
          </div>
          <div>
            <p className="text-slate-500">Transaction ID / UTR</p>
            <p className="font-mono font-semibold text-slate-900 mt-0.5">
              {payment.utr || 'Cash — N/A'}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Payment Date</p>
            <p className="font-semibold text-slate-900 tabular-nums mt-0.5">
              {formatDate(payment.paidDate)}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Recorded By</p>
            <p className="font-semibold text-slate-900 mt-0.5">{payment.recordedBy || 'Staff'}</p>
          </div>
          {payment.notes && (
            <div className="col-span-2 pt-2 border-t border-slate-100">
              <p className="text-slate-500">Audit Note</p>
              <p className="text-slate-800 mt-0.5">{payment.notes}</p>
            </div>
          )}
        </div>

        {/* Screenshot Preview + Status Verification Actions */}
        {payment.screenshotUrl && (
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={payment.screenshotUrl}
                alt={`Payment screenshot thumbnail for ${student?.name || 'student'} (${payment.paymentId || payment.receiptNo})`}
                className="w-12 h-14 object-cover rounded-lg border border-slate-200 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900">WhatsApp Screenshot Attached</p>
                <p className="text-[11px] text-slate-500">
                  Verify UTR against bank credit before reconciling.
                </p>
              </div>
            </div>
            <Button size="sm" variant="secondary" onClick={() => onOpenScreenshot(payment)}>
              <FileImage className="w-3.5 h-3.5" />
              View
            </Button>
          </div>
        )}

        {/* Reconciliation Controls */}
        <div className="flex flex-wrap gap-2.5">
          {canManagePayments && (payment.status === 'needs_verification' || payment.status === 'recorded') && (
            <Button
              variant="success"
              size="sm"
              onClick={() =>
                onUpdateStatus(
                  payment.id,
                  'reconciled',
                  'Manually reconciled against bank statement / cash register.',
                )
              }
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Mark Reconciled
            </Button>
          )}
          {canManagePayments && payment.status !== 'reversed' && (
            <Button
              variant="danger"
              size="sm"
              onClick={() =>
                onUpdateStatus(payment.id, 'reversed', 'Marked as reversed / failed credit.')
              }
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Mark Reversed
            </Button>
          )}
          {student && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onOpenStudentHistory(student.id)}
            >
              <History className="w-3.5 h-3.5" />
              Full Student History
            </Button>
          )}
        </div>

        {/* Student's Complete Payment History Preview */}
        <div>
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-sm font-semibold text-slate-900">
              {student?.name}&apos;s Payment History ({studentPayments.length})
            </h3>
            <div className="text-xs tabular-nums space-x-3">
              <span className="text-emerald-700 font-semibold">
                Paid: {formatINR(studentSummary.totalPaid)}
              </span>
              <span className="text-rose-600 font-semibold">
                Pending: {formatINR(studentSummary.totalPending)}
              </span>
            </div>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-white">
            {studentPayments.map((item) => (
              <div
                key={item.id}
                className={`p-3 flex items-center justify-between gap-3 text-xs ${
                  item.id === payment.id ? 'bg-slate-50' : ''
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-slate-800">
                      {item.paymentId || item.receiptNo}
                    </span>
                    <span className="text-slate-600">{formatMonthKey(item.monthKey)}</span>
                    <Badge variant={item.status} />
                  </div>
                  <p className="text-slate-500 mt-0.5 tabular-nums">
                    {formatDate(item.paidDate)} · {item.mode}
                    {item.utr ? ` · ${item.utr}` : ''}
                  </p>
                </div>
                <span
                  className={`font-bold tabular-nums ${
                    item.status === 'reversed' ? 'text-rose-600 line-through' : 'text-emerald-700'
                  }`}
                >
                  {formatINR(item.amount)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Drawer>
  );
}
