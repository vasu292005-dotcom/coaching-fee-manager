import { MOCK_SCREENSHOTS } from './mockScreenshots';
import { MOCK_STUDENTS } from './mockStudents';

const HISTORICAL_MONTHS = [
  '2026-04',
  '2026-05',
  '2026-06',
  '2026-07',
  '2026-08',
  '2026-09',
  '2026-10',
  '2026-11',
  '2026-12',
];

const PAYMENT_MODES = ['UPI', 'UPI', 'Cash', 'UPI', 'Bank Transfer'];
const STAFF_RECORDERS = ['Rajesh Sharma', 'Rajesh Sharma', 'Dr. Meera Iyer', 'Ananya Deshmukh'];

/**
 * Generates realistic payment transactions with explicit `allocations` arrays.
 * Supports single-month, partial-month, and multi-month split allocations.
 */
function buildInitialPayments() {
  const payments = [];
  let seq = 1001;

  const novUnpaidIds = new Set(['stu-103', 'stu-203', 'stu-207']);
  const decPaidIds = new Set(['stu-101', 'stu-104', 'stu-201', 'stu-202', 'stu-206', 'stu-208']);
  const decTodayPaidIds = new Set(['stu-206', 'stu-208']);
  const decPartialIds = new Map([
    ['stu-102', 2000],
    ['stu-205', 2500],
  ]);

  const screenshotByStudent = new Map(
    MOCK_SCREENSHOTS.map((scr) => [scr.extracted?.matchedStudentId, scr]),
  );

  MOCK_STUDENTS.forEach((student, idx) => {
    const netMonthly = Math.max(0, student.monthlyFee - (student.discount || 0));
    const joinedMonth = student.joinedDate.slice(0, 7);
    const leftMonth = student.leftDate ? student.leftDate.slice(0, 7) : null;

    HISTORICAL_MONTHS.forEach((monthKey, mIdx) => {
      if (monthKey < joinedMonth) return;
      if (leftMonth && monthKey > leftMonth) return;

      // Demonstrate 1 multi-month payment transaction for stu-106 covering Oct + Nov 2026
      if (student.id === 'stu-106' && monthKey === '2026-10') {
        payments.push({
          id: `pay-${seq}`,
          paymentId: `PAY-${seq}`,
          receiptNo: `ASA-${seq}`,
          studentId: student.id,
          batchId: student.batchId,
          monthKey: '2026-10',
          amount: netMonthly * 2,
          allocations: [
            { monthKey: '2026-10', allocatedAmount: netMonthly },
            { monthKey: '2026-11', allocatedAmount: netMonthly },
          ],
          mode: 'UPI',
          utr: `202610${String(410000 + seq).slice(-6)}`,
          paidDate: '2026-10-12',
          recordedBy: 'Rajesh Sharma',
          status: 'reconciled',
          source: 'manual',
          screenshotUrl: null,
          notes: 'Combined 2-month UPI payment allocated to Oct 2026 & Nov 2026',
        });
        seq += 1;
        return;
      }
      if (student.id === 'stu-106' && monthKey === '2026-11') {
        return; // Covered by combined Oct+Nov payment above
      }

      if (monthKey === '2026-11' && novUnpaidIds.has(student.id)) {
        return;
      }

      if (monthKey === '2026-12') {
        if (decPartialIds.has(student.id)) {
          const partialAmount = decPartialIds.get(student.id);
          payments.push({
            id: `pay-${seq}`,
            paymentId: `PAY-${seq}`,
            receiptNo: `ASA-${seq}`,
            studentId: student.id,
            batchId: student.batchId,
            monthKey,
            amount: partialAmount,
            allocations: [{ monthKey, allocatedAmount: partialAmount }],
            mode: 'Cash',
            utr: '',
            paidDate: '2026-12-06',
            recordedBy: 'Rajesh Sharma',
            status: 'recorded',
            source: 'manual',
            screenshotUrl: null,
            notes: 'Part payment recorded at front desk; remaining balance due.',
          });
          seq += 1;
        }
        if (!decPaidIds.has(student.id)) {
          return;
        }
      }

      const isTodayPayment = monthKey === '2026-12' && decTodayPaidIds.has(student.id);
      const mode = isTodayPayment ? 'UPI' : PAYMENT_MODES[(idx + mIdx) % PAYMENT_MODES.length];
      const day = isTodayPayment
        ? '12'
        : String(Math.min(11, 3 + ((idx * 2 + mIdx) % 9))).padStart(2, '0');
      const paidDate = `${monthKey}-${day}`;
      const utr =
        mode === 'Cash'
          ? ''
          : `${monthKey.replace('-', '')}${String(410000 + seq).slice(-6)}`;

      const matchedScr =
        monthKey === '2026-12' ? screenshotByStudent.get(student.id) : null;

      const status =
        monthKey === '2026-12' && isTodayPayment
          ? 'recorded'
          : 'reconciled';

      payments.push({
        id: `pay-${seq}`,
        paymentId: `PAY-${seq}`,
        receiptNo: `ASA-${seq}`,
        studentId: student.id,
        batchId: student.batchId,
        monthKey,
        amount: netMonthly,
        allocations: [{ monthKey, allocatedAmount: netMonthly }],
        mode,
        utr: matchedScr?.extracted?.utr || utr,
        paidDate,
        recordedBy: STAFF_RECORDERS[(idx + mIdx) % STAFF_RECORDERS.length],
        status,
        source: matchedScr ? 'whatsapp_ai' : 'manual',
        screenshotUrl: matchedScr?.imageUrl || null,
        notes: isTodayPayment
          ? 'Collected today via UPI; pending end-of-day bank match'
          : mode === 'UPI'
            ? 'Reconciled with ICICI bank statement'
            : 'Cash settled in fee register',
      });
      seq += 1;
    });
  });

  // Screenshot-submitted transactions awaiting bank reconciliation
  MOCK_SCREENSHOTS.filter((s) => s.status === 'needs_review').forEach((scr) => {
    const stu = MOCK_STUDENTS.find((s) => s.id === scr.extracted?.matchedStudentId);
    if (!stu) return;
    payments.push({
      id: `pay-${seq}`,
      paymentId: `PAY-${seq}`,
      receiptNo: `ASA-${seq}`,
      studentId: stu.id,
      batchId: stu.batchId,
      monthKey: scr.extracted.targetMonthKey,
      amount: scr.extracted.amount,
      allocations: [
        {
          monthKey: scr.extracted.targetMonthKey,
          allocatedAmount: scr.extracted.amount,
        },
      ],
      mode: 'UPI',
      utr: scr.extracted.utr,
      paidDate: scr.extracted.paymentDate,
      recordedBy: scr.uploadedBy || 'Dr. Meera Iyer',
      status: 'needs_verification',
      source: 'whatsapp_ai',
      screenshotUrl: scr.imageUrl,
      notes: 'WhatsApp screenshot uploaded; requires bank statement check before reconciling.',
    });
    seq += 1;
  });

  // One reversed transaction
  payments.push({
    id: `pay-${seq}`,
    paymentId: `PAY-${seq}`,
    receiptNo: `ASA-${seq}`,
    studentId: 'stu-203',
    batchId: 'batch-12a',
    monthKey: '2026-11',
    amount: 5000,
    allocations: [{ monthKey: '2026-11', allocatedAmount: 5000 }],
    mode: 'Bank Transfer',
    utr: 'NEFT20261199821',
    paidDate: '2026-11-18',
    recordedBy: 'Rajesh Sharma',
    status: 'reversed',
    source: 'manual',
    screenshotUrl: null,
    notes: 'NEFT transfer bounced / reversed due to beneficiary mismatch.',
  });

  return payments.sort((a, b) => b.paidDate.localeCompare(a.paidDate));
}

export const MOCK_PAYMENTS = buildInitialPayments();
