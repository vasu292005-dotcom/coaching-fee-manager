import { RefreshCw, Sparkles, Trash2, UploadCloud } from 'lucide-react';
import { useRef, useState } from 'react';
import { ADD_PAYMENT_SAMPLE_PRESETS } from '../../data/mockScreenshots';
import { storageService } from '../../services/storageService';
import { Button } from '../common/Button';
import { Card, CardHeader } from '../common/Card';

export function ScreenshotUploadSection({
  imagePreview,
  fileName,
  screenshotPath,
  fileSizeBytes,
  uploadProgress,
  isUploading,
  isAnalyzing,
  hasAnalysis,
  onSelectFile,
  onSelectPreset,
  onRemoveImage,
  onAnalyze,
}) {
  const fileInputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [fileError, setFileError] = useState('');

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
    fileSizeBytes > 0 ? `${(fileSizeBytes / 1024).toFixed(0)} KB` : 'Mock sample image';

  return (
    <Card>
      <CardHeader
        title="1. Screenshot Upload &amp; Mock Analysis"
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
            validateAndLoad(e.dataTransfer.files);
          }}
          className={`rounded-xl border-2 border-dashed p-8 text-center transition-all bg-slate-50/60 ${
            dragging
              ? 'border-indigo-500 bg-indigo-50/50 scale-[0.995]'
              : 'border-slate-300/90 hover:border-indigo-400 hover:bg-slate-50'
          }`}
        >
          <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200/90 text-indigo-600 flex items-center justify-center mx-auto mb-3 shadow-xs">
            <UploadCloud className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold text-slate-900">
            Drag and drop WhatsApp screenshot here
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
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col items-center">
            <img
              src={imagePreview}
              alt={fileName || 'Uploaded WhatsApp screenshot'}
              className="max-h-[420px] w-auto rounded-lg shadow-xs object-contain"
            />
            <p className="text-xs text-slate-500 mt-3 truncate max-w-full">
              {fileName} · {formattedSize}
            </p>
            {screenshotPath && (
              <p className="text-[11px] font-mono text-slate-400 mt-1 truncate max-w-full">
                Private path: {screenshotPath}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Replace
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-red-600 hover:bg-red-50 hover:text-red-700"
                onClick={() => {
                  setFileError('');
                  onRemoveImage();
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove
              </Button>
            </div>

            <Button
              type="button"
              variant="dark"
              disabled={isUploading || isAnalyzing}
              onClick={onAnalyze}
            >
              <Sparkles className="w-4 h-4 text-emerald-400" />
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

      {/* Clearly Labelled Mock Sample Presets */}
      <div className="mt-4 pt-4 border-t border-slate-200/80 space-y-2">
        <p className="text-xs font-medium text-slate-600">
          Mock Demo Presets (no live AI API connected):
        </p>
        <div className="flex flex-wrap gap-2">
          {ADD_PAYMENT_SAMPLE_PRESETS.map((preset) => (
            <Button
              key={preset.id}
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                setFileError('');
                onSelectPreset(preset);
              }}
            >
              {preset.label}
            </Button>
          ))}
        </div>
      </div>
    </Card>
  );
}
