import { useState } from 'react';
import { feeService } from '../../services/feeService';
import { formatINR } from '../../utils/currency';
import { formatMonthKey } from '../../utils/date';
import { ACTIVE_SESSION_MONTHS, getStudentNetFee } from '../../utils/feeCalculator';
import { isValidAmount } from '../../utils/validators';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';

function RecordPaymentContent({ activeStudents, payments, prefill, onClose, onRecord }) {
  const first = activeStudents[0];
  const [form, setForm] = useState(() =>
    prefill
      ? {
          studentId: prefill.studentId || first?.id || '',
          monthKey: prefill.monthKey || '2026-12',
          amount: prefill.pending || 4500,
          mode: 'UPI',
          utr: '',
          paidDate: '2026-12-12',
          notes: '',
        }
      : {
          studentId: first?.id || '',
          monthKey: '2026-12',
          amount: first ? getStudentNetFee(first) : 4500,
          mode: 'UPI',
          utr: '',
          paidDate: '2026-12-12',
          notes: '',
        },
  );
  const [error, setError] = useState('');

  const handleStudentChange = (studentId) => {
    const target = activeStudents.find((s) => s.id === studentId);
    setForm((prev) => ({
      ...prev,
      studentId,
      amount: target ? getStudentNetFee(target) : prev.amount,
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.studentId) {
      setError('Select a student.');
      return;
    }
    if (!isValidAmount(form.amount)) {
      setError('Enter a valid payment amount.');
      return;
    }
    if (form.mode !== 'Cash' && form.utr.trim() && feeService.hasDuplicateUtr(form.utr, payments)) {
      setError('Duplicate UTR detected: this transaction reference is already recorded.');
      return;
    }

    onRecord(form);
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-slate-700 mb-1">Student</label>
          <select
            value={form.studentId}
            onChange={(e) => handleStudentChange(e.target.value)}
            className="w-full h-9 px-3 text-sm rounded-lg border border-slate-200/90 bg-white transition-all focus:outline-none focus:ring-3 focus:ring-indigo-500/12 focus:border-indigo-500"
          >
            {activeStudents.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.rollNo} · Net {formatINR(getStudentNetFee(s))})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Fee Month</label>
          <select
            value={form.monthKey}
            onChange={(e) => setForm({ ...form, monthKey: e.target.value })}
            className="w-full h-9 px-3 text-sm rounded-lg border border-slate-200/90 bg-white transition-all focus:outline-none focus:ring-3 focus:ring-indigo-500/12 focus:border-indigo-500"
          >
            {ACTIVE_SESSION_MONTHS.map((m) => (
              <option key={m} value={m}>
                {formatMonthKey(m)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Amount Paid (₹)</label>
          <input
            type="number"
            min="1"
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
            className="w-full h-9 px-3 text-sm rounded-lg border border-slate-200/90 tabular-nums transition-all focus:outline-none focus:ring-3 focus:ring-indigo-500/12 focus:border-indigo-500"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Payment Mode</label>
          <select
            value={form.mode}
            onChange={(e) => setForm({ ...form, mode: e.target.value })}
            className="w-full h-9 px-3 text-sm rounded-lg border border-slate-200/90 bg-white transition-all focus:outline-none focus:ring-3 focus:ring-indigo-500/12 focus:border-indigo-500"
          >
            <option value="UPI">UPI</option>
            <option value="Cash">Cash</option>
            <option value="Bank Transfer">Bank Transfer</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Payment Date</label>
          <input
            type="date"
            value={form.paidDate}
            onChange={(e) => setForm({ ...form, paidDate: e.target.value })}
            className="w-full h-9 px-3 text-sm rounded-lg border border-slate-200/90 tabular-nums transition-all focus:outline-none focus:ring-3 focus:ring-indigo-500/12 focus:border-indigo-500"
          />
        </div>

        {form.mode !== 'Cash' && (
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              UTR / Transaction Reference ID
            </label>
            <input
              type="text"
              value={form.utr}
              onChange={(e) => setForm({ ...form, utr: e.target.value })}
              placeholder="e.g., 634719820411"
              className="w-full h-9 px-3 text-sm rounded-lg border border-slate-200/90 font-mono tabular-nums transition-all focus:outline-none focus:ring-3 focus:ring-indigo-500/12 focus:border-indigo-500"
            />
          </div>
        )}

        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
          <input
            type="text"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Optional receipt note"
            className="w-full h-9 px-3 text-sm rounded-lg border border-slate-200/90 transition-all focus:outline-none focus:ring-3 focus:ring-indigo-500/12 focus:border-indigo-500"
          />
        </div>
      </div>

      <div className="flex justify-end gap-2.5 pt-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit">Save Payment</Button>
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
