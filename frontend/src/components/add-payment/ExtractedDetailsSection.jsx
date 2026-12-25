import { AlertTriangle, Bot, ShieldAlert } from 'lucide-react';
import { Badge } from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import { TextDecode } from '../common/TextDecode';

export function ExtractedDetailsSection({
  extracted,
  confidence,
  extractionWarnings = [],
  isDuplicateTxn,
  duplicateScreenshotMatch = null,
  onChangeField,
}) {
  const missingFields = [
    !extracted.studentName?.trim() && 'Student name',
    !extracted.classLevel?.trim() && 'Class',
    !extracted.batchName?.trim() && 'Batch name',
    !extracted.classDays?.trim() && 'Class days',
    (!extracted.amount || Number(extracted.amount) <= 0) && 'Amount',
    !extracted.transactionId?.trim() && 'Transaction ID',
    !extracted.transactionDate?.trim() && 'Transaction date',
    !extracted.senderName?.trim() && 'Sender name',
  ].filter(Boolean);

  const combinedWarnings = [
    ...extractionWarnings,
    ...(missingFields.length > 0
      ? [`Missing or unreadable fields: ${missingFields.join(', ')}.`]
      : []),
  ];

  return (
    <Card>
      <CardHeader
        title="2. Extracted Payment Details"
        subtitle={
          <TextDecode
            text={
              extracted.transactionId
                ? `UTR ${extracted.transactionId} decoded · Verify all fields before allocation`
                : 'Extraction complete — fill any unreadable fields manually'
            }
            triggerKey={`${extracted.transactionId}-${confidence}`}
          />
        }
        action={
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-200 text-slate-800">
              <Bot className="w-3.5 h-3.5" />
              AI · {Math.round((confidence || 0.88) * 100)}%
            </span>
            <Badge variant={extracted.paymentStatus || 'needs_verification'} />
          </div>
        }
      />

      {/* Extraction Warnings */}
      {duplicateScreenshotMatch && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 p-3 rounded-lg bg-rose-50 border border-rose-300 text-xs text-rose-900"
        >
          <ShieldAlert className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <strong>Duplicate Screenshot Detected ({duplicateScreenshotMatch.similarityPct}% match):</strong>{' '}
            This image or a re-captured screenshot of it was already used for{' '}
            <span className="font-mono font-semibold">{duplicateScreenshotMatch.paymentId}</span> (
            {duplicateScreenshotMatch.studentName}).
          </span>
        </div>
      )}

      {isDuplicateTxn && (
        <div className="mb-4 flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
          <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span>
            <strong>Duplicate Transaction ID:</strong>{' '}
            <span className="font-mono font-semibold">{extracted.transactionId}</span> already
            exists in the payment ledger.
          </span>
        </div>
      )}

      {combinedWarnings.length > 0 && (
        <div className="mb-4 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
          <div className="flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Extraction Warnings</span>
          </div>
          <ul className="list-disc list-inside space-y-0.5 pl-1">
            {combinedWarnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="block text-xs font-medium text-stone-700 mb-1">Student Name</label>
          <input
            type="text"
            value={extracted.studentName}
            onChange={(e) => onChangeField('studentName', e.target.value)}
            placeholder="Extracted student name"
            className="w-full h-9 px-3 text-sm rounded-lg border border-[#e2e1dc] bg-[#fafaf8] focus:bg-white transition-all focus:outline-none focus:ring-3 focus:ring-[#111214]/8 focus:border-[#111214]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-stone-700 mb-1">Class</label>
          <input
            type="text"
            value={extracted.classLevel}
            onChange={(e) => onChangeField('classLevel', e.target.value)}
            placeholder="e.g., 10th, 11th, 12th, JEE"
            className="w-full h-9 px-3 text-sm rounded-lg border border-[#e2e1dc] bg-[#fafaf8] focus:bg-white transition-all focus:outline-none focus:ring-3 focus:ring-[#111214]/8 focus:border-[#111214]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-stone-700 mb-1">Batch Name</label>
          <input
            type="text"
            value={extracted.batchName}
            onChange={(e) => onChangeField('batchName', e.target.value)}
            placeholder="e.g., Batch 11A"
            className="w-full h-9 px-3 text-sm rounded-lg border border-[#e2e1dc] bg-[#fafaf8] focus:bg-white transition-all focus:outline-none focus:ring-3 focus:ring-[#111214]/8 focus:border-[#111214]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-stone-700 mb-1">Class Days</label>
          <input
            type="text"
            value={extracted.classDays}
            onChange={(e) => onChangeField('classDays', e.target.value)}
            placeholder="e.g., Monday, Wednesday, Friday"
            className="w-full h-9 px-3 text-sm rounded-lg border border-[#e2e1dc] bg-[#fafaf8] focus:bg-white transition-all focus:outline-none focus:ring-3 focus:ring-[#111214]/8 focus:border-[#111214]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-stone-700 mb-1">Amount (₹)</label>
          <input
            type="number"
            min="1"
            value={extracted.amount}
            onChange={(e) => onChangeField('amount', e.target.value)}
            className="w-full h-9 px-3 text-sm rounded-lg border border-[#e2e1dc] bg-[#fafaf8] focus:bg-white tabular-nums transition-all focus:outline-none focus:ring-3 focus:ring-[#111214]/8 focus:border-[#111214]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-stone-700 mb-1">Transaction ID</label>
          <input
            type="text"
            value={extracted.transactionId}
            onChange={(e) => onChangeField('transactionId', e.target.value)}
            placeholder="Enter UPI / Bank Ref ID"
            className={`w-full h-9 px-3 text-sm rounded-lg border bg-[#fafaf8] focus:bg-white font-mono transition-all focus:outline-none focus:ring-3 ${
              isDuplicateTxn
                ? 'border-rose-400 focus:border-rose-600 focus:ring-rose-500/15'
                : 'border-[#e2e1dc] focus:border-[#111214] focus:ring-[#111214]/8'
            }`}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-stone-700 mb-1">Transaction Date</label>
          <input
            type="date"
            value={extracted.transactionDate}
            onChange={(e) => onChangeField('transactionDate', e.target.value)}
            className="w-full h-9 px-3 text-sm rounded-lg border border-[#e2e1dc] bg-[#fafaf8] focus:bg-white tabular-nums transition-all focus:outline-none focus:ring-3 focus:ring-[#111214]/8 focus:border-[#111214]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-stone-700 mb-1">Payment Method</label>
          <select
            value={extracted.paymentMethod}
            onChange={(e) => onChangeField('paymentMethod', e.target.value)}
            className="w-full h-9 px-3 text-sm rounded-lg border border-[#e2e1dc] bg-[#fafaf8] focus:bg-white transition-all focus:outline-none focus:ring-3 focus:ring-[#111214]/8 focus:border-[#111214]"
          >
            <option value="UPI">UPI</option>
            <option value="Bank Transfer">Bank Transfer</option>
            <option value="Cash">Cash</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-stone-700 mb-1">Sender Name</label>
          <input
            type="text"
            value={extracted.senderName}
            onChange={(e) => onChangeField('senderName', e.target.value)}
            placeholder="UPI payer / guardian name"
            className="w-full h-9 px-3 text-sm rounded-lg border border-[#e2e1dc] bg-[#fafaf8] focus:bg-white transition-all focus:outline-none focus:ring-3 focus:ring-[#111214]/8 focus:border-[#111214]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-stone-700 mb-1">
            Reconciliation Status
          </label>
          <select
            value={extracted.paymentStatus}
            onChange={(e) => onChangeField('paymentStatus', e.target.value)}
            className="w-full h-9 px-3 text-sm rounded-lg border border-[#e2e1dc] bg-[#fafaf8] focus:bg-white transition-all focus:outline-none focus:ring-3 focus:ring-[#111214]/8 focus:border-[#111214]"
          >
            <option value="needs_verification">Needs verification (Recommended)</option>
            <option value="recorded">Recorded (Desk entry)</option>
          </select>
        </div>
      </div>
    </Card>
  );
}
