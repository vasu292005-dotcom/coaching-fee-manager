import { apiClient } from './apiClient';
import { mapApiPaymentToFrontend } from '../types/apiTypes';

/**
 * Fee & payment recording service.
 * Enforces allocation-based records and honest status: screenshot uploads start as 'needs_verification'.
 */
export const feeService = {
  async fetchPayments({ studentId, classLevel, batchId, feeMonth, status, transactionId } = {}) {
    const res = await apiClient.get('/api/payments', {
      query: {
        student_id: studentId,
        class_level: classLevel,
        batch_id: batchId,
        fee_month: feeMonth,
        status,
        transaction_id: transactionId,
      },
    });
    return Array.isArray(res?.items) ? res.items.map(mapApiPaymentToFrontend) : [];
  },

  async fetchStudentFeeObligations(studentId, { upToMonth, paymentDate } = {}) {
    return apiClient.get(`/api/students/${encodeURIComponent(studentId)}/fee-obligations`, {
      query: {
        up_to_month: upToMonth,
        payment_date: paymentDate,
      },
    });
  },

  async suggestPaymentAllocation({ studentId, paymentAmount, paymentDate, selectedMonths = null }) {
    return apiClient.post('/api/payments/suggest-allocation', {
      student_id: studentId,
      payment_amount: Number(paymentAmount),
      payment_date: paymentDate,
      selected_months: selectedMonths,
    });
  },
  hasDuplicateUtr(utr, payments) {
    const normalized = String(utr || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    if (!normalized) return false;
    return payments.some(
      (p) =>
        p.status !== 'reversed' &&
        String(p.utr || '')
          .trim()
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, '') === normalized,
    );
  },

  createPaymentPayload(
    formValues,
    student,
    existingPayments,
    source = 'manual',
    recordedBy = 'Rajesh Sharma',
  ) {
    const nextNum = 1001 + existingPayments.length;
    const initialStatus =
      source === 'whatsapp_ai' ? 'needs_verification' : formValues.status || 'recorded';

    const allocations =
      Array.isArray(formValues.allocations) && formValues.allocations.length > 0
        ? formValues.allocations.map((a) => ({
            monthKey: a.monthKey,
            allocatedAmount: Number(a.allocatedAmount),
          }))
        : [
            {
              monthKey: formValues.monthKey,
              allocatedAmount: Number(formValues.amount),
            },
          ];

    const totalAmount = allocations.reduce((sum, a) => sum + Number(a.allocatedAmount || 0), 0);

    return {
      id: `pay-${Date.now()}`,
      paymentId: `PAY-${nextNum}`,
      receiptNo: `ASA-${nextNum}`,
      studentId: student.id,
      batchId: student.batchId,
      monthKey: allocations[0]?.monthKey || formValues.monthKey,
      amount: totalAmount,
      allocations,
      mode: formValues.mode || 'UPI',
      utr: String(formValues.utr || '').trim(),
      paidDate: formValues.paidDate || '2026-12-16',
      recordedBy: formValues.recordedBy || recordedBy,
      status: initialStatus,
      source,
      screenshotPath: formValues.screenshotPath || null,
      screenshotUrl: formValues.screenshotUrl || null,
      screenshotFingerprint: formValues.screenshotFingerprint || null,
      uploadId: formValues.uploadId || null,
      senderName: formValues.senderName || '',
      notes: formValues.notes?.trim() || 'Payment recorded',
    };
  },

  /**
   * Persist confirmed payment + monthly allocations atomically via FastAPI backend.
   * Rejects duplicate UTRs, unauthorized roles, or invalid allocations directly from the server.
   */
  async confirmPaymentWithBackend({ accessToken = null, payload }) {
    const cleanTxn = String(payload.transactionId || '').trim();
    const isCash = (payload.paymentMethod || 'UPI') === 'Cash';
    return apiClient.post(
      '/api/payments/confirm',
      {
        student_id: payload.studentId,
        allocations: payload.allocations.map((a) => ({
          fee_month: a.monthKey,
          allocated_amount: Number(a.allocatedAmount),
        })),
        amount: Number(payload.amount),
        transaction_id: isCash && !cleanTxn ? null : cleanTxn,
        transaction_date: payload.transactionDate,
        sender_name: String(payload.senderName || '').trim() || null,
        payment_method: payload.paymentMethod || 'UPI',
        payment_status: payload.paymentStatus || 'needs_verification',
        screenshot_path: payload.screenshotPath || null,
        upload_id: payload.uploadId || null,
        image_sha256: payload.screenshotFingerprint?.sha256 || null,
        notes: payload.notes || null,
      },
      { accessToken },
    );
  },

  async updatePaymentStatusWithBackend(paymentId, status, note = '') {
    const res = await apiClient.patch(`/api/payments/${encodeURIComponent(paymentId)}/status`, {
      status,
      note: String(note || '').trim() || null,
    });
    return mapApiPaymentToFrontend(res);
  },

  async reversePaymentWithBackend(paymentId, reason) {
    const res = await apiClient.post(`/api/payments/${encodeURIComponent(paymentId)}/reverse`, {
      reason: String(reason || '').trim(),
    });
    return mapApiPaymentToFrontend(res);
  },

  buildWhatsAppReminderText(
    template,
    { guardianName, studentName, batchName, amount, month, upiId, centreName },
  ) {
    return template
      .replace('{guardianName}', guardianName)
      .replace('{studentName}', studentName)
      .replace('{batchName}', batchName)
      .replace('{amount}', amount)
      .replace('{month}', month)
      .replace('{upiId}', upiId)
      .replace('{centreName}', centreName);
  },
};
