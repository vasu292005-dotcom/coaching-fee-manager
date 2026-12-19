import { AlertTriangle, CheckCircle2, Sparkles, XCircle } from 'lucide-react';
import { useState } from 'react';
import { feeService } from '../../services/feeService';
import { formatMonthKey } from '../../utils/date';
import { ACTIVE_SESSION_MONTHS } from '../../utils/feeCalculator';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';

export function ExtractionPreviewCard({
  item,
  students,
  payments,
  canApprove,
  onApprove,
  onReject,
}) {
  const [fields, setFields] = useState(item.extracted);

  const isDuplicateUtr =
    item.status === 'needs_review' && feeService.hasDuplicateUtr(fields.utr, payments);
  const confidencePct = Math.round((item.confidence || 0.9) * 100);

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
        <div>
          <p className="text-sm font-semibold text-slate-900">{item.fileName}</p>
          <p className="text-xs text-slate-500">
            Uploaded by {item.uploadedBy} · Sender {item.senderPhone || 'WhatsApp'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
            <Sparkles className="w-3 h-3" />
            {confidencePct}% AI Confidence
          </span>
          <Badge variant={item.status} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 p-5">
        {/* Left: Screenshot Preview */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center bg-slate-100 rounded-xl border border-slate-200 p-3">
          <img
            src={item.imageUrl}
            alt={item.fileName}
            className="max-h-[420px] w-auto rounded-lg shadow-xs object-contain"
          />
        </div>

        {/* Right: Editable Extracted Payload */}
        <div className="lg:col-span-7 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            {isDuplicateUtr && (
              <div className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                <span>
                  <strong>Duplicate UTR Warning:</strong> UTR{' '}
                  <span className="font-mono">{fields.utr}</span> already exists in verified payment
                  records. Verify carefully before posting.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Matched Student
                </label>
                <select
                  disabled={item.status !== 'needs_review'}
                  value={fields.matchedStudentId}
                  onChange={(e) => setFields({ ...fields, matchedStudentId: e.target.value })}
                  className="w-full h-9 px-3 text-sm rounded-lg border border-slate-300 bg-white disabled:bg-slate-50 focus:outline-none focus:border-indigo-500"
                >
                  <option value="">Select student...</option>
                  {students
                    .filter((s) => s.status === 'active')
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.rollNo})
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Target Fee Month
                </label>
                <select
                  disabled={item.status !== 'needs_review'}
                  value={fields.targetMonthKey}
                  onChange={(e) => setFields({ ...fields, targetMonthKey: e.target.value })}
                  className="w-full h-9 px-3 text-sm rounded-lg border border-slate-300 bg-white disabled:bg-slate-50 focus:outline-none focus:border-indigo-500"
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
                  Extracted Amount (₹)
                </label>
                <input
                  type="number"
                  disabled={item.status !== 'needs_review'}
                  value={fields.amount}
                  onChange={(e) => setFields({ ...fields, amount: Number(e.target.value) })}
                  className="w-full h-9 px-3 text-sm rounded-lg border border-slate-300 tabular-nums disabled:bg-slate-50 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  UPI UTR / Reference ID
                </label>
                <input
                  type="text"
                  disabled={item.status !== 'needs_review'}
                  value={fields.utr}
                  onChange={(e) => setFields({ ...fields, utr: e.target.value })}
                  className="w-full h-9 px-3 text-sm rounded-lg border border-slate-300 tabular-nums disabled:bg-slate-50 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Payment Date
                </label>
                <input
                  type="date"
                  disabled={item.status !== 'needs_review'}
                  value={fields.paymentDate}
                  onChange={(e) => setFields({ ...fields, paymentDate: e.target.value })}
                  className="w-full h-9 px-3 text-sm rounded-lg border border-slate-300 tabular-nums disabled:bg-slate-50 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Payer Name / UPI App
                </label>
                <input
                  type="text"
                  disabled={item.status !== 'needs_review'}
                  value={`${fields.payerName} (${fields.paymentApp || 'UPI'})`}
                  onChange={(e) => setFields({ ...fields, payerName: e.target.value })}
                  className="w-full h-9 px-3 text-sm rounded-lg border border-slate-300 disabled:bg-slate-50 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            {item.notes && (
              <p className="text-xs text-slate-500 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                Note: {item.notes}
              </p>
            )}
          </div>

          {item.status === 'needs_review' && (
            <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
              {canApprove ? (
                <>
                  <Button variant="secondary" onClick={() => onReject(item.id)}>
                    <XCircle className="w-4 h-4 text-rose-600" />
                    Reject
                  </Button>
                  <Button
                    variant="success"
                    disabled={!fields.matchedStudentId || !fields.amount}
                    onClick={() => onApprove(item.id, fields)}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Verify &amp; Post to Fee Ledger
                  </Button>
                </>
              ) : (
                <p className="text-xs text-slate-500">
                  Queued for Owner verification before posting to the coaching fee ledger.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
