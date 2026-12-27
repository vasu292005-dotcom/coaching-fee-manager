import { useState } from 'react';
import { feeService } from '../../services/feeService';
import { formatINR } from '../../utils/currency';
import { formatMonthKey } from '../../utils/date';
import { ACTIVE_SESSION_MONTHS, getStudentNetFee } from '../../utils/feeCalculator';
import { isValidAmount, isValidUtr } from '../../utils/validators';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';

function RecordPaymentContent({ activeStudents, payments, prefill, onClose, onRecord }) {
  const first = activeStudents[0];
  const [form, setForm] = useState(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    return prefill
      ? {
          studentId: prefill.studentId || first?.id || '',
          monthKey: prefill.monthKey || '2026-12',
          amount: prefill.pending || 4500,
          mode: 'UPI',
          utr: '',
          paidDate: todayIso,
          notes: '',
        }
      : {
          studentId: first?.id || '',
          monthKey: '2026-12',
          amount: first ? getStudentNetFee(first) : 4500,
          mode: 'UPI',
          utr: '',
          paidDate: todayIso,
          notes: '',
        };
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const handleStudentChange = (studentId) => {
    const target = activeStudents.find((s) => s.id === studentId);
    setForm((prev) => ({
      ...prev,
      studentId,
      amount: target ? getStudentNetFee(target) : prev.amount,
    }));
    setErrors((prev) => ({ ...prev, studentId: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};

    if (!form.studentId) {
      nextErrors.studentId = 'Please select an active student.';
    }
    if (!isValidAmount(form.amount)) {
      nextErrors.amount = 'Payment amount must be greater than ₹0.';
    } else if (
      prefill?.pending &&
      form.studentId === prefill.studentId &&
      form.monthKey === prefill.monthKey &&
      Number(form.amount) > Number(prefill.pending)
    ) {
      nextErrors.amount = `Amount cannot exceed the remaining balance (${formatINR(prefill.pending)}) for ${formatMonthKey(form.monthKey)}.`;
    }
    if (!form.paidDate) {
      nextErrors.paidDate = 'Payment date is required.';
    }
    if (form.mode !== 'Cash') {
      const cleanUtr = form.utr.trim();
      if (!cleanUtr) {
        nextErrors.utr = `Transaction ID / UTR is required for ${form.mode} payments.`;
      } else if (!isValidUtr(cleanUtr)) {
        nextErrors.utr = 'UTR / reference must be 4–64 alphanumeric characters.';
      } else if (feeService.hasDuplicateUtr(cleanUtr, payments)) {
        nextErrors.utr = 'Duplicate UTR detected: this transaction reference is already recorded.';
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      await onRecord(form);
      onClose();
    } catch (err) {
      setErrors({
        submit: err?.message || 'Unable to save payment to the database. Please try again.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const fieldClass = (field) =>
    `w-full h-9 px-3 text-sm rounded-lg border bg-white transition-all focus:outline-none focus:ring-3 ${
      errors[field]
        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
        : 'border-slate-200/90 focus:ring-indigo-500/12 focus:border-indigo-500'
    }`;

  const errorList = Object.values(errors).filter(Boolean);

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {errorList.length > 0 && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-1"
        >
          <p className="font-semibold">Please correct the highlighted fields:</p>
          <ul className="list-disc list-inside space-y-0.5">
            {errorList.map((msg) => (
              <li key={msg}>{msg}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Student <span className="text-red-500">*</span>
          </label>
          <select
            value={form.studentId}
            aria-invalid={Boolean(errors.studentId)}
            onChange={(e) => handleStudentChange(e.target.value)}
            className={fieldClass('studentId')}
          >
            {activeStudents.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.rollNo} · Net {formatINR(getStudentNetFee(s))})
              </option>
            ))}
          </select>
          {errors.studentId && <p className="text-[11px] text-rose-600 mt-1">{errors.studentId}</p>}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Fee Month</label>
          <select
            value={form.monthKey}
            onChange={(e) => setForm({ ...form, monthKey: e.target.value })}
            className={fieldClass('monthKey')}
          >
            {ACTIVE_SESSION_MONTHS.map((m) => (
              <option key={m} value={m}>
                {formatMonthKey(m)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Amount Paid (₹) <span className="text-red-500">*</span>
          </label>
          <input
            type="number"
            min="1"
            value={form.amount}
            aria-invalid={Boolean(errors.amount)}
            onChange={(e) => {
              setForm({ ...form, amount: e.target.value });
              setErrors((prev) => ({ ...prev, amount: undefined }));
            }}
            className={`${fieldClass('amount')} tabular-nums`}
          />
          {errors.amount && <p className="text-[11px] text-rose-600 mt-1">{errors.amount}</p>}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Payment Mode</label>
          <select
            value={form.mode}
            onChange={(e) => {
              setForm({ ...form, mode: e.target.value });
              setErrors((prev) => ({ ...prev, utr: undefined }));
            }}
            className={fieldClass('mode')}
          >
            <option value="UPI">UPI</option>
            <option value="Cash">Cash</option>
            <option value="Bank Transfer">Bank Transfer</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Payment Date <span className="text-red-500">*</span>
          </label>
          <input
            type="date"
            value={form.paidDate}
            aria-invalid={Boolean(errors.paidDate)}
            onChange={(e) => {
              setForm({ ...form, paidDate: e.target.value });
              setErrors((prev) => ({ ...prev, paidDate: undefined }));
            }}
            className={`${fieldClass('paidDate')} tabular-nums`}
          />
          {errors.paidDate && <p className="text-[11px] text-rose-600 mt-1">{errors.paidDate}</p>}
        </div>

        {form.mode !== 'Cash' && (
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              UTR / Transaction Reference ID
            </label>
            <input
              type="text"
              value={form.utr}
              aria-invalid={Boolean(errors.utr)}
              onChange={(e) => {
                setForm({ ...form, utr: e.target.value });
                setErrors((prev) => ({ ...prev, utr: undefined }));
              }}
              placeholder="e.g., 634719820411"
              className={`${fieldClass('utr')} font-mono tabular-nums`}
            />
            {errors.utr && <p className="text-[11px] text-rose-600 mt-1">{errors.utr}</p>}
          </div>
        )}

        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
          <input
            type="text"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Optional receipt note"
            className={fieldClass('notes')}
          />
        </div>
      </div>

      <div className="flex justify-end gap-2.5 pt-2">
        <Button variant="secondary" disabled={submitting} onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Saving Payment...' : 'Save Payment'}
        </Button>
      </div>
    </form>
  );
}

export function RecordPaymentModal({
  isOpen,
  onClose,
  students,
  payments,
  prefill,
  onRecord,
}) {
  const activeStudents = students.filter((s) => s.status === 'active');

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Record Fee Payment"
      subtitle="Post a cash, UPI, or bank transfer payment to the student's monthly ledger"
    >
      {isOpen && (
        <RecordPaymentContent
          key={`${prefill?.studentId || 'new'}-${prefill?.monthKey || '2026-12'}`}
          activeStudents={activeStudents}
          payments={payments}
          prefill={prefill}
          onClose={onClose}
          onRecord={onRecord}
        />
      )}
    </Modal>
  );
}
