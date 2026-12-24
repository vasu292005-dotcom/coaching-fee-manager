import { getOverdueDays } from '../utils/date';

export const ACTIVE_SESSION_MONTHS = [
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

export const FEE_PATTERNS = [
  { value: 'monthly', label: 'Monthly', intervalMonths: 1, shortSuffix: '/mo' },
  { value: 'quarterly', label: 'Quarterly (3 mo)', intervalMonths: 3, shortSuffix: '/qtr' },
  { value: 'half_yearly', label: 'Half-Yearly (6 mo)', intervalMonths: 6, shortSuffix: '/6 mo' },
  { value: 'annual', label: 'Annual (12 mo)', intervalMonths: 12, shortSuffix: '/yr' },
];

export function getFeePatternMeta(pattern = 'monthly') {
  return FEE_PATTERNS.find((p) => p.value === pattern) || FEE_PATTERNS[0];
}

/**
 * Returns true if `monthKey` (YYYY-MM) falls on a billing due month for the student's
 * selected fee pattern (Monthly = every 1 mo, Quarterly = every 3 mo, Half-Yearly = every 6 mo, Annual = every 12 mo).
 */
export function isBillingMonthForStudent(student, monthKey) {
  const joinedMonth = (student?.joinedDate || '2026-04-01').slice(0, 7);
  const leftMonth = student?.leftDate ? student.leftDate.slice(0, 7) : null;
  if (!monthKey || monthKey < joinedMonth || (leftMonth && monthKey > leftMonth)) {
    return false;
  }

  const [jy, jm] = joinedMonth.split('-').map(Number);
  const [my, mm] = monthKey.split('-').map(Number);
  const monthsDiff = (my - jy) * 12 + (mm - jm);
  const { intervalMonths } = getFeePatternMeta(student?.feePattern || 'monthly');
  return monthsDiff >= 0 && monthsDiff % intervalMonths === 0;
}

/**
 * Only Reconciled and Recorded payments count toward settled fee allocations.
 * Needs verification (e.g., screenshot-only uploads) and Reversed do not clear dues.
 */
export function isSettledPayment(payment) {
  return (
    payment.status === 'reconciled' ||
    payment.status === 'recorded' ||
    payment.status === 'verified'
  );
}

/**
 * Normalize payments into individual month allocations so all totals,
 * dues, and reports derive from payment_allocations rather than raw transaction rows.
 */
export function flattenPaymentAllocations(payments) {
  const rows = [];
  payments.forEach((payment) => {
    const allocs =
      Array.isArray(payment.allocations) && payment.allocations.length > 0
        ? payment.allocations
        : [{ monthKey: payment.monthKey, allocatedAmount: payment.amount }];

    allocs.forEach((alloc, idx) => {
      rows.push({
        id: `${payment.id}__alloc_${idx}`,
        paymentId: payment.id,
        displayPaymentId: payment.paymentId || payment.receiptNo,
        studentId: payment.studentId,
        batchId: payment.batchId,
        paidDate: payment.paidDate,
        mode: payment.mode,
        status: payment.status,
        settled: isSettledPayment(payment),
        monthKey: alloc.monthKey,
        allocatedAmount: Number(alloc.allocatedAmount || 0),
      });
    });
  });
  return rows;
}

/**
 * Net monthly fee after applying student discount.
 */
export function getStudentNetFee(student) {
  return Math.max(0, Number(student.monthlyFee || 0) - Number(student.discount || 0));
}

/**
 * Summarize payment status for a given student and month key using payment allocations.
 */
export function getStudentMonthFeeStatus(student, monthKey, payments, dueDay = 10) {
  if (!isBillingMonthForStudent(student, monthKey)) {
    return {
      monthKey,
      expected: 0,
      paid: 0,
      pending: 0,
      status: 'not_applicable',
      overdueDays: 0,
    };
  }

  const expected = getStudentNetFee(student);
  const allocations = flattenPaymentAllocations(payments);
  const paid = allocations
    .filter(
      (a) =>
        a.settled &&
        a.studentId === student.id &&
        a.monthKey === monthKey,
    )
    .reduce((sum, a) => sum + a.allocatedAmount, 0);

  const pending = Math.max(0, expected - paid);
  const overdueDays = pending > 0 ? getOverdueDays(monthKey, dueDay) : 0;

  let status = 'paid';
  if (pending > 0 && paid > 0) {
    status = 'partial';
  } else if (pending > 0) {
    status = overdueDays > 15 ? 'overdue' : 'pending';
  }

  return {
    monthKey,
    expected,
    paid,
    pending,
    status,
    overdueDays,
  };
}

/**
 * Compute all open monthly pending/partial/overdue dues across active students
 * strictly from fee obligations minus settled payment allocations.
 */
export function computePendingDues(students, batches, payments, dueDay = 10) {
  const batchMap = new Map(batches.map((b) => [b.id, b]));
  const lastPaymentByStudent = new Map();

  payments.forEach((p) => {
    if (!isSettledPayment(p) || !p.paidDate) return;
    const prev = lastPaymentByStudent.get(p.studentId);
    if (!prev || p.paidDate > prev) {
      lastPaymentByStudent.set(p.studentId, p.paidDate);
    }
  });

  const dues = [];

  students
    .filter((s) => s.status === 'active')
    .forEach((student) => {
      const batch = batchMap.get(student.batchId);
      const lastPaymentDate = lastPaymentByStudent.get(student.id) || null;
      ACTIVE_SESSION_MONTHS.forEach((monthKey) => {
        const info = getStudentMonthFeeStatus(student, monthKey, payments, dueDay);
        if (info.pending > 0) {
          dues.push({
            id: `${student.id}__${monthKey}`,
            studentId: student.id,
            studentName: student.name,
            rollNo: student.rollNo,
            classLevel: student.classLevel,
            batchId: student.batchId,
            batchName: batch?.name || 'Unassigned',
            guardianName: student.guardianName,
            guardianPhone: student.guardianPhone,
            monthKey,
            expected: info.expected,
            paid: info.paid,
            pending: info.pending,
            lastPaymentDate,
            status: info.status,
            overdueDays: info.overdueDays,
          });
        }
      });
    });

  return dues.sort((a, b) => b.overdueDays - a.overdueDays || b.pending - a.pending);
}

/**
 * Build student summary with total paid, total pending, and overall status from allocations.
 */
export function computeStudentFeeSummary(student, payments, dueDay = 10) {
  let totalExpected = 0;
  let totalPaid = 0;
  let overdueCount = 0;
  let pendingCount = 0;
  let partialCount = 0;

  ACTIVE_SESSION_MONTHS.forEach((monthKey) => {
    const info = getStudentMonthFeeStatus(student, monthKey, payments, dueDay);
    if (info.status === 'not_applicable') return;
    totalExpected += info.expected;
    totalPaid += info.paid;
    if (info.status === 'overdue') overdueCount += 1;
    else if (info.status === 'partial') partialCount += 1;
    else if (info.status === 'pending') pendingCount += 1;
  });

  const totalPending = Math.max(0, totalExpected - totalPaid);
  let overallStatus = 'paid';
  if (totalPending > 0 && totalPaid === 0) {
    overallStatus = overdueCount > 0 ? 'overdue' : 'pending';
  } else if (totalPending > 0 && totalPaid > 0) {
    overallStatus = partialCount > 0 ? 'partial' : overdueCount > 0 ? 'overdue' : 'partial';
  } else if (pendingCount > 0 || overdueCount > 0) {
    overallStatus = 'pending';
  }

  return {
    totalExpected,
    totalPaid,
    totalPending,
    overallStatus,
  };
}
