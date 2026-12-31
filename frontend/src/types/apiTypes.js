import { buildTimingSummary } from '../services/batchService';

/**
 * Typed FastAPI request/response shapes & clean domain mappers.
 * Keeps snake_case transport contracts completely separate from React components.
 */

/**
 * @typedef {'11th' | '12th'} ClassLevel
 * @typedef {'active' | 'inactive'} ActiveStatus
 * @typedef {'recorded' | 'needs_verification' | 'reconciled' | 'reversed'} PaymentStatus
 * @typedef {'UPI' | 'Cash' | 'Bank Transfer'} PaymentMethod
 *
 * @typedef {Object} ApiStudentResponse
 * @property {string} id
 * @property {string} student_id
 * @property {string} full_name
 * @property {ClassLevel} class_level
 * @property {string} batch_id
 * @property {string} batch_name
 * @property {string} class_days
 * @property {string} parent_name
 * @property {string} parent_phone
 * @property {number} monthly_fee
 * @property {string} joining_date
 * @property {ActiveStatus} status
 * @property {number} total_paid
 * @property {number} pending_fees
 *
 * @typedef {Object} ApiStudentListResponse
 * @property {number} total
 * @property {ApiStudentResponse[]} items
 *
 * @typedef {Object} ApiBatchResponse
 * @property {string} id
 * @property {string} code
 * @property {string} name
 * @property {ClassLevel} class_level
 * @property {string} stream
 * @property {string[]} subjects
 * @property {string[]} days_of_classes
 * @property {string} start_time
 * @property {string} end_time
 * @property {number} monthly_fee
 * @property {number} capacity
 * @property {string} room
 * @property {ActiveStatus} status
 * @property {number} student_count
 *
 * @typedef {Object} ApiBatchListResponse
 * @property {number} total
 * @property {ApiBatchResponse[]} items
 *
 * @typedef {Object} ApiAllocationLineResponse
 * @property {string} id
 * @property {string} fee_due_id
 * @property {string} fee_month
 * @property {number} allocated_amount
 *
 * @typedef {Object} ApiPaymentResponse
 * @property {string} id
 * @property {string} payment_id
 * @property {string} student_id
 * @property {string} student_name
 * @property {ClassLevel} class_level
 * @property {string} batch_id
 * @property {string} batch_name
 * @property {number} amount
 * @property {string} transaction_id
 * @property {string} payment_date
 * @property {string} fee_month
 * @property {PaymentMethod} payment_method
 * @property {string} recorded_by
 * @property {PaymentStatus} status
 * @property {boolean} has_screenshot
 * @property {string | null} [screenshot_path]
 * @property {string | null} [correction_reason]
 * @property {string | null} [corrected_by]
 * @property {ApiAllocationLineResponse[]} allocations
 * @property {string | null} [notes]
 *
 * @typedef {Object} ApiPaymentListResponse
 * @property {number} total
 * @property {ApiPaymentResponse[]} items
 *
 * @typedef {Object} ApiMonthlyReportResponse
 * @property {number} total_expected
 * @property {number} total_collected
 * @property {number} total_pending
 * @property {number} collection_rate_pct
 * @property {Array<Object>} items
 *
 * @typedef {Object} ApiPendingReportResponse
 * @property {number} total_pending_amount
 * @property {number} total_installments
 * @property {Array<Object>} items
 */

/** @param {ApiStudentResponse} row */
export function mapApiStudentToFrontend(row) {
  return {
    id: row.id,
    rollNo: row.student_id,
    name: row.full_name,
    classLevel: row.class_level,
    batchId: row.batch_id,
    batchName: row.batch_name,
    classDays: row.class_days || '',
    guardianName: row.parent_name,
    guardianPhone: row.parent_phone,
    monthlyFee: Number(row.monthly_fee) || 0,
    feePattern: row.fee_pattern || 'monthly',
    discount: 0,
    joinedDate: row.joining_date,
    status: row.status || 'active',
    backendTotalPaid: row.total_paid,
    backendPendingFees: row.pending_fees,
  };
}

export function mapFrontendStudentToCreateRequest(formValues) {
  return {
    student_id: String(formValues.rollNo || '').trim().toUpperCase(),
    full_name: String(formValues.name || '').trim(),
    class_level: formValues.classLevel,
    batch_id: formValues.batchId,
    class_days: String(formValues.classDays || 'Monday, Wednesday, Friday').trim(),
    parent_name: String(formValues.guardianName || '').trim(),
    parent_phone: String(formValues.guardianPhone || '').trim(),
    monthly_fee: Math.max(1, Number(formValues.monthlyFee) || 4500),
    fee_pattern: formValues.feePattern || 'monthly',
    joining_date: formValues.joinedDate || '2026-12-16',
    status: formValues.status || 'active',
  };
}

