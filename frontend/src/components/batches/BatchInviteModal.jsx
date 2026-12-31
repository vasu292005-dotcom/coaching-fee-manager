import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Link2,
  MessageCircle,
  RefreshCw,
  Share2,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { batchService, formatTime12h } from '../../services/batchService';
import { formatINR } from '../../utils/currency';
import { getFeePatternMeta } from '../../utils/feeCalculator';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';
import { downloadBatchInvitePhotoPng } from '../../utils/inviteCardPng';
import { BatchInvitePhotoCard } from './BatchInvitePhotoCard';

const PUBLIC_PRODUCTION_ORIGIN = 'https://coaching-fee-manager.vercel.app';

function resolvePublicInviteOrigin() {
  const configured = String(import.meta.env.VITE_PUBLIC_SITE_URL || '')
    .trim()
    .replace(/\/+$/, '');
  if (configured) return configured;
  if (typeof window === 'undefined') return PUBLIC_PRODUCTION_ORIGIN;
  const { origin, hostname } = window.location;
  // Never share Vercel preview URLs (they show a "Log in to Vercel" wall).
  if (hostname.endsWith('.vercel.app') && hostname !== 'coaching-fee-manager.vercel.app') {
    return PUBLIC_PRODUCTION_ORIGIN;
  }
  return origin;
}

