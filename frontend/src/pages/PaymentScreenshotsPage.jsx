import { ScanLine } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ExtractionPreviewCard } from '../components/ai-extractor/ExtractionPreviewCard';
import { ScreenshotDropzone } from '../components/ai-extractor/ScreenshotDropzone';
import { Badge } from '../components/common/Badge';
import { EmptyState } from '../components/common/EmptyState';
import { PageHeader } from '../components/layout/PageHeader';
import { useAuth } from '../hooks/useAuth';
import { useCoachingData } from '../hooks/useCoachingData';
import { usePermissions } from '../hooks/usePermissions';
import { useToast } from '../hooks/useToast';
import { aiExtractorService } from '../services/aiExtractorService';
import { formatINR } from '../utils/currency';

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function PaymentScreenshotsPage() {
  const { user } = useAuth();
  const { canApproveScreenshots } = usePermissions();
  const {
    screenshots,
    students,
    payments,
    addScreenshotItem,
    verifyScreenshotAndPostPayment,
    rejectScreenshot,
  } = useCoachingData();
  const { addToast } = useToast();

  const [statusTab, setStatusTab] = useState('needs_review');
  const [selectedId, setSelectedId] = useState(screenshots[0]?.id || null);
  const [extracting, setExtracting] = useState(false);

  const filteredQueue = useMemo(() => {
    if (statusTab === 'all') return screenshots;
    return screenshots.filter((s) => s.status === statusTab);
  }, [screenshots, statusTab]);

  const activeItem =
    filteredQueue.find((s) => s.id === selectedId) || filteredQueue[0] || null;

  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);

  const handleUploadFile = async (file) => {
    setExtracting(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const result = await aiExtractorService.extractFromUploadedFile({
        file,
        fileDataUrl: dataUrl,
        students,
      });

      const newItem = {
        id: `scr-${Date.now()}`,
        fileName: result.fileName,
        uploadedAt: new Date().toISOString(),
        uploadedBy: user?.name || 'Staff',
        senderPhone: 'Uploaded Screenshot',
        status: 'needs_review',
        confidence: result.confidence,
        imageUrl: result.imageUrl,
        extracted: result.extracted,
        notes: 'AI-extracted fields ready for verification.',
      };

      addScreenshotItem(newItem);
      setStatusTab('needs_review');
      setSelectedId(newItem.id);
      addToast({
        type: 'success',
        title: 'AI extraction complete',
        message: `Extracted ${formatINR(result.extracted.amount)} (UTR ${result.extracted.utr}).`,
      });
    } finally {
      setExtracting(false);
    }
  };

  const handleLoadSamplePreset = async (preset) => {
    setExtracting(true);
    try {
      const result = await aiExtractorService.extractFromUploadedFile({
        file: { name: preset.fileName },
        fileDataUrl: preset.imageUrl,
        students,
        presetExtraction: preset.simulatedExtraction,
      });

      const newItem = {
        id: `scr-${Date.now()}`,
        fileName: result.fileName,
        uploadedAt: new Date().toISOString(),
        uploadedBy: user?.name || 'Staff',
        senderPhone: preset.senderPhone,
        status: 'needs_review',
        confidence: result.confidence,
        imageUrl: result.imageUrl,
        extracted: result.extracted,
        notes: 'Simulated Gemini Vision extraction from sample WhatsApp receipt.',
      };

      addScreenshotItem(newItem);
      setStatusTab('needs_review');
      setSelectedId(newItem.id);
      addToast({
        type: 'success',
        title: 'WhatsApp receipt extracted',
        message: `${result.extracted.payerName} · ${formatINR(result.extracted.amount)}`,
      });
    } finally {
      setExtracting(false);
    }
  };

  const handleApprove = (screenshotId, fields) => {
    const posted = verifyScreenshotAndPostPayment(screenshotId, fields);
    if (posted) {
      addToast({
        type: 'success',
        title: 'Payment verified & posted',
        message: `Receipt ${posted.receiptNo} (${formatINR(posted.amount)}) added to fee ledger.`,
      });
    }
  };

  const handleReject = (screenshotId) => {
    rejectScreenshot(screenshotId, 'Flagged as invalid or unreadable screenshot.');
    addToast({ type: 'info', title: 'Screenshot rejected' });
  };

  const needsReviewCount = screenshots.filter((s) => s.status === 'needs_review').length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="WhatsApp Payment Screenshots & AI Extractor"
        description="Upload parent UPI screenshots from WhatsApp to auto-extract amount, UTR, date, and student match."
      />

      <ScreenshotDropzone
        extracting={extracting}
        onUploadFile={handleUploadFile}
        onLoadSamplePreset={handleLoadSamplePreset}
      />

      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
        {[
          { id: 'needs_review', label: `Needs Review (${needsReviewCount})` },
          { id: 'verified', label: 'Verified' },
          { id: 'all', label: `All (${screenshots.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusTab(tab.id)}
            className={`px-3.5 py-1.5 rounded-lg text-sm font-medium cursor-pointer transition-colors ${
              statusTab === tab.id
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filteredQueue.length === 0 ? (
        <EmptyState
          icon={ScanLine}
          title="No screenshots in this queue"
          description="Upload a WhatsApp payment screenshot above or switch tabs to view verified receipts."
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Queue Sidebar */}
          <div className="xl:col-span-4 space-y-2.5">
            {filteredQueue.map((item) => {
              const stu = studentMap.get(item.extracted?.matchedStudentId);
              const isSelected = activeItem?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-50/70 border-indigo-400 ring-1 ring-indigo-200'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {stu?.name || item.extracted?.payerName}
                      </p>
                      <p className="text-xs text-slate-500 truncate tabular-nums">
                        {formatINR(item.extracted?.amount)} · UTR {item.extracted?.utr}
                      </p>
                    </div>
                    <Badge variant={item.status} />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Detailed Inspector */}
          <div className="xl:col-span-8">
            {activeItem && (
              <ExtractionPreviewCard
                key={activeItem.id}
                item={activeItem}
                students={students}
                payments={payments}
                canApprove={canApproveScreenshots}
                onApprove={handleApprove}
                onReject={handleReject}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
