import { env } from '../config/env';
import { deriveDeterministicMockUtr } from '../utils/imageFingerprint';
import { apiClient } from './apiClient';

/**
 * Find matching registered students based on extracted WhatsApp details.
 * Returns ranked candidates; never creates new students automatically.
 */
export function findMatchingStudents(extracted, students, batches) {
  const batchMap = new Map(batches.map((b) => [b.id, b]));
  const nameQuery = String(extracted?.studentName || '').trim().toLowerCase();
  const senderQuery = String(extracted?.senderName || '').trim().toLowerCase();
  const classQuery = String(extracted?.classLevel || '').trim().toLowerCase();
  const batchQuery = String(extracted?.batchName || '').trim().toLowerCase();

  const scored = students
    .filter((s) => s.status === 'active')
    .map((student) => {
      const batch = batchMap.get(student.batchId);
      const stuName = student.name.toLowerCase();
      const guardianName = String(student.guardianName || '').toLowerCase();
      const stuClass = String(student.classLevel || '').toLowerCase();
      const stuBatch = String(batch?.name || '').toLowerCase();

      let score = 0;
      const reasons = [];

      if (nameQuery) {
        if (stuName === nameQuery) {
          score += 60;
          reasons.push('Exact student name match');
        } else if (stuName.includes(nameQuery) || nameQuery.includes(stuName.split(' ')[0])) {
          score += 40;
          reasons.push('Partial student name match');
        }
      }

      if (senderQuery && guardianName && (guardianName.includes(senderQuery) || senderQuery.includes(guardianName.split(' ')[0]))) {
        score += 25;
        reasons.push('Parent/sender name match');
      }

      if (batchQuery && stuBatch && (stuBatch.includes(batchQuery) || batchQuery.includes(stuBatch))) {
        score += 20;
        reasons.push('Batch match');
      }

      if (classQuery && stuClass === classQuery) {
        score += 10;
        reasons.push('Class match');
      }

      return {
        student,
        batch,
        score,
        reasons,
      };
    })
    .filter((item) => item.score >= 20)
    .sort((a, b) => b.score - a.score);

  return scored;
}

/**
 * Maps FastAPI ScreenshotAnalysisResponse into the frontend AddPayment state shape.
 */
function mapBackendAnalysisToFrontend(data, students, batches) {
  const batchMap = new Map(batches.map((b) => [b.id, b]));
  const studentMap = new Map(students.map((s) => [s.id, s]));

  const backendCandidates = Array.isArray(data?.matching_students)
    ? data.matching_students
        .map((cand) => {
          const matched = studentMap.get(cand.student_id);
          if (!matched) return null;
          return {
            student: matched,
            batch: batchMap.get(matched.batchId),
            score: Math.round((cand.score || 0) * 100),
            reasons: cand.match_reasons || [],
            mismatches: cand.mismatches || [],
          };
        })
        .filter(Boolean)
    : [];

  return {
    uploadId: data?.upload_id || null,
    screenshotPath: data?.screenshot_path || '',
    analysisMode: data?.analysis_mode || 'gemini',
    matchStatus: data?.match_status || 'no_match',
    requiresManualSelection: Boolean(data?.requires_manual_selection),
    duplicateTransactionId: Boolean(data?.duplicate_transaction_id),
    duplicateScreenshot: Boolean(data?.duplicate_screenshot),
    duplicateScreenshotReason: data?.duplicate_screenshot_reason || '',
    matchedPreviousPaymentId: data?.matched_previous_payment_id || null,
    suggestedFeeMonth: data?.suggested_fee_month || '',
    backendCandidates,
    confidence: data?.confidence ?? 0.85,
    warnings: Array.isArray(data?.warnings) ? data.warnings : [],
    extracted: {
      studentName: data?.student_details?.student_name || '',
      classLevel: data?.student_details?.class || '',
      batchName: data?.student_details?.batch_name || '',
      classDays: data?.student_details?.class_days || '',
      amount: data?.payment_details?.amount ?? '',
      transactionId: data?.payment_details?.transaction_id || '',
      transactionDate: data?.payment_details?.transaction_date || '2026-12-16',
      paymentStatus: data?.payment_details?.payment_status || 'needs_verification',
      senderName: data?.payment_details?.sender_name || '',
      paymentMethod: data?.payment_details?.payment_method || 'UPI',
    },
  };
}

/**
 * Gemini / FastAPI screenshot extraction service for WhatsApp payment screenshots.
 * Calls POST /api/analyze-screenshot when live File + accessToken (or non-mock mode) are used,
 * surfacing backend HTTP errors directly and falling back to local mock only if offline in mock mode.
 */
