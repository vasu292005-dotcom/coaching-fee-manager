import { ArrowRightLeft, Calendar, Clock, Edit2, Phone, ShieldCheck, Trash2, User } from 'lucide-react';
import { useState } from 'react';
import { formatINR } from '../../utils/currency';
import { formatDate, formatMonthKey } from '../../utils/date';
import {
  ACTIVE_SESSION_MONTHS,
  computeStudentFeeSummary,
  getFeePatternMeta,
  getStudentMonthFeeStatus,
  getStudentNetFee,
} from '../../utils/feeCalculator';
import { toTelHref } from '../../utils/validators';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { Drawer } from '../common/Drawer';

export function StudentDetailDrawer({
  student,
  batch,
  batches = [],
  payments,
  dueDay,
  canManage = true,
  canViewPayments = true,
  onClose,
  onEdit,
  onDelete,
  onMoveBatch,
}) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [movingBatch, setMovingBatch] = useState(false);

  if (!student) return null;

  const otherBatches = batches.filter((b) => b.id !== student.batchId);

  const handleMoveBatch = async (targetBatchId) => {
    if (!onMoveBatch || !targetBatchId || targetBatchId === student.batchId) return;
    setMovingBatch(true);
    try {
      await onMoveBatch(student, targetBatchId);
    } finally {
      setMovingBatch(false);
    }
  };

  const summary = computeStudentFeeSummary(student, payments, dueDay);
  const studentPayments = payments
    .filter((p) => p.studentId === student.id)
    .sort((a, b) => String(b.paidDate || '').localeCompare(String(a.paidDate || '')));

  const handleConfirmDelete = async () => {
    if (!onDelete) return;
    setDeleting(true);
    try {
      await onDelete(student);
      setConfirmingDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Drawer
      isOpen={Boolean(student)}
      onClose={() => {
        setConfirmingDelete(false);
        onClose();
      }}
      title={student.name}
      subtitle={`Student ID: ${student.rollNo} · ${batch?.name || 'Unassigned'}`}
    >
      <div className="space-y-6">
        {/* Top Status, Minor Consent & Edit / Delete */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={student.classLevel} />
            <Badge variant={student.feePattern || 'monthly'} />
            <Badge variant={student.status} />
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-800 ring-1 ring-emerald-600/20">
              <ShieldCheck className="w-3 h-3" aria-hidden="true" />
              {student.studentAgeGroup === '18_plus' ? 'Adult Consent' : 'Guardian Consent'}
            </span>
          </div>
          {canManage && (
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => onEdit(student)}>
                <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                Edit Student
              </Button>
              {onDelete && !confirmingDelete && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                  onClick={() => setConfirmingDelete(true)}
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Delete
                </Button>
              )}
            </div>
          )}
        </div>

        {confirmingDelete && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-3 text-xs">
            <p className="font-semibold text-rose-900">
              Permanently delete {student.name} ({student.rollNo})?
            </p>
            <p className="text-rose-800 leading-relaxed">
              This removes the student&apos;s enrollment record and open dues. Students with recorded
              payment transactions cannot be deleted individually to preserve ledger history.
            </p>
            <div className="flex items-center justify-end gap-2">
              <Button
                size="xs"
                variant="secondary"
                disabled={deleting}
                onClick={() => setConfirmingDelete(false)}
              >
                Cancel
              </Button>
              <Button
                size="xs"
                variant="danger"
                disabled={deleting}
                onClick={handleConfirmDelete}
              >
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </Button>
            </div>
          </div>
        )}

        {/* Quick Move Between Batches */}
        {canManage && onMoveBatch && otherBatches.length > 0 && (
          <div className="p-3.5 rounded-xl bg-[#fafaf8] border border-[#e6e5e0] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 text-xs text-[#111214]">
              <ArrowRightLeft className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span className="font-semibold">Move to another batch</span>
            </div>
            <select
              aria-label={`Move ${student.name} to another batch`}
              value={student.batchId}
              disabled={movingBatch}
              onChange={(e) => handleMoveBatch(e.target.value)}
              className="h-9 px-3 text-xs rounded-lg border border-[#e2e1dc] bg-white font-medium text-[#111214] focus:outline-none focus:ring-2 focus:ring-[#111214] disabled:opacity-50"
            >
              <option value={student.batchId}>
                {batch?.name || 'Current Batch'} (Current)
              </option>
              {otherBatches.map((target) => (
                <option key={target.id} value={target.id}>
                  {target.name} ({target.classLevel})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Complete Student Information */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50/80 border border-slate-200/80 text-xs">
          <div>
            <p className="text-[11px] font-medium text-slate-500">Student ID</p>
            <p className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
              {student.rollNo}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-500">Batch &amp; Class</p>
            <p className="font-semibold text-slate-900 mt-0.5">
              {batch?.name || 'Unassigned'} ({student.classLevel})
            </p>
          </div>
          <div className="flex items-start gap-2">
            <Clock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-[11px] font-medium text-slate-500">Class Days</p>
              <p className="font-medium text-slate-900 mt-0.5">
                {student.classDays || 'Mon, Wed, Fri'}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Calendar className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-[11px] font-medium text-slate-500">Joining Date</p>
              <p className="font-medium text-slate-900 tabular-nums mt-0.5">
                {formatDate(student.joinedDate)}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <User className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-[11px] font-medium text-slate-500">Parent Name</p>
              <p className="font-medium text-slate-900 mt-0.5">{student.guardianName}</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Phone className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-[11px] font-medium text-slate-500">Parent Phone</p>
              <a
                href={toTelHref(student.guardianPhone)}
                className="font-medium text-emerald-700 hover:underline tabular-nums mt-0.5 inline-block"
              >
                {student.guardianPhone}
              </a>
            </div>
          </div>
        </div>

        {canViewPayments ? (
          <>
            {/* Fee Summary Cards */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl border border-slate-200/90 bg-white shadow-2xs">
                <p className="text-[11px] font-medium text-slate-500">
                  {getFeePatternMeta(student.feePattern).label} Fee
                </p>
                <p className="text-base font-bold font-display text-slate-900 tabular-nums mt-1">
                  {formatINR(getStudentNetFee(student))}
                  <span className="text-xs font-normal text-slate-500">
                    {getFeePatternMeta(student.feePattern).shortSuffix}
                  </span>
                </p>
              </div>
              <div className="p-3.5 rounded-xl border border-emerald-200/90 bg-emerald-50/70">
                <p className="text-[11px] font-medium text-emerald-700">Total Paid</p>
                <p className="text-base font-bold font-display text-emerald-700 tabular-nums mt-1">
                  {formatINR(summary.totalPaid)}
                </p>
              </div>
              <div className="p-3.5 rounded-xl border border-rose-200/90 bg-rose-50/70">
                <p className="text-[11px] font-medium text-rose-700">Pending Fees</p>
                <p className="text-base font-bold font-display text-rose-700 tabular-nums mt-1">
                  {formatINR(summary.totalPending)}
                </p>
              </div>
            </div>

            {/* Billing Cycle Fee Breakdown */}
            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-2.5">
                {getFeePatternMeta(student.feePattern).label} Fee Schedule (Apr–Dec 2026)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {ACTIVE_SESSION_MONTHS.map((mKey) => {
                  const info = getStudentMonthFeeStatus(student, mKey, payments, dueDay);
                  if (info.status === 'not_applicable') return null;
                  return (
                    <div
                      key={mKey}
                      className="p-2.5 rounded-xl border border-slate-200/85 bg-white flex flex-col gap-1.5"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold text-slate-800">
                          {formatMonthKey(mKey).replace(' 2026', '')}
                        </span>
                        <Badge variant={info.status} showDot={false} />
                      </div>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {formatINR(info.paid)} / {formatINR(info.expected)}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Individual Payment History */}
            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-2.5">
                Individual Payment History ({studentPayments.length})
              </h3>
              {studentPayments.length === 0 ? (
                <div className="p-5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 text-xs text-slate-500 text-center">
                  No payment records found for this student.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200/85 rounded-xl overflow-hidden bg-white">
                  {studentPayments.map((pay) => (
                    <div
                      key={pay.id}
                      className="p-3.5 flex items-center justify-between gap-3 text-xs hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-slate-900">
                            {formatMonthKey(pay.monthKey)} · {pay.mode}
                          </p>
                          <Badge variant={pay.status} />
                        </div>
                        <p className="text-slate-500 tabular-nums mt-0.5 truncate">
                          {pay.receiptNo} · {formatDate(pay.paidDate)}
                          {pay.utr ? ` · UTR ${pay.utr}` : ''}
                        </p>
                      </div>
                      <span className="text-sm font-bold text-emerald-700 tabular-nums shrink-0">
                        {formatINR(pay.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
            Financial history and pending balances are hidden because payment visibility is not
            enabled for your teacher account.
          </div>
        )}
      </div>
    </Drawer>
  );
}
