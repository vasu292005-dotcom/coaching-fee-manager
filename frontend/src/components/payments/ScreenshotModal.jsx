import { AlertTriangle, FileImage, Lock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { storageService } from '../../services/storageService';
import { formatINR } from '../../utils/currency';
import { formatDate, formatMonthKey } from '../../utils/date';
import { Badge } from '../common/Badge';
import { LoadingState } from '../common/LoadingState';
import { Modal } from '../common/Modal';

function ScreenshotPreviewBody({ payment }) {
  const [signedUrl, setSignedUrl] = useState(() => payment.screenshotUrl || null);
  const [loadingUrl, setLoadingUrl] = useState(
    () => Boolean(!payment.screenshotUrl && payment.screenshotPath),
  );
  const [urlError, setUrlError] = useState('');

  useEffect(() => {
    if (payment.screenshotUrl || !payment.screenshotPath) return undefined;
    let active = true;

    storageService
      .getSignedScreenshotUrl(payment.screenshotPath)
      .then((url) => {
        if (active) setSignedUrl(url);
      })
      .catch((err) => {
        if (active) setUrlError(err?.message || 'Unable to load private screenshot.');
      })
      .finally(() => {
        if (active) setLoadingUrl(false);
      });

    return () => {
      active = false;
    };
  }, [payment.screenshotUrl, payment.screenshotPath]);

  if (loadingUrl) {
    return <LoadingState message="Generating short-lived signed URL..." />;
  }
  if (urlError) {
    return (
      <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
        {urlError}
      </div>
    );
  }
  if (signedUrl) {
    return (
      <div className="flex justify-center bg-slate-100 rounded-xl border border-slate-200 p-4">
        <img
          src={signedUrl}
          alt={`Screenshot for ${payment.paymentId || payment.receiptNo}`}
          className="max-h-[440px] w-auto rounded-lg shadow-xs object-contain"
        />
      </div>
    );
  }
  return (
    <div className="py-10 text-center bg-slate-50 rounded-xl border border-dashed border-slate-300 text-xs text-slate-500">
      <FileImage className="w-6 h-6 mx-auto mb-2 text-slate-400" />
      No screenshot attached to this transaction.
    </div>
  );
}

export function ScreenshotModal({ payment, student, batch, onClose }) {
  if (!payment) return null;

  return (
    <Modal
      isOpen={Boolean(payment)}
      onClose={onClose}
      title={`Payment Screenshot · ${payment.paymentId || payment.receiptNo}`}
      subtitle={`${student?.name || 'Student'} (${batch?.name || 'Batch'}) · ${formatMonthKey(payment.monthKey)}`}
      maxWidth="max-w-xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
          <div className="space-y-0.5">
            <p className="font-semibold text-slate-900 tabular-nums">
              {formatINR(payment.amount)} · Txn ID: {payment.utr || '—'}
            </p>
            <p className="text-slate-500">
              {formatDate(payment.paidDate)} · Recorded by {payment.recordedBy || 'Staff'}
            </p>
          </div>
          <Badge variant={payment.status} />
        </div>

        <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            An uploaded WhatsApp screenshot is supporting evidence only and does not automatically
            mark a payment as <strong>Reconciled</strong>. Confirm the Transaction ID in your bank
            statement before reconciling.
          </span>
        </div>

        {payment.screenshotPath && (
          <div className="flex items-center gap-2 text-[11px] font-mono text-slate-500 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">
            <Lock className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span className="truncate">Private object: {payment.screenshotPath}</span>
          </div>
        )}

        <ScreenshotPreviewBody key={payment.id} payment={payment} />
      </div>
    </Modal>
  );
}
