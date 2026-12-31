import { formatTime12h } from '../services/batchService';
import { formatINR } from './currency';
import { getFeePatternMeta } from './feeCalculator';

/**
 * Render the Batch Invitation card to a crisp 1200x630 PNG image for sharing on WhatsApp.
 */
export async function downloadBatchInvitePhotoPng({
  centreName,
  batchName,
  batchCode,
  classLevel,
  daysOfClasses = [],
  startTime,
  endTime,
  monthlyFee,
  feePattern = 'monthly',
}) {
  const width = 1200;
  const height = 630;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported in this browser.');

  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(0.55, '#111214');
  grad.addColorStop(1, '#064e3b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = 'rgba(16, 185, 129, 0.12)';
  ctx.beginPath();
  ctx.arc(1080, 110, 220, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(52, 211, 153, 0.08)';
  ctx.beginPath();
  ctx.arc(140, 540, 260, 0, Math.PI * 2);
  ctx.fill();

  const drawRoundRect = (x, y, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };

  drawRoundRect(64, 60, 1072, 510, 32);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.stroke();

  drawRoundRect(108, 106, 360, 44, 22);
  ctx.fillStyle = 'rgba(16, 185, 129, 0.2)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.5)';
  ctx.stroke();

  ctx.fillStyle = '#6ee7b7';
  ctx.font = '700 18px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText('OFFICIAL BATCH INVITATION', 136, 134);

  ctx.fillStyle = '#d6d3d1';
  ctx.font = '500 28px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText(`${centreName || 'Your Teacher'} is inviting you to join`, 108, 206, 980);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 58px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText(batchName || 'Coaching Batch', 108, 282, 980);

  drawRoundRect(108, 324, 430, 108, 20);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  ctx.fillStyle = '#57534e';
  ctx.font = '700 16px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText('BATCH CODE', 136, 362);

  ctx.fillStyle = '#111214';
  ctx.font = '800 40px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(String(batchCode || 'BATCH').toUpperCase(), 136, 412, 380);

  drawRoundRect(568, 324, 524, 108, 20);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.stroke();

  const feeSuffix = getFeePatternMeta(feePattern).shortSuffix;
  const feeText = `${formatINR(monthlyFee)}${feeSuffix}`;
  const timeRange = `${formatTime12h(startTime)} – ${formatTime12h(endTime)}`;
  const daysText = (daysOfClasses || []).join(', ') || 'Schedule TBD';

  ctx.fillStyle = '#a8a29e';
  ctx.font = '600 19px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText(`Class ${classLevel || ''}  ·  ${feeText}`, 598, 364, 464);

  ctx.fillStyle = '#f5f5f4';
  ctx.font = '600 21px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText(`${daysText} · ${timeRange}`, 598, 405, 464);

  const btnGrad = ctx.createLinearGradient(108, 0, 620, 0);
  btnGrad.addColorStop(0, '#10b981');
  btnGrad.addColorStop(1, '#059669');
  drawRoundRect(108, 476, 520, 52, 14);
  ctx.fillStyle = btnGrad;
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 21px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText('Tap link to fill your details — no login required', 136, 509);

  const safeFileName = `invite-${String(batchCode || 'batch')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')}.png`;

  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = safeFileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
