import { Sparkles, UploadCloud } from 'lucide-react';
import { useRef, useState } from 'react';
import { SAMPLE_UPLOAD_PRESETS } from '../../data/mockScreenshots';
import { Button } from '../common/Button';

export function ScreenshotDropzone({ extracting, onUploadFile, onLoadSamplePreset }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (files) => {
    const file = files?.[0];
    if (!file) return;
    onUploadFile(file);
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        className={`rounded-xl border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${
          dragging
            ? 'border-indigo-500 bg-indigo-50/70'
            : 'border-slate-300 hover:border-indigo-400 hover:bg-slate-50/70'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <div className="w-11 h-11 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3">
          <UploadCloud className="w-5 h-5" />
        </div>
        <p className="text-sm font-semibold text-slate-900">
          {extracting
            ? 'Running AI payment extraction...'
            : 'Drop WhatsApp payment screenshot here, or click to browse'}
        </p>
        <p className="text-xs text-slate-500 mt-1">
          Supports Google Pay, PhonePe, Paytm &amp; BHIM screenshots (simulated Gemini Vision mode)
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <span className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
          Try instant sample WhatsApp receipts:
        </span>
        <div className="flex flex-wrap gap-2">
          {SAMPLE_UPLOAD_PRESETS.map((preset) => (
            <Button
              key={preset.fileName}
              size="sm"
              variant="secondary"
              disabled={extracting}
              onClick={() => onLoadSamplePreset(preset)}
            >
              {preset.label}
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}