export function mapFrontendStudentToUpdateRequest(updates) {
  const payload = {};
  if (updates.rollNo !== undefined) payload.student_id = String(updates.rollNo).trim().toUpperCase();
  if (updates.name !== undefined) payload.full_name = String(updates.name).trim();
  if (updates.classLevel !== undefined) payload.class_level = updates.classLevel;
  if (updates.batchId !== undefined) payload.batch_id = updates.batchId;
  if (updates.classDays !== undefined) payload.class_days = String(updates.classDays).trim();
  if (updates.guardianName !== undefined) payload.parent_name = String(updates.guardianName).trim();
  if (updates.guardianPhone !== undefined) payload.parent_phone = String(updates.guardianPhone).trim();
  if (updates.monthlyFee !== undefined) payload.monthly_fee = Number(updates.monthlyFee);
  if (updates.feePattern !== undefined) payload.fee_pattern = updates.feePattern;
  if (updates.joinedDate !== undefined) payload.joining_date = updates.joinedDate;
  if (updates.status !== undefined) payload.status = updates.status;
  return payload;
}

/** @param {ApiBatchResponse} row */
export function mapApiBatchToFrontend(row) {
  const days = Array.isArray(row.days_of_classes) ? row.days_of_classes : [];
  const startTime = row.start_time || '16:00';
  const endTime = row.end_time || '18:00';
  return {
    id: row.id,
    batchCode: row.code,
    name: row.name,
    classLevel: row.class_level,
    stream: row.stream || 'Science',
    subjects: Array.isArray(row.subjects) ? row.subjects : [],
    leadTeacherId: 'usr-admin-1',
    teacherIds: ['usr-admin-1'],
    daysOfClasses: days,
    startTime,
    endTime,
    monthlyFee: Number(row.monthly_fee) || 4500,
    feePattern: row.fee_pattern || 'monthly',
    capacity: Number(row.capacity) || 30,
    room: row.room || 'Hall A (201)',
    timingSummary: buildTimingSummary(days, startTime, endTime),
    status: row.status || 'active',
    studentCount: row.student_count ?? 0,
    inviteToken: row.invite_token || null,
    inviteEnabled: row.invite_enabled !== false,
  };
}

export function mapFrontendBatchToCreateRequest(formValues) {
  const subjects = Array.isArray(formValues.subjects)
    ? formValues.subjects
    : String(formValues.subjects || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

  return {
    code: formValues.batchCode ? String(formValues.batchCode).trim().toUpperCase() : undefined,
    name: String(formValues.name || '').trim(),
    class_level: formValues.classLevel,
    stream: String(formValues.stream || 'Science').trim(),
    subjects,
    days_of_classes: Array.isArray(formValues.daysOfClasses) ? formValues.daysOfClasses : [],
    start_time: formValues.startTime || '16:00',
    end_time: formValues.endTime || '18:00',
    monthly_fee: Math.max(1, Number(formValues.monthlyFee) || 4500),
    fee_pattern: formValues.feePattern || 'monthly',
    capacity: Math.max(1, Number(formValues.capacity) || 30),
    room: String(formValues.room || 'Hall A (201)').trim(),
  };
}

export function mapFrontendBatchToUpdateRequest(updates) {
  const payload = {};
  if (updates.batchCode !== undefined) payload.code = String(updates.batchCode).trim().toUpperCase();
  if (updates.name !== undefined) payload.name = String(updates.name).trim();
  if (updates.classLevel !== undefined) payload.class_level = updates.classLevel;
  if (updates.stream !== undefined) payload.stream = String(updates.stream).trim();
  if (updates.subjects !== undefined) {
    payload.subjects = Array.isArray(updates.subjects)
      ? updates.subjects
      : String(updates.subjects)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
  }
  if (updates.daysOfClasses !== undefined) payload.days_of_classes = updates.daysOfClasses;
  if (updates.startTime !== undefined) payload.start_time = updates.startTime;
  if (updates.endTime !== undefined) payload.end_time = updates.endTime;
  if (updates.monthlyFee !== undefined) payload.monthly_fee = Number(updates.monthlyFee);
  if (updates.feePattern !== undefined) payload.fee_pattern = updates.feePattern;
  if (updates.capacity !== undefined) payload.capacity = Number(updates.capacity);
  if (updates.room !== undefined) payload.room = String(updates.room).trim();
  if (updates.status !== undefined) payload.status = updates.status;
  return payload;
}

/** @param {ApiPaymentResponse} row */
export function mapApiPaymentToFrontend(row) {
  const allocations =
    Array.isArray(row.allocations) && row.allocations.length > 0
      ? row.allocations.map((a) => ({
          id: a.id,
          feeDueId: a.fee_due_id,
          monthKey: a.fee_month,
          allocatedAmount: Number(a.allocated_amount),
        }))
      : [{ monthKey: row.fee_month, allocatedAmount: Number(row.amount) }];

  return {
    id: row.id,
    paymentId: row.payment_id,
    receiptNo: row.payment_id,
    studentId: row.student_id,
    batchId: row.batch_id,
    monthKey: row.fee_month,
    amount: Number(row.amount),
    allocations,
    mode: row.payment_method,
    utr: row.transaction_id,
    paidDate: row.payment_date,
    recordedBy: row.recorded_by,
    status: row.status,
    source: row.has_screenshot ? 'whatsapp_ai' : 'manual',
    screenshotPath: row.screenshot_path || null,
    screenshotUrl: null,
    correctionReason: row.correction_reason || null,
    correctedBy: row.corrected_by || null,
    notes: row.notes || '',
  };
}