export const aiExtractorService = {
  async analyzeWhatsAppScreenshot({
    file,
    students,
    batches,
    accessToken = null,
    presetExtraction = null,
    imageFingerprint = null,
    duplicateScreenshotMatch = null,
  }) {
    const hasRealFile = typeof File !== 'undefined' && file instanceof File;
    if (hasRealFile && (accessToken || env.isSupabaseConfigured || !env.useMockData)) {
      const formData = new FormData();
      formData.append('file', file);
      if (imageFingerprint) {
        formData.append('image_fingerprint', JSON.stringify(imageFingerprint));
      }
      try {
        const data = await apiClient.postFormData('/api/analyze-screenshot', formData, {
          accessToken,
        });
        return mapBackendAnalysisToFrontend(data, students, batches);
      } catch (err) {
        if (!env.useMockData || !err?.isNetworkError) {
          throw err;
        }
      }
    }

    if (!env.useMockData) {
      throw new Error('Select a screenshot file and sign in to analyse via FastAPI.');
    }

    await new Promise((resolve) => setTimeout(resolve, 650));

    if (presetExtraction) {
      return {
        uploadId: null,
        analysisMode: 'mock',
        confidence: presetExtraction.confidence ?? 0.92,
        warnings: duplicateScreenshotMatch
          ? [duplicateScreenshotMatch.reason, ...(presetExtraction.warnings || [])]
          : presetExtraction.warnings || [],
        duplicateScreenshot: Boolean(duplicateScreenshotMatch),
        duplicateScreenshotReason: duplicateScreenshotMatch?.reason || '',
        matchedPreviousPaymentId: duplicateScreenshotMatch?.paymentId || null,
        extracted: {
          studentName: presetExtraction.studentName || '',
          classLevel: presetExtraction.classLevel || '',
          batchName: presetExtraction.batchName || '',
          classDays: presetExtraction.classDays || '',
          amount: presetExtraction.amount ?? '',
          transactionId: presetExtraction.transactionId || '',
          transactionDate: presetExtraction.transactionDate || '2026-12-16',
          paymentStatus: 'needs_verification',
          senderName: presetExtraction.senderName || '',
          paymentMethod: presetExtraction.paymentMethod || 'UPI',
        },
      };
    }

    // Derive deterministic mock extraction (never random UTR) and reuse previous matched UTR if duplicate screenshot detected
    const activeStudents = students.filter((s) => s.status === 'active');
    const fileLower = String(file?.name || '').toLowerCase();
    const matchedStuFromPrior = duplicateScreenshotMatch?.matchedPayment
      ? activeStudents.find((s) => s.id === duplicateScreenshotMatch.matchedPayment.studentId)
      : null;
    const guessedStudent =
      matchedStuFromPrior ||
      activeStudents.find((s) => fileLower.includes(s.name.split(' ')[0].toLowerCase())) ||
      activeStudents[0];
    const guessedBatch = batches.find((b) => b.id === guessedStudent?.batchId);
    const deterministicUtr =
      duplicateScreenshotMatch?.utr || deriveDeterministicMockUtr(imageFingerprint);

    return {
      uploadId: null,
      analysisMode: 'mock',
      confidence: 0.88,
      duplicateScreenshot: Boolean(duplicateScreenshotMatch),
      duplicateScreenshotReason: duplicateScreenshotMatch?.reason || '',
      matchedPreviousPaymentId: duplicateScreenshotMatch?.paymentId || null,
      warnings: [
        ...(duplicateScreenshotMatch ? [duplicateScreenshotMatch.reason] : []),
        'Simulated mock extraction: verify all fields manually before confirming.',
      ],
      extracted: {
        studentName: guessedStudent?.name || '',
        classLevel: guessedStudent?.classLevel || '11th',
        batchName: guessedBatch?.name || 'Batch 11A',
        classDays: guessedStudent?.classDays || 'Monday, Wednesday, Friday',
        amount:
          duplicateScreenshotMatch?.amount ||
          (guessedStudent
            ? Math.max(0, guessedStudent.monthlyFee - (guessedStudent.discount || 0))
            : 4500),
        transactionId: deterministicUtr,
        transactionDate: duplicateScreenshotMatch?.paidDate || '2026-12-16',
        paymentStatus: 'needs_verification',
        senderName: guessedStudent?.guardianName || '',
        paymentMethod: 'UPI',
      },
    };
  },
};
