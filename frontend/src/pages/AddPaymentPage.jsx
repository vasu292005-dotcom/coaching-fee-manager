import { Plus, UploadCloud } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExtractedDetailsSection } from '../components/add-payment/ExtractedDetailsSection';
import { FeeAllocationSection } from '../components/add-payment/FeeAllocationSection';
import { PaymentConfirmationSection } from '../components/add-payment/PaymentConfirmationSection';
import { ScreenshotUploadSection } from '../components/add-payment/ScreenshotUploadSection';
import { StudentMatchingSection } from '../components/add-payment/StudentMatchingSection';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { CheckmarkDraw } from '../components/common/CheckmarkDraw';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingState } from '../components/common/LoadingState';
import { PageHeader } from '../components/layout/PageHeader';
import { env } from '../config/env';
import { useAuth } from '../hooks/useAuth';
import { useCoachingData } from '../hooks/useCoachingData';
import { useFeatureFlags } from '../hooks/useFeatureFlags';
import { usePermissions } from '../hooks/usePermissions';
import { useToast } from '../hooks/useToast';
import { aiExtractorService, findMatchingStudents } from '../services/aiExtractorService';
import { feeService } from '../services/feeService';
import { storageService } from '../services/storageService';
import { formatINR } from '../utils/currency';
import { formatMonthKey } from '../utils/date';
import { ACTIVE_SESSION_MONTHS, getStudentMonthFeeStatus } from '../utils/feeCalculator';
import {
  computeImageFingerprint,
  findDuplicateScreenshotMatch,
} from '../utils/imageFingerprint';

const EMPTY_EXTRACTED = {
  studentName: '',
  classLevel: '',
  batchName: '',
  classDays: '',
  amount: '',
  transactionId: '',
  transactionDate: '2026-12-16',
  paymentStatus: 'needs_verification',
  senderName: '',
  paymentMethod: 'UPI',
};

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function buildAutoAllocations(outstandingMonths, totalAmount, paymentDate = '2026-12-16') {
  let remaining = Math.max(0, Number(totalAmount) || 0);
  const next = {};
  const paymentMonthKey = String(paymentDate || '').slice(0, 7);

  // Suggest & prioritize the payment date's month first if it is outstanding,
  // then allocate any remaining balance chronologically across older outstanding months.
  const ordered = [...outstandingMonths].sort((a, b) => {
    if (a.monthKey === paymentMonthKey) return -1;
    if (b.monthKey === paymentMonthKey) return 1;
    return a.monthKey.localeCompare(b.monthKey);
  });

  ordered.forEach((m) => {
    if (remaining <= 0) return;
    const alloc = Math.min(m.pending, remaining);
    if (alloc > 0) {
      next[m.monthKey] = alloc;
      remaining -= alloc;
    }
  });
  return next;
}

