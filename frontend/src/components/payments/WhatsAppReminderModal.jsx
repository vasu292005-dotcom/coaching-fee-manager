import { Copy, ExternalLink, Phone } from 'lucide-react';
import { feeService } from '../../services/feeService';
import { formatINR } from '../../utils/currency';
import { formatMonthKey } from '../../utils/date';
import { toTelHref } from '../../utils/validators';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';

export function WhatsAppReminderModal({ due, settings, onClose, onCopied }) {
  if (!due) return null;

  const message = feeService.buildWhatsAppReminderText(settings.whatsappReminderTemplate, {
    guardianName: due.guardianName,
    studentName: due.studentName,
    batchName: due.batchName,
    amount: formatINR(due.pending),
    month: formatMonthKey(due.monthKey),
    upiId: settings.upiId,
    centreName: settings.centreName,
  });

  const cleanedDigits = String(due.guardianPhone || '').replace(/\D/g, '');
  const waHref = `https://wa.me/${cleanedDigits.length === 10 ? `91${cleanedDigits}` : cleanedDigits}?text=${encodeURIComponent(message)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      onCopied();
    } catch {
      onCopied();
    }
  };

  return (
    <Modal
      isOpen={Boolean(due)}
      onClose={onClose}
      title="Send WhatsApp Fee Reminder"
      subtitle={`To ${due.guardianName} (${due.guardianPhone})`}
    >
      <div className="space-y-4">
        <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-sm text-slate-800 whitespace-pre-line">
          {message}
        </div>

        <div className="flex flex-wrap justify-end gap-2.5">
          <a
            href={toTelHref(due.guardianPhone)}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg text-sm font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            <Phone className="w-4 h-4 text-slate-500" />
            Call Parent
          </a>
          <Button variant="secondary" onClick={handleCopy}>
            <Copy className="w-4 h-4" />
            Copy Message
          </Button>
          <a
            href={waHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 h-9 px-3.5 rounded-lg text-sm font-medium bg-emerald-600 text-white hover:bg-emerald-700"
          >
            <ExternalLink className="w-4 h-4" />
            Open WhatsApp
          </a>
        </div>
      </div>
    </Modal>
  );
}
