import { apiClient } from './apiClient';
import { calculateRate } from '../utils/currency';
import { formatDate, formatMonthKey } from '../utils/date';
import {
  ACTIVE_SESSION_MONTHS,
  computePendingDues,
  computeStudentFeeSummary,
  flattenPaymentAllocations,
  getStudentMonthFeeStatus,
} from '../utils/feeCalculator';

function filterSettledAllocations(payments, { startDate, endDate, classFilter = 'all', students }) {
  const studentMap = students ? new Map(students.map((s) => [s.id, s])) : null;
  const allocations = flattenPaymentAllocations(payments);

  return allocations.filter((alloc) => {
    if (!alloc.settled) return false;
    if (startDate && alloc.paidDate < startDate) return false;
    if (endDate && alloc.paidDate > endDate) return false;
    if (classFilter !== 'all' && studentMap) {
      const stu = studentMap.get(alloc.studentId);
      if (stu?.classLevel !== classFilter) return false;
    }
    return true;
  });
}

function getWeekStartIso(isoDate) {
  if (!isoDate) return 'unknown';
  const date = new Date(`${String(isoDate).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return 'unknown';
  const day = date.getDay();
  const diffToMon = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diffToMon);
  return date.toISOString().slice(0, 10);
}

/**
 * Financial aggregation service where every collection, due, and student status
 * figure is calculated strictly from payment allocations rather than raw transactions.
 */
export const reportService = {
  async fetchMonthlyReport({ startMonth, endMonth, classLevel } = {}) {
    return apiClient.get('/api/reports/monthly', {
      query: {
        start_month: startMonth,
        end_month: endMonth,
        class_level: classLevel,
      },
    });
  },

  async fetchPendingReport({ classLevel, batchId, monthKey } = {}) {
    return apiClient.get('/api/reports/pending', {
      query: {
        class_level: classLevel,
        batch_id: batchId,
        month_key: monthKey,
      },
    });
  },

  buildMonthlySeries(students, payments, { classFilter = 'all', batchFilter = 'all', startDate, endDate } = {}) {
    const startMonth = startDate ? startDate.slice(0, 7) : null;
    const endMonth = endDate ? endDate.slice(0, 7) : null;

    const filteredStudents = students.filter((s) => {
      if (s.status !== 'active') return false;
      if (classFilter !== 'all' && s.classLevel !== classFilter) return false;
      if (batchFilter !== 'all' && s.batchId !== batchFilter) return false;
      return true;
    });

    return ACTIVE_SESSION_MONTHS.filter((mKey) => {
      if (startMonth && mKey < startMonth) return false;
      if (endMonth && mKey > endMonth) return false;
      return true;
    }).map((monthKey) => {
      let expected = 0;
      let collected = 0;
      let pending = 0;

      filteredStudents.forEach((student) => {
        const status = getStudentMonthFeeStatus(student, monthKey, payments);
        expected += status.expected;
        collected += status.paid;
        pending += status.pending;
      });

      return {
        monthKey,
        month: formatMonthKey(monthKey).replace(' 2026', ''),
        monthLabel: formatMonthKey(monthKey),
        expected,
        collected,
        pending,
        collectionRate: calculateRate(collected, expected),
      };
    });
  },

  buildDailyCollectionReport(payments, students, { startDate, endDate, classFilter = 'all' } = {}) {
    const filtered = filterSettledAllocations(payments, {
      startDate,
      endDate,
      classFilter,
      students,
    });

    const byDate = new Map();
    filtered.forEach((alloc) => {
      const existing = byDate.get(alloc.paidDate) || {
        date: alloc.paidDate,
        label: formatDate(alloc.paidDate),
        allocationsCount: 0,
        paymentIds: new Set(),
        upiAndBank: 0,
        cash: 0,
        collected: 0,
      };
      existing.allocationsCount += 1;
      existing.paymentIds.add(alloc.paymentId);
      if (alloc.mode === 'Cash') existing.cash += alloc.allocatedAmount;
      else existing.upiAndBank += alloc.allocatedAmount;
      existing.collected += alloc.allocatedAmount;
      byDate.set(alloc.paidDate, existing);
    });

    return Array.from(byDate.values())
      .map((row) => ({
        date: row.date,
        label: row.label,
        transactions: row.paymentIds.size,
        allocationsCount: row.allocationsCount,
        upiAndBank: row.upiAndBank,
        cash: row.cash,
        collected: row.collected,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
  },

  buildWeeklyCollectionReport(payments, students, { startDate, endDate, classFilter = 'all' } = {}) {
    const filtered = filterSettledAllocations(payments, {
      startDate,
      endDate,
      classFilter,
      students,
    });

    const byWeek = new Map();
    filtered.forEach((alloc) => {
      const weekStart = getWeekStartIso(alloc.paidDate);
      const existing = byWeek.get(weekStart) || {
        weekStart,
        label: `Wk ${formatDate(weekStart).replace(' 2026', '')}`,
        paymentIds: new Set(),
        allocationsCount: 0,
        collected: 0,
        upiAndBank: 0,
        cash: 0,
      };
      existing.allocationsCount += 1;
      existing.paymentIds.add(alloc.paymentId);
      if (alloc.mode === 'Cash') existing.cash += alloc.allocatedAmount;
      else existing.upiAndBank += alloc.allocatedAmount;
      existing.collected += alloc.allocatedAmount;
      byWeek.set(weekStart, existing);
    });

    return Array.from(byWeek.values())
      .map((row) => ({
        weekStart: row.weekStart,
        label: row.label,
        transactions: row.paymentIds.size,
        allocationsCount: row.allocationsCount,
        collected: row.collected,
        upiAndBank: row.upiAndBank,
        cash: row.cash,
      }))
      .sort((a, b) => a.weekStart.localeCompare(b.weekStart));
  },

  buildBatchCollectionReport(batches, students, payments, { startDate, endDate, classFilter = 'all', dueDay = 10 } = {}) {
    const rangedAllocations = filterSettledAllocations(payments, {
      startDate,
      endDate,
      classFilter,
      students,
    });

    return batches
      .filter((b) => classFilter === 'all' || b.classLevel === classFilter)
      .map((batch) => {
        const batchStudents = students.filter((s) => s.batchId === batch.id && s.status === 'active');
        const collectedInRange = rangedAllocations
          .filter((a) => a.batchId === batch.id)
          .reduce((sum, a) => sum + a.allocatedAmount, 0);

        let expectedSession = 0;
        let pendingSession = 0;
        batchStudents.forEach((stu) => {
          const summary = computeStudentFeeSummary(stu, payments, dueDay);
          expectedSession += summary.totalExpected;
          pendingSession += summary.totalPending;
        });

        return {
          batchId: batch.id,
          batchCode: batch.batchCode || batch.id.toUpperCase(),
          batchName: batch.name,
          classLevel: batch.classLevel,
          studentCount: batchStudents.length,
          collected: collectedInRange,
          expected: expectedSession,
          pending: pendingSession,
          collectionRate: calculateRate(collectedInRange, expectedSession),
        };
      });
  },

  buildClassCollectionReport(students, payments, { startDate, endDate, classFilter = 'all', dueDay = 10 } = {}) {
    const dynamicClasses = Array.from(
      new Set(students.map((s) => String(s.classLevel || '').trim()).filter(Boolean)),
    );
    const classes =
      classFilter === 'all'
        ? dynamicClasses.length > 0
          ? dynamicClasses
          : ['11th', '12th']
        : [classFilter];
    const rangedAllocations = filterSettledAllocations(payments, {
      startDate,
      endDate,
      classFilter,
      students,
    });
    const studentMap = new Map(students.map((s) => [s.id, s]));

    return classes.map((cls) => {
      const classStudents = students.filter((s) => s.status === 'active' && s.classLevel === cls);
      const collected = rangedAllocations
        .filter((a) => studentMap.get(a.studentId)?.classLevel === cls)
        .reduce((sum, a) => sum + a.allocatedAmount, 0);

      let expected = 0;
      let pending = 0;
      classStudents.forEach((stu) => {
        const summary = computeStudentFeeSummary(stu, payments, dueDay);
        expected += summary.totalExpected;
        pending += summary.totalPending;
      });

      return {
        classLevel: cls,
        label: `Class ${cls}`,
        studentCount: classStudents.length,
        collected,
        expected,
        pending,
        collectionRate: calculateRate(collected, expected),
      };
    });
  },

  buildStudentFeeReport(students, batches, payments, { startDate, endDate, classFilter = 'all', dueDay = 10 } = {}) {
    const batchMap = new Map(batches.map((b) => [b.id, b]));
    const rangedAllocations = filterSettledAllocations(payments, {
      startDate,
      endDate,
      classFilter,
      students,
    });

    return students
      .filter((s) => classFilter === 'all' || s.classLevel === classFilter)
      .map((student) => {
        const batch = batchMap.get(student.batchId);
        const summary = computeStudentFeeSummary(student, payments, dueDay);
        const paidInRange = rangedAllocations
          .filter((a) => a.studentId === student.id)
          .reduce((sum, a) => sum + a.allocatedAmount, 0);

        let paymentStatus = 'paid';
        if (student.status === 'inactive') {
          paymentStatus = 'inactive';
        } else if (summary.totalPending > 0 && summary.totalPaid === 0) {
          paymentStatus = 'unpaid';
        } else if (summary.totalPending > 0 && summary.totalPaid > 0) {
          paymentStatus = 'partial';
        }

        return {
          id: student.id,
          rollNo: student.rollNo,
          studentName: student.name,
          classLevel: student.classLevel,
          batchName: batch?.name || 'Unassigned',
          expected: summary.totalExpected,
          paidInRange,
          totalPaid: summary.totalPaid,
          pending: summary.totalPending,
          status: paymentStatus,
        };
      });
  },

  /**
   * Calculate Paid, Partially Paid, and Unpaid active student counts for a target month
   * (or across the active session when monthKey === 'all') strictly from allocations.
   */
  buildStudentStatusCounts(students, payments, { classFilter = 'all', monthKey = '2026-12', dueDay = 10 } = {}) {
    const activeStudents = students.filter(
      (s) => s.status === 'active' && (classFilter === 'all' || s.classLevel === classFilter),
    );

    let paid = 0;
    let partial = 0;
    let unpaid = 0;

    activeStudents.forEach((stu) => {
      if (monthKey === 'all') {
        const summary = computeStudentFeeSummary(stu, payments, dueDay);
        if (summary.totalPending === 0) paid += 1;
        else if (summary.totalPaid > 0) partial += 1;
        else unpaid += 1;
      } else {
        const info = getStudentMonthFeeStatus(stu, monthKey, payments, dueDay);
        if (info.status === 'not_applicable') return;
        if (info.pending === 0) paid += 1;
        else if (info.paid > 0) partial += 1;
        else unpaid += 1;
      }
    });

    return {
      totalActive: activeStudents.length,
      paid,
      partial,
      unpaid,
      chartData: [
        { name: 'Paid', count: paid, fill: '#059669' },
        { name: 'Partially Paid', count: partial, fill: '#d97706' },
        { name: 'Unpaid', count: unpaid, fill: '#dc2626' },
      ],
    };
  },

  buildPendingFeeReport(students, batches, payments, { startDate, endDate, classFilter = 'all', dueDay = 10 } = {}) {
    const startMonth = startDate ? startDate.slice(0, 7) : null;
    const endMonth = endDate ? endDate.slice(0, 7) : null;

    return computePendingDues(students, batches, payments, dueDay).filter((due) => {
      if (classFilter !== 'all' && due.classLevel !== classFilter) return false;
      if (startMonth && due.monthKey < startMonth) return false;
      if (endMonth && due.monthKey > endMonth) return false;
      return true;
    });
  },

  buildBatchBreakdown(batches, students, payments, monthKey = '2026-12') {
    return batches.map((batch) => {
      const batchStudents = students.filter((s) => s.batchId === batch.id && s.status === 'active');
      let expected = 0;
      let collected = 0;
      let pending = 0;

      batchStudents.forEach((student) => {
        const info = getStudentMonthFeeStatus(student, monthKey, payments);
        expected += info.expected;
        collected += info.paid;
        pending += info.pending;
      });

      return {
        batchId: batch.id,
        batchName: batch.name,
        classLevel: batch.classLevel,
        studentCount: batchStudents.length,
        expected,
        collected,
        pending,
        collectionRate: calculateRate(collected, expected),
      };
    });
  },
};