export function AddPaymentPage() {
  const { user, accessToken } = useAuth();
  const { flags } = useFeatureFlags();
  const { canRecordPayments, canViewPayments } = usePermissions();
  const {
    students,
    batches,
    payments,
    screenshots,
    settings,
    recordAllocatedPayment,
    addScreenshotItem,
    refreshData,
  } = useCoachingData();
  const { addToast } = useToast();

  const [selectedFile, setSelectedFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [screenshotPath, setScreenshotPath] = useState('');
  const [uploadId, setUploadId] = useState(null);
  const [fileName, setFileName] = useState('');
  const [fileSizeBytes, setFileSizeBytes] = useState(0);
  const [presetData, setPresetData] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [analysisError, setAnalysisError] = useState('');
  const [confirmError, setConfirmError] = useState('');
  const [hasAnalysis, setHasAnalysis] = useState(false);

  const [confidence, setConfidence] = useState(0);
  const [extractionWarnings, setExtractionWarnings] = useState([]);
  const [extracted, setExtracted] = useState(EMPTY_EXTRACTED);
  const [backendCandidates, setBackendCandidates] = useState(null);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [allocationsMap, setAllocationsMap] = useState({});
  const [confirmedResult, setConfirmedResult] = useState(null);
  const [imageFingerprint, setImageFingerprint] = useState(null);
  const [duplicateScreenshotMatch, setDuplicateScreenshotMatch] = useState(null);

  const resetAnalysisState = () => {
    setHasAnalysis(false);
    setAnalysisError('');
    setConfirmError('');
    setConfidence(0);
    setExtractionWarnings([]);
    setExtracted(EMPTY_EXTRACTED);
    setBackendCandidates(null);
    setUploadId(null);
    setSelectedStudentId('');
    setAllocationsMap({});
    setDuplicateScreenshotMatch(null);
  };

  const simulateUploadProgress = async () => {
    setIsUploading(true);
    setUploadProgress(25);
    await new Promise((r) => setTimeout(r, 110));
    setUploadProgress(70);
    await new Promise((r) => setTimeout(r, 110));
    setUploadProgress(100);
    setIsUploading(false);
  };

  const handleSelectFile = async (file) => {
    setConfirmedResult(null);
    resetAnalysisState();
    setPresetData(null);
    setSelectedFile(file);
    setFileName(file.name);
    setFileSizeBytes(file.size);
    const dataUrl = await readFileAsDataUrl(file);
    setImagePreview(dataUrl);
    setImageFingerprint(null);
    setDuplicateScreenshotMatch(null);
    await simulateUploadProgress();

    const fingerprint = await computeImageFingerprint({ file, dataUrl });
    setImageFingerprint(fingerprint);
    if (flags.visualDuplicateGuard) {
      const dupMatch = await findDuplicateScreenshotMatch({
        fingerprint,
        payments,
        screenshots,
        students,
      });
      setDuplicateScreenshotMatch(dupMatch);
      if (dupMatch) {
        addToast({
          type: 'error',
          title: 'Screenshot already used',
          message: `${dupMatch.reason} (${dupMatch.paymentId})`,
        });
      }
    }

    try {
      const uploaded = await storageService.uploadPaymentScreenshot({ file, user });
      setScreenshotPath(uploaded.screenshotPath);
    } catch (err) {
      setAnalysisError(err?.message || 'Unable to upload screenshot to private storage.');
      setScreenshotPath('');
    }
  };

  const handleSelectPreset = async (preset) => {
    setConfirmedResult(null);
    resetAnalysisState();
    setSelectedFile(null);
    setPresetData(preset);
    setFileName(preset.fileName);
    setFileSizeBytes(0);
    setImagePreview(preset.imageUrl);
    const ext = preset.fileName.split('.').pop() || 'png';
    const { objectPath } = storageService.buildScreenshotObjectPath({
      ownerId: user?.id,
      ext,
    });
    setScreenshotPath(objectPath);
    setImageFingerprint(null);
    setDuplicateScreenshotMatch(null);
    await simulateUploadProgress();

    const fingerprint = await computeImageFingerprint({ dataUrl: preset.imageUrl });
    setImageFingerprint(fingerprint);
    if (flags.visualDuplicateGuard) {
      const dupMatch = await findDuplicateScreenshotMatch({
        fingerprint,
        payments,
        screenshots,
        students,
      });
      setDuplicateScreenshotMatch(dupMatch);
      if (dupMatch) {
        addToast({
          type: 'error',
          title: 'Screenshot already used',
          message: `${dupMatch.reason} (${dupMatch.paymentId})`,
        });
      }
    }
  };

  const handleRemoveImage = () => {
    setSelectedFile(null);
    setPresetData(null);
    setImagePreview('');
    setScreenshotPath('');
    setImageFingerprint(null);
    setFileName('');
    setFileSizeBytes(0);
    setUploadProgress(0);
    setConfirmedResult(null);
    resetAnalysisState();
    addToast({
      type: 'info',
      title: 'Screenshot removed',
      message: 'Select a new receipt screenshot whenever you are ready.',
    });
  };

  const getOutstandingForStudent = (student) => {
    if (!student) return [];
    return ACTIVE_SESSION_MONTHS.map((mKey) =>
      getStudentMonthFeeStatus(student, mKey, payments, settings.monthlyDueDay),
    ).filter((m) => m.pending > 0);
  };

  const handleAnalyzeScreenshot = async () => {
    if (!imagePreview) return;
    if (!flags.aiScreenshotIntake) {
      setAnalysisError('AI Screenshot Extraction is currently disabled by your feature flags.');
      addToast({
        type: 'info',
        title: 'Feature flag disabled',
        message: 'Enable WhatsApp AI Receipt Extraction in Settings → Feature Flags to run analysis.',
      });
      return;
    }
    setIsAnalyzing(true);
    setAnalysisError('');
    setConfirmedResult(null);
    try {
      const result = await aiExtractorService.analyzeWhatsAppScreenshot({
        file: selectedFile || { name: fileName },
        students,
        batches,
        accessToken,
        presetExtraction: presetData?.mockExtraction || null,
        imageFingerprint,
        duplicateScreenshotMatch,
      });

      if (result.uploadId) setUploadId(result.uploadId);
      if (result.screenshotPath) setScreenshotPath(result.screenshotPath);
      if (result.duplicateScreenshot && !duplicateScreenshotMatch) {
        setDuplicateScreenshotMatch({
          isDuplicate: true,
          matchType: 'backend_match',
          similarityPct: 100,
          reason:
            result.duplicateScreenshotReason ||
            'Backend matched this screenshot to an already-submitted payment.',
          paymentId: result.matchedPreviousPaymentId || 'Previous payment',
          studentName: result.extracted?.studentName || 'Registered Student',
          utr: result.extracted?.transactionId || '',
        });
      }
      setConfidence(result.confidence);
      setExtractionWarnings(result.warnings || []);
      setExtracted(result.extracted);
      setConfirmError('');

      const matches =
        Array.isArray(result.backendCandidates) && result.backendCandidates.length > 0
          ? result.backendCandidates
          : findMatchingStudents(result.extracted, students, batches);
      setBackendCandidates(Array.isArray(result.backendCandidates) ? result.backendCandidates : null);

      const autoMatchedStudent = matches.length === 1 ? matches[0].student : null;
      const defaultStuId = autoMatchedStudent?.id || '';
      setSelectedStudentId(defaultStuId);

      const outstanding = getOutstandingForStudent(autoMatchedStudent);
      const suggestedDate = result.suggestedFeeMonth
        ? `${result.suggestedFeeMonth}-01`
        : result.extracted.transactionDate;
      setAllocationsMap(
        buildAutoAllocations(outstanding, result.extracted.amount, suggestedDate),
      );
      setHasAnalysis(true);

      addToast({
        type: 'info',
        title:
          result.analysisMode === 'gemini'
            ? 'Gemini AI extraction complete'
            : 'Mock extraction complete',
        message: 'Verify student match, transaction ID, and monthly fee allocations.',
      });
    } catch (err) {
      setAnalysisError(err?.message || 'Unable to analyse the uploaded screenshot.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const matchingCandidates = useMemo(() => {
    if (!hasAnalysis) return [];
    if (backendCandidates && backendCandidates.length > 0) {
      return backendCandidates;
    }
    return findMatchingStudents(extracted, students, batches);
  }, [hasAnalysis, backendCandidates, extracted, students, batches]);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) || null,
    [students, selectedStudentId],
  );

  const selectedStudentBatch = useMemo(
    () => batches.find((b) => b.id === selectedStudent?.batchId) || null,
    [batches, selectedStudent],
  );

  const outstandingMonths = useMemo(() => {
    if (!selectedStudent) return [];
    return ACTIVE_SESSION_MONTHS.map((mKey) =>
      getStudentMonthFeeStatus(selectedStudent, mKey, payments, settings.monthlyDueDay),
    ).filter((m) => m.pending > 0);
  }, [selectedStudent, payments, settings.monthlyDueDay]);

  const handleSelectStudent = (studentId) => {
    setSelectedStudentId(studentId);
    const stu = students.find((s) => s.id === studentId);
    const outstanding = getOutstandingForStudent(stu);
    setAllocationsMap(
      buildAutoAllocations(outstanding, extracted.amount, extracted.transactionDate),
    );
  };

  const handleFieldChange = (field, value) => {
    setExtracted((prev) => ({ ...prev, [field]: value }));
    if (field === 'studentName' || field === 'classLevel' || field === 'batchName') {
      setBackendCandidates(null);
    }
    setConfirmError('');
  };

  const handleChangeAllocation = (monthKey, rawValue) => {
    if (rawValue === '') {
      setAllocationsMap((prev) => {
        const next = { ...prev };
        delete next[monthKey];
        return next;
      });
      return;
    }
    const parsed = Math.max(0, Math.floor(Number(rawValue) || 0));
    setAllocationsMap((prev) => ({ ...prev, [monthKey]: parsed }));
  };

  const isDuplicateTxn = useMemo(
    () => feeService.hasDuplicateUtr(extracted.transactionId, payments),
    [extracted.transactionId, payments],
  );

  const handleConfirmPayment = async () => {
    if (!selectedStudent || isDuplicateTxn || duplicateScreenshotMatch) return;

    const allocations = outstandingMonths
      .map((m) => ({
        monthKey: m.monthKey,
        allocatedAmount: Math.max(0, Number(allocationsMap[m.monthKey] || 0)),
      }))
      .filter((a) => a.allocatedAmount > 0);

    if (allocations.length === 0) return;

    setIsSubmitting(true);
    setConfirmError('');
    let persistenceMode = 'local_mock';
    let backendPayment = null;

    const confirmPayload = {
      studentId: selectedStudent.id,
      allocations,
      amount: Number(extracted.amount),
      transactionId: extracted.transactionId,
      transactionDate: extracted.transactionDate,
      senderName: extracted.senderName,
      paymentMethod: extracted.paymentMethod || 'UPI',
      paymentStatus: extracted.paymentStatus || 'needs_verification',
      screenshotPath,
      uploadId,
      notes: `Screenshot intake (${screenshotPath || fileName}) from ${extracted.senderName}.`,
    };

    try {
      if (accessToken || !env.useMockData) {
        try {
          backendPayment = await feeService.confirmPaymentWithBackend({
            accessToken,
            payload: confirmPayload,
          });
          persistenceMode = 'backend';
        } catch (err) {
          // Strict rejection on HTTP errors (duplicate UTR 409, unauthorized 403, validation 422, etc.)
          if (!env.useMockData || !err?.isNetworkError) {
            const msg = err?.message || 'Unable to confirm payment on the server.';
            setConfirmError(msg);
            addToast({
              type: 'error',
              title: 'Payment Rejected',
              message: msg,
            });
            return;
          }
        }
      }

      const result = recordAllocatedPayment(
        {
          studentId: selectedStudent.id,
          allocations,
          mode: confirmPayload.paymentMethod,
          utr: confirmPayload.transactionId,
          paidDate: confirmPayload.transactionDate,
          status:
            backendPayment?.payment?.status || confirmPayload.paymentStatus || 'needs_verification',
          recordedBy: backendPayment?.payment?.recorded_by || user?.name || 'Staff',
          screenshotPath: backendPayment?.payment?.screenshot_path || screenshotPath,
          screenshotUrl: imagePreview,
          screenshotFingerprint: imageFingerprint,
          uploadId,
          senderName: confirmPayload.senderName,
          notes: confirmPayload.notes,
        },
        'whatsapp_ai',
        backendPayment?.payment || null,
      );
      if (persistenceMode === 'backend' && refreshData) {
        refreshData({ silent: true });
      }

      if (result.items.length > 0) {
        const displayPaymentId = backendPayment?.payment?.payment_id || result.paymentId;
        if (imageFingerprint) {
          addScreenshotItem({
            id: uploadId || `scr-${Date.now()}`,
            fileName: fileName || 'whatsapp_receipt.png',
            uploadedAt: new Date().toISOString(),
            uploadedBy: user?.name || 'Teacher',
            status: 'verified',
            matchedPaymentId: displayPaymentId,
            imageUrl: imagePreview,
            fingerprint: imageFingerprint,
            extracted: {
              amount: Number(extracted.amount),
              utr: confirmPayload.transactionId,
              paymentDate: confirmPayload.transactionDate,
              payerName: confirmPayload.senderName,
              matchedStudentId: selectedStudent.id,
            },
          });
        }
        setConfirmedResult({
          paymentId: displayPaymentId,
          studentName: selectedStudent.name,
          rollNo: selectedStudent.rollNo,
          totalAmount: Number(extracted.amount),
          status: result.items[0].status,
          allocations,
          persistenceMode,
        });
        addToast({
          type: 'success',
          title:
            persistenceMode === 'backend'
              ? `Payment Confirmed (${displayPaymentId})`
              : `Saved to mock state (${displayPaymentId})`,
          message: `${formatINR(extracted.amount)} allocated across ${allocations.length} month(s).`,
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Add Payment"
        description="Upload a WhatsApp screenshot, review extraction, match a registered student, and allocate across one or more fee months."
      />

      {/* Responsive 5-Step Progress Indicator */}
      {!confirmedResult && (
        <div className="bg-white rounded-2xl border border-[#e6e5e0] px-4 sm:px-5 py-3.5 shadow-[0_1px_2px_rgba(17,18,20,0.025)]">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {[
              { num: '01', label: 'Upload Screenshot', done: Boolean(imagePreview) },
              { num: '02', label: 'Extract Details', done: hasAnalysis },
              { num: '03', label: 'Match Student', done: Boolean(selectedStudentId) },
              {
                num: '04',
                label: 'Allocate Dues',
                done: Object.values(allocationsMap).some((v) => Number(v) > 0),
              },
              { num: '05', label: 'Confirm Receipt', done: Boolean(confirmedResult) },
            ].map((step) => (
              <div
                key={step.num}
                className={`flex items-center gap-2 rounded-xl px-2.5 py-1.5 border transition-colors ${
                  step.done
                    ? 'border-[#111214]/20 bg-[#fafaf8]'
                    : 'border-transparent bg-transparent'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-lg font-mono text-[11px] font-semibold flex items-center justify-center shrink-0 tabular-nums transition-colors ${
                    step.done
                      ? 'bg-[#111214] text-white'
                      : 'bg-[#f4f4f1] text-stone-500 border border-[#e2e1dc]'
                  }`}
                >
                  {step.done ? (
                    <CheckmarkDraw size={13} strokeWidth={4} withCircle={false} className="text-white" />
                  ) : (
                    step.num
                  )}
                </span>
                <span
                  className={`text-xs font-medium truncate ${
                    step.done ? 'text-[#111214]' : 'text-stone-500'
                  }`}
                >
                  {step.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {confirmedResult ? (
        <Card className="border-emerald-300 bg-emerald-50/40">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <CheckmarkDraw size={28} strokeWidth={3} className="text-emerald-700" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-slate-900">
                  {confirmedResult.persistenceMode === 'backend'
                    ? `Payment Confirmed & Recorded (${confirmedResult.paymentId})`
                    : `Payment Recorded in Mock Application State (${confirmedResult.paymentId})`}
                </h2>
                <p className="text-xs text-slate-600">
                  {confirmedResult.studentName} ({confirmedResult.rollNo}) · Total{' '}
                  <strong className="text-emerald-700 tabular-nums">
                    {formatINR(confirmedResult.totalAmount)}
                  </strong>
                </p>
                {confirmedResult.persistenceMode !== 'backend' && (
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 inline-block mt-1">
                    Note: Saved to local mock state — connect the FastAPI backend with a signed-in
                    session for atomic database persistence.
                  </p>
                )}
                <div className="pt-2 flex flex-wrap gap-2">
                  {confirmedResult.allocations.map((a) => (
                    <span
                      key={a.monthKey}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-800 tabular-nums"
                    >
                      {formatMonthKey(a.monthKey)}: {formatINR(a.allocatedAmount)}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 shrink-0">
              <Button type="button" variant="secondary" onClick={handleRemoveImage}>
                <Plus className="w-4 h-4" />
                Add Another Payment
              </Button>
              {canViewPayments && (
                <Link
                  to="/payments"
                  className="inline-flex items-center justify-center h-9 px-3.5 rounded-lg text-sm font-medium bg-slate-900 text-white hover:bg-slate-800"
                >
                  View Payments
                </Link>
              )}
            </div>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Column: Upload & Mock Analysis */}
          <div className="xl:col-span-5 space-y-6">
            <ScreenshotUploadSection
              imagePreview={imagePreview}
              fileName={fileName}
              screenshotPath={screenshotPath}
              fileSizeBytes={fileSizeBytes}
              uploadProgress={uploadProgress}
              isUploading={isUploading}
              isAnalyzing={isAnalyzing}
              hasAnalysis={hasAnalysis}
              duplicateScreenshotMatch={duplicateScreenshotMatch}
              onSelectFile={handleSelectFile}
              onSelectPreset={handleSelectPreset}
              onRemoveImage={handleRemoveImage}
              onAnalyze={handleAnalyzeScreenshot}
            />
          </div>

          {/* Right Column: Extraction, Matching, Multi-Month Allocation & Confirmation */}
          <div className="xl:col-span-7 space-y-6">
            {analysisError && (
              <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                {analysisError}
              </div>
            )}

            {isAnalyzing ? (
              <LoadingState message="Simulating mock AI extraction from WhatsApp screenshot..." />
            ) : !hasAnalysis ? (
              <EmptyState
                icon={UploadCloud}
                title="No screenshot analysed yet"
                description="Upload a JPG, JPEG, PNG, or WEBP screenshot (or choose a mock demo preset) and click Analyse Screenshot to populate extraction, student matching, and fee allocation."
              />
            ) : (
              <>
                <ExtractedDetailsSection
                  extracted={extracted}
                  confidence={confidence}
                  extractionWarnings={extractionWarnings}
                  isDuplicateTxn={isDuplicateTxn}
                  duplicateScreenshotMatch={duplicateScreenshotMatch}
                  onChangeField={handleFieldChange}
                />

                <StudentMatchingSection
                  candidates={matchingCandidates}
                  allStudents={students}
                  batches={batches}
                  selectedStudentId={selectedStudentId}
                  onSelectStudent={handleSelectStudent}
                />

                <FeeAllocationSection
                  student={selectedStudent}
                  outstandingMonths={outstandingMonths}
                  paymentAmount={extracted.amount}
                  allocationsMap={allocationsMap}
                  onChangeAllocation={handleChangeAllocation}
                  onAutoAllocate={() =>
                    setAllocationsMap(
                      buildAutoAllocations(
                        outstandingMonths,
                        extracted.amount,
                        extracted.transactionDate,
                      ),
                    )
                  }
                  onClearAllocations={() => setAllocationsMap({})}
                />

                <PaymentConfirmationSection
                  student={selectedStudent}
                  batch={selectedStudentBatch}
                  extracted={extracted}
                  outstandingMonths={outstandingMonths}
                  allocationsMap={allocationsMap}
                  isDuplicateTxn={isDuplicateTxn}
                  duplicateScreenshotMatch={duplicateScreenshotMatch}
                  canRecordPayments={canRecordPayments}
                  isSubmitting={isSubmitting}
                  confirmError={confirmError}
                  onConfirm={handleConfirmPayment}
                />
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
