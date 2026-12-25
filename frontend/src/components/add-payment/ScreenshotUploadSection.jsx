import { RefreshCw, ShieldAlert, Sparkles, Trash2, UploadCloud } from 'lucide-react';
import { useRef, useState } from 'react';
import { ADD_PAYMENT_SAMPLE_PRESETS } from '../../data/mockScreenshots';
import { storageService } from '../../services/storageService';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { Card, CardHeader } from '../common/Card';
import { DepthCarousel } from '../common/DepthCarousel';

export function ScreenshotUploadSection({
  imagePreview,
  fileName,
  screenshotPath,
  fileSizeBytes,
  uploadProgress,
  isUploading,
  isAnalyzing,
  hasAnalysis,
  duplicateScreenshotMatch = null,
  onSelectFile,
  onSelectPreset,
  onRemoveImage,
  onAnalyze,
}) {
  const fileInputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [draggingCard, setDraggingCard] = useState(false);
  const [fileError, setFileError] = useState('');
  const [uploadConsent, setUploadConsent] = useState(false);

  const validateAndLoad = (files) => {
    const file = files?.[0];
    if (!file) return;

    const validation = storageService.validateScreenshotFile(file);
    if (!validation.valid) {
      setFileError(validation.error);
      return;
    }

    setFileError('');
    onSelectFile(file);
  };

  const formattedSize =
    fileSizeBytes > 0 ? `${(fileSizeBytes / 1024).toFixed(0)} KB` : 'Sample receipt preset';

  return (
    <Card>
      <CardHeader
        title="1. Screenshot Upload & Receipt Analysis"
        subtitle="Upload a WhatsApp conversation screenshot (JPG, JPEG, PNG, WEBP · max 5 MB)"
      />

      <input
        ref={fileInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          validateAndLoad(e.target.files);
          e.target.value = '';
        }}
      />

      {fileError && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {fileError}
        </div>
      )}

      {!imagePreview ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const presetId = e.dataTransfer?.getData('application/x-cfm-preset-id');
            if (presetId) {
              const matchedPreset = ADD_PAYMENT_SAMPLE_PRESETS.find((p) => p.id === presetId);
              if (matchedPreset) {
                setFileError('');
                onSelectPreset(matchedPreset);
                return;
              }
            }
            validateAndLoad(e.dataTransfer.files);
          }}
          className={`drag-lift-surface rounded-2xl border-2 border-dashed p-8 text-center bg-[#fafaf8] ${
            dragging
              ? 'is-drag-lifted border-emerald-600 bg-white'
              : 'border-[#dcdbd4] hover:border-[#111214]/40 hover:bg-white'
          }`}
        >
          <div
            className={`w-11 h-11 rounded-xl bg-white border border-[#e2e1dc] text-[#111214] flex items-center justify-center mx-auto mb-3 shadow-2xs transition-transform duration-200 ${
              dragging ? 'scale-110 -translate-y-1 text-emerald-700' : ''
            }`}
          >
            <UploadCloud className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-slate-900">
            {dragging
              ? 'Release to load WhatsApp receipt'
              : 'Drag and drop WhatsApp screenshot or sample card here'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Accepted formats: JPG, JPEG, PNG, WEBP (up to 5 MB)
          </p>
          <div className="mt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => fileInputRef.current?.click()}
            >
              Browse Files
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-[#e6e5e0] p-4 flex flex-col items-center">
            <img
              src={imagePreview}
              alt={
                fileName
                  ? `WhatsApp payment screenshot preview: ${fileName}`
                  : 'Uploaded WhatsApp payment screenshot preview'
              }
              className="max-h-[420px] w-auto rounded-lg shadow-xs object-contain"
            />
            <p className="text-xs text-stone-600 mt-3 truncate max-w-full">
              {fileName} · {formattedSize}
            </p>
            {screenshotPath && (
              <p className="text-[11px] font-mono text-stone-600 mt-1 truncate max-w-full">
                Private path: {screenshotPath}
              </p>
            )}
          </div>

          {duplicateScreenshotMatch && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-xs text-rose-900"
            >
              <ShieldAlert className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1 min-w-0">
                <p className="font-bold text-rose-900">
                  Screenshot Already Submitted ({duplicateScreenshotMatch.similarityPct}% match)
                </p>
                <p className="leading-relaxed">{duplicateScreenshotMatch.reason}</p>
                <p className="font-mono text-[11px] text-rose-800">
                  Previous record: {duplicateScreenshotMatch.paymentId} ·{' '}
                  {duplicateScreenshotMatch.studentName}
                  {duplicateScreenshotMatch.utr ? ` · UTR ${duplicateScreenshotMatch.utr}` : ''}
                  {duplicateScreenshotMatch.paidDate ? ` · ${duplicateScreenshotMatch.paidDate}` : ''}
                </p>
              </div>
            </div>
          )}

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#fafaf8] border border-[#e6e5e0] text-xs text-stone-700 cursor-pointer">
            <input
              type="checkbox"
              checked={uploadConsent}
              onChange={(e) => {
                setUploadConsent(e.target.checked);
                if (e.target.checked) setFileError('');
              }}
              className="mt-0.5 h-4 w-4 rounded border-stone-400 text-[#111214] focus:ring-2 focus:ring-[#111214] shrink-0"
            />
            <span className="leading-relaxed">
              I confirm this screenshot was shared solely for coaching fee verification and I
              consent to private AI receipt extraction.
            </span>
          </label>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Replace
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                onClick={() => {
                  setFileError('');
                  setUploadConsent(false);
                  onRemoveImage();
                }}
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Remove
              </Button>
            </div>

            <Button
              type="button"
              variant="dark"
              disabled={isUploading || isAnalyzing}
              onClick={() => {
                if (!uploadConsent) {
                  setFileError(
                    'Please check the screenshot verification consent box before running extraction.',
                  );
                  return;
                }
                setFileError('');
                onAnalyze();
              }}
            >
              <Sparkles className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              {isAnalyzing
                ? 'Analysing Screenshot...'
                : hasAnalysis
                  ? 'Re-Analyse Screenshot'
                  : 'Analyse Screenshot'}
            </Button>
          </div>
        </div>
      )}

      {/* Upload / Processing Progress */}
      {(isUploading || isAnalyzing || (uploadProgress > 0 && uploadProgress <= 100 && imagePreview)) && (
        <div className="mt-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-600 font-medium">
              {isUploading
                ? 'Reading image...'
                : isAnalyzing
                  ? 'Simulating mock AI extraction...'
                  : 'Screenshot ready'}
            </span>
            <span className="font-semibold text-slate-800 tabular-nums">{uploadProgress}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
            <div
              className={`h-full transition-all duration-150 rounded-full ${
                uploadProgress === 100 ? 'bg-emerald-600' : 'bg-slate-900'
              }`}
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        </div>
      )}

      {/* Interactive 3D Carousel Depth for Sample Receipts (supports Drag Lift into dropzone) */}
      <div className="mt-5 pt-4 border-t border-slate-200/80 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-slate-600">
            Sample Receipt Deck (click Load or drag card into dropzone):
          </p>
          <span className="text-[10px] font-mono uppercase tracking-wider text-stone-500">
            3D Depth
          </span>
        </div>

        <DepthCarousel
          items={ADD_PAYMENT_SAMPLE_PRESETS}
          ariaLabel="Sample WhatsApp UPI receipts carousel"
          renderItem={(preset, { isActive }) => (
            <div
              draggable={isActive}
              onDragStart={(e) => {
                if (!e.dataTransfer) return;
                setDraggingCard(true);
                e.dataTransfer.setData('application/x-cfm-preset-id', preset.id);
                e.dataTransfer.effectAllowed = 'copy';
              }}
              onDragEnd={() => setDraggingCard(false)}
              className={`drag-lift-surface rounded-2xl border border-[#e2e1dc] bg-white p-3.5 shadow-[0_12px_28px_-12px_rgba(17,18,20,0.18)] ${
                isActive ? 'cursor-grab active:cursor-grabbing' : ''
              } ${draggingCard && isActive ? 'opacity-75 scale-98' : ''}`}
            >
              <div className="flex items-start gap-3">
                <img
                  src={preset.imageUrl}
                  alt={preset.label}
                  className="w-14 h-20 rounded-lg object-cover border border-[#e6e5e0] shrink-0 bg-[#fafaf8]"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <Badge
                      variant={preset.mockExtraction.classLevel || '11th'}
                      showDot={false}
                      className="text-[10px] py-0 px-1.5"
                    />
                    <span className="text-[11px] font-mono font-bold text-emerald-700 tabular-nums">
                      ₹{Number(preset.mockExtraction.amount || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[#111214] line-clamp-2 leading-snug">
                    {preset.label}
                  </p>
                  <p className="text-[11px] text-stone-500 truncate">
                    {preset.mockExtraction.studentName || 'Ambiguous match'} ·{' '}
                    {preset.mockExtraction.batchName}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2 pt-2 border-t border-[#f1f0ec]">
                <span className="text-[10px] font-mono text-stone-500 truncate">
                  {preset.mockExtraction.transactionId || 'UTR Missing'}
                </span>
                <Button
                  type="button"
                  size="xs"
                  variant={isActive ? 'primary' : 'secondary'}
                  onClick={(e) => {
                    e.stopPropagation();
                    setFileError('');
                    onSelectPreset(preset);
                  }}
                >
                  Load Receipt
                </Button>
              </div>
            </div>
          )}
        />
      </div>
    </Card>
  );
}