export function BatchInviteModal({ batch, isOpen, onClose, onInviteUpdated, onToast }) {
  const [inviteState, setInviteState] = useState({ batchId: null, data: null, error: '' });
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [actionError, setActionError] = useState('');
  const [copied, setCopied] = useState(false);

  const batchId = batch?.id || null;

  useEffect(() => {
    if (!isOpen || !batchId) return undefined;
    let active = true;

    batchService
      .getBatchInvite(batchId)
      .then((data) => {
        if (!active) return;
        setInviteState({ batchId, data, error: '' });
        onInviteUpdated?.(batchId, data);
      })
      .catch((err) => {
        if (!active) return;
        setInviteState({
          batchId,
          data: null,
          error: err?.message || 'Unable to load this batch registration link.',
        });
      });

    return () => {
      active = false;
    };
  }, [isOpen, batchId, onInviteUpdated]);

  if (!batch) return null;

  const isCurrentBatch = inviteState.batchId === batch.id;
  const invite = isCurrentBatch ? inviteState.data : null;
  const loading = Boolean(isOpen && !isCurrentBatch);
  const error = actionError || (isCurrentBatch ? inviteState.error : '');

  const origin = resolvePublicInviteOrigin();
  const batchCode = invite?.batch_code || batch.batchCode || batch.id.toUpperCase();
  const centreName = invite?.centre_name || 'Your Teacher';
  // Always use `/?join=<token>` so Vercel serves `index.html` with HTTP 200 (never 404).
  const inviteUrl = invite?.invite_token ? `${origin}/?join=${encodeURIComponent(invite.invite_token)}` : '';
  const timeRange = `${formatTime12h(batch.startTime)} – ${formatTime12h(batch.endTime)}`;
  const feeSuffix = getFeePatternMeta(batch.feePattern).shortSuffix;
  const shareMessage = inviteUrl
    ? `*${centreName}* is inviting you to join *${batch.name}*!\nBatch Code: *${batchCode}*\nClass: ${batch.classLevel}\nSchedule: ${(batch.daysOfClasses || []).join(', ') || 'As scheduled'} · ${timeRange}\nFee: ${formatINR(batch.monthlyFee)}${feeSuffix}\n\nOpen this link to fill your details (no login required):\n${inviteUrl}`
    : '';
  const waShareHref = shareMessage
    ? `https://wa.me/?text=${encodeURIComponent(shareMessage)}`
    : '#';

  const handleCopy = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      onToast?.({
        type: 'success',
        title: 'Invite link copied',
        message: `Share this link with students to join ${batch.name} (${batchCode}).`,
      });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onToast?.({
        type: 'error',
        title: 'Copy failed',
        message: 'Please copy the link manually from the box.',
      });
    }
  };

  const handleDownloadPhoto = async () => {
    setDownloading(true);
    try {
      await downloadBatchInvitePhotoPng({
        centreName,
        batchName: batch.name,
        batchCode,
        classLevel: batch.classLevel,
        daysOfClasses: batch.daysOfClasses,
        startTime: batch.startTime,
        endTime: batch.endTime,
        monthlyFee: batch.monthlyFee,
        feePattern: batch.feePattern,
      });
      onToast?.({
        type: 'success',
        title: 'Invite photo downloaded',
        message: `PNG banner for ${batchCode} saved. Attach it in WhatsApp with the link.`,
      });
    } catch (err) {
      onToast?.({
        type: 'error',
        title: 'Could not download photo',
        message: err?.message || 'Unable to generate PNG invite card.',
      });
    } finally {
      setDownloading(false);
    }
  };

  const handleNativeShare = async () => {
    if (!inviteUrl || !navigator.share) return;
    try {
      await navigator.share({
        title: `${centreName} invites you to ${batch.name} (${batchCode})`,
        text: shareMessage,
        url: inviteUrl,
      });
    } catch {
      // User dismissed share sheet
    }
  };

  const handleToggleEnabled = async () => {
    if (!invite) return;
    setSaving(true);
    setActionError('');
    try {
      const updated = await batchService.updateBatchInvite(batch.id, !invite.invite_enabled);
      setInviteState({ batchId: batch.id, data: updated, error: '' });
      onInviteUpdated?.(batch.id, updated);
      onToast?.({
        type: 'info',
        title: updated.invite_enabled ? 'Invite link enabled' : 'Invite link paused',
        message: updated.invite_enabled
          ? `Students can now join ${batch.name} using this link.`
          : 'New registrations via this link are paused until re-enabled.',
      });
    } catch (err) {
      setActionError(err?.message || 'Unable to update invite link status.');
    } finally {
      setSaving(false);
    }
  };

  const handleRegenerate = async () => {
    const ok = window.confirm(
      `Generate a new invite link for ${batch.name}? The old link will stop working immediately.`,
    );
    if (!ok) return;
    setSaving(true);
    setActionError('');
    try {
      const updated = await batchService.regenerateBatchInvite(batch.id);
      setInviteState({ batchId: batch.id, data: updated, error: '' });
      onInviteUpdated?.(batch.id, updated);
      setCopied(false);
      onToast?.({
        type: 'success',
        title: 'Invite link regenerated',
        message: 'Old link disabled. Share the new link with your students.',
      });
    } catch (err) {
      setActionError(err?.message || 'Unable to regenerate invite link.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Share Batch Invitation"
      subtitle={`${batch.name} · Code ${batchCode} · Students fill the form with zero login required.`}
    >
      <div className="space-y-4">
        <BatchInvitePhotoCard
          compact
          centreName={centreName}
          batchName={batch.name}
          batchCode={batchCode}
          classLevel={batch.classLevel}
          stream={batch.stream}
          daysOfClasses={batch.daysOfClasses}
          startTime={batch.startTime}
          endTime={batch.endTime}
          room={batch.room}
          monthlyFee={batch.monthlyFee}
          feePattern={batch.feePattern}
        />

        <div className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-950">
          <ShieldCheck className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong>Direct in-website form (no login):</strong> Students only see this invitation and
            fill their details to join <strong>{batch.name}</strong>.
          </p>
        </div>

        {loading && (
          <div className="p-5 text-center text-xs text-stone-600 border border-[#e6e5e0] rounded-xl bg-[#fafaf8]">
            Preparing secure batch invite link...
          </div>
        )}

        {!loading && error && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800"
          >
            {error}
          </div>
        )}

        {!loading && invite && (
          <>
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="batch-invite-url"
                  className="text-xs font-semibold text-[#111214] inline-flex items-center gap-1.5"
                >
                  <Link2 className="w-3.5 h-3.5 text-stone-500" aria-hidden="true" />
                  Student Registration Link
                </label>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                    invite.invite_enabled
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-amber-50 text-amber-800 border border-amber-200'
                  }`}
                >
                  {invite.invite_enabled ? 'Active' : 'Paused'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <input
                  id="batch-invite-url"
                  type="text"
                  readOnly
                  value={inviteUrl}
                  onFocus={(e) => e.target.select()}
                  className="flex-1 min-w-0 h-10 px-3 rounded-xl border border-[#e2e1dc] bg-[#fafaf8] text-xs font-mono text-[#111214] focus:outline-none focus:ring-2 focus:ring-[#111214]"
                />
                <Button size="sm" onClick={handleCopy} className="shrink-0 h-10">
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      Copy
                    </>
                  )}
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <a
                href={waShareHref}
                target="_blank"
                rel="noreferrer"
                className={`inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl text-xs font-semibold transition-colors ${
                  invite.invite_enabled
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'bg-stone-200 text-stone-500 pointer-events-none'
                }`}
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                Share on WhatsApp
              </a>

              <Button
                variant="secondary"
                disabled={downloading}
                onClick={handleDownloadPhoto}
                className="h-10"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                {downloading ? 'Creating PNG...' : 'Download Invite Photo'}
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <a
                href={inviteUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 h-9 px-3 rounded-xl text-xs font-semibold bg-white border border-[#e2e1dc] text-[#111214] hover:bg-stone-50 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                Open Registration Form
              </a>
              {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!invite.invite_enabled}
                  onClick={handleNativeShare}
                  className="h-9"
                >
                  <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                  More Share Options
                </Button>
              )}
            </div>

            <div className="pt-3 border-t border-[#f1f0ec] flex flex-wrap items-center justify-between gap-2">
              <Button variant="secondary" size="sm" disabled={saving} onClick={handleToggleEnabled}>
                {invite.invite_enabled ? 'Pause Link' : 'Re-enable Link'}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={saving}
                onClick={handleRegenerate}
                className="text-stone-700"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${saving ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                Regenerate Link
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
