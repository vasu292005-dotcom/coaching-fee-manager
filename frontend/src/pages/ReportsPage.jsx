import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Download,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { ChartTooltip } from '../components/charts/ChartTooltip';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card, CardHeader } from '../components/common/Card';
import { DataTable } from '../components/common/DataTable';
import { EmptyState } from '../components/common/EmptyState';
import { FilterBar, SelectFilter } from '../components/common/FilterBar';
import { LoadingState } from '../components/common/LoadingState';
import { MetricStrip } from '../components/common/MetricStrip';
import { PageHeader } from '../components/layout/PageHeader';
import { ReportChartPanel } from '../components/reports/ReportChartPanel';
import { env } from '../config/env';
import { useAuth } from '../hooks/useAuth';
import { useCoachingData } from '../hooks/useCoachingData';
import { useToast } from '../hooks/useToast';
import { reportService } from '../services/reportService';
import { buildClassFilterOptions } from '../utils/classLevels';
import { calculateRate, formatINR } from '../utils/currency';
import { formatDate, formatMonthKey } from '../utils/date';
import { exportToCsv } from '../utils/exportCsv';
import { ACTIVE_SESSION_MONTHS, flattenPaymentAllocations } from '../utils/feeCalculator';

const REPORT_TABS = [
  { id: 'daily', label: '1. Daily Collection' },
  { id: 'weekly', label: '2. Weekly Collection' },
  { id: 'monthly', label: '3. Monthly Collection' },
  { id: 'batch', label: '4. Batch-Wise' },
  { id: 'class', label: '5. Class-Wise' },
  { id: 'student', label: '6. Student-Wise' },
  { id: 'pending', label: '7. Pending Fees' },
];

export function ReportsPage() {
  const { user } = useAuth();
  const { students, batches, payments, settings, apiConnected } = useCoachingData();
  const { addToast } = useToast();

  const [activeReport, setActiveReport] = useState('monthly');
  const [startDate, setStartDate] = useState('2026-04-01');
  const [endDate, setEndDate] = useState('2026-12-31');
  const [classFilter, setClassFilter] = useState('all');
  const [statusMonthFilter, setStatusMonthFilter] = useState('2026-12');
  const [reportsLoading, setReportsLoading] = useState(false);

  useEffect(() => {
    if (!user?.id || !apiConnected) return undefined;

    let cancelled = false;
    Promise.resolve().then(async () => {
      if (cancelled) return;
      setReportsLoading(true);
      try {
        await Promise.all([
          reportService.fetchMonthlyReport({
            startMonth: startDate ? startDate.slice(0, 7) : undefined,
            endMonth: endDate ? endDate.slice(0, 7) : undefined,
            classLevel: classFilter,
          }),
          reportService.fetchPendingReport({
            classLevel: classFilter,
          }),
        ]);
      } catch (err) {
        if (!cancelled && (!err?.isNetworkError || !env.useMockData)) {
          addToast({
            type: 'error',
            title: 'Report sync warning',
            message: err?.message || 'Showing locally calculated figures while backend sync retries.',
          });
        }
      } finally {
        if (!cancelled) setReportsLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [user?.id, apiConnected, startDate, endDate, classFilter, addToast]);

  const queryOpts = useMemo(
    () => ({
      startDate,
      endDate,
      classFilter,
      dueDay: settings.monthlyDueDay,
    }),
    [startDate, endDate, classFilter, settings.monthlyDueDay],
  );

  // All 7 reports computed from the exact same underlying state
  const dailyData = useMemo(
    () => reportService.buildDailyCollectionReport(payments, students, queryOpts),
    [payments, students, queryOpts],
  );
  const weeklyData = useMemo(
    () => reportService.buildWeeklyCollectionReport(payments, students, queryOpts),
    [payments, students, queryOpts],
  );
  const monthlyData = useMemo(
    () => reportService.buildMonthlySeries(students, payments, queryOpts),
    [students, payments, queryOpts],
  );
  const batchData = useMemo(
    () => reportService.buildBatchCollectionReport(batches, students, payments, queryOpts),
    [batches, students, payments, queryOpts],
  );
  const classData = useMemo(
    () => reportService.buildClassCollectionReport(students, payments, queryOpts),
    [students, payments, queryOpts],
  );
  const studentData = useMemo(
    () => reportService.buildStudentFeeReport(students, batches, payments, queryOpts),
    [students, batches, payments, queryOpts],
  );
  const pendingData = useMemo(
    () => reportService.buildPendingFeeReport(students, batches, payments, queryOpts),
    [students, batches, payments, queryOpts],
  );

  const studentStatusBreakdown = useMemo(
    () =>
      reportService.buildStudentStatusCounts(students, payments, {
        classFilter,
        monthKey: statusMonthFilter,
        dueDay: settings.monthlyDueDay,
      }),
    [students, payments, classFilter, statusMonthFilter, settings.monthlyDueDay],
  );

  const rangeSummary = useMemo(() => {
    const studentMap = new Map(students.map((s) => [s.id, s]));
    const settledAllocations = flattenPaymentAllocations(payments).filter((alloc) => {
      if (!alloc.settled) return false;
      if (startDate && alloc.paidDate < startDate) return false;
      if (endDate && alloc.paidDate > endDate) return false;
      if (classFilter !== 'all' && studentMap.get(alloc.studentId)?.classLevel !== classFilter) {
        return false;
      }
      return true;
    });

    const collectedInRange = settledAllocations.reduce((s, a) => s + a.allocatedAmount, 0);
    const totalExpected = monthlyData.reduce((s, m) => s + m.expected, 0);
    const totalPending = pendingData.reduce((s, d) => s + d.pending, 0);

    return {
      collectedInRange,
      allocationsCount: settledAllocations.length,
      totalPending,
      efficiency: calculateRate(collectedInRange, totalExpected),
    };
  }, [payments, students, startDate, endDate, classFilter, monthlyData, pendingData]);

  const applyPresetRange = (preset) => {
    if (preset === 'session') {
      setStartDate('2026-04-01');
      setEndDate('2026-12-31');
    } else if (preset === 'dec') {
      setStartDate('2026-12-01');
      setEndDate('2026-12-31');
    } else if (preset === 'nov_dec') {
      setStartDate('2026-11-01');
      setEndDate('2026-12-31');
    }
  };

  const handleExportCsv = () => {
    const suffix = `${startDate || 'start'}_to_${endDate || 'end'}`;
    let exportedCount = 0;

    if (activeReport === 'daily') {
      exportToCsv(
        `daily-collection-report-${suffix}.csv`,
        ['Date', 'Transactions', 'UPI & Bank (INR)', 'Cash (INR)', 'Total Collected (INR)'],
        dailyData.map((r) => [r.date, r.transactions, r.upiAndBank, r.cash, r.collected]),
      );
      exportedCount = dailyData.length;
    } else if (activeReport === 'weekly') {
      exportToCsv(
        `weekly-collection-report-${suffix}.csv`,
        ['Week Start', 'Transactions', 'UPI & Bank (INR)', 'Cash (INR)', 'Total Collected (INR)'],
        weeklyData.map((r) => [r.weekStart, r.transactions, r.upiAndBank, r.cash, r.collected]),
      );
      exportedCount = weeklyData.length;
    } else if (activeReport === 'monthly') {
      exportToCsv(
        `monthly-collection-report-${suffix}.csv`,
        ['Month', 'Expected (INR)', 'Collected (INR)', 'Pending (INR)', 'Collection Rate (%)'],
        monthlyData.map((r) => [r.monthLabel, r.expected, r.collected, r.pending, `${r.collectionRate}%`]),
      );
      exportedCount = monthlyData.length;
    } else if (activeReport === 'batch') {
      exportToCsv(
        `batch-collection-report-${suffix}.csv`,
        ['Batch ID', 'Batch Name', 'Class', 'Active Students', 'Collected in Range (INR)', 'Session Expected (INR)', 'Pending (INR)', 'Rate (%)'],
        batchData.map((r) => [r.batchCode, r.batchName, r.classLevel, r.studentCount, r.collected, r.expected, r.pending, `${r.collectionRate}%`]),
      );
      exportedCount = batchData.length;
    } else if (activeReport === 'class') {
      exportToCsv(
        `class-collection-report-${suffix}.csv`,
        ['Class', 'Active Students', 'Collected in Range (INR)', 'Session Expected (INR)', 'Pending (INR)', 'Rate (%)'],
        classData.map((r) => [r.label, r.studentCount, r.collected, r.expected, r.pending, `${r.collectionRate}%`]),
      );
      exportedCount = classData.length;
    } else if (activeReport === 'student') {
      exportToCsv(
        `student-fee-report-${suffix}.csv`,
        ['Student ID', 'Student Name', 'Class', 'Batch', 'Session Expected (INR)', 'Paid in Range (INR)', 'Total Session Paid (INR)', 'Pending Balance (INR)', 'Status'],
        studentData.map((r) => [r.rollNo, r.studentName, r.classLevel, r.batchName, r.expected, r.paidInRange, r.totalPaid, r.pending, r.status]),
      );
      exportedCount = studentData.length;
    } else {
      exportToCsv(
        `pending-fee-report-${suffix}.csv`,
        ['Student ID', 'Student Name', 'Class', 'Batch', 'Fee Month', 'Total Due (INR)', 'Paid (INR)', 'Remaining Balance (INR)', 'Last Payment Date', 'Status'],
        pendingData.map((r) => [
          r.rollNo,
          r.studentName,
          r.classLevel,
          r.batchName,
          formatMonthKey(r.monthKey),
          r.expected,
          r.paid,
          r.pending,
          r.lastPaymentDate ? formatDate(r.lastPaymentDate) : 'No payments yet',
          r.status,
        ]),
      );
      exportedCount = pendingData.length;
    }

    addToast({
      type: 'success',
      title: 'CSV report exported',
      message: `Downloaded ${exportedCount} row(s) from the ${activeReport} report.`,
    });
  };

  const tableConfigs = {
    daily: {
      rowKey: (r) => r.date,
      data: dailyData,
      columns: [
        { key: 'label', header: 'Date' },
        { key: 'transactions', header: 'Transactions', render: (r) => <span className="tabular-nums">{r.transactions}</span> },
        { key: 'upiAndBank', header: 'UPI / Bank', render: (r) => <span className="tabular-nums">{formatINR(r.upiAndBank)}</span> },
        { key: 'cash', header: 'Cash', render: (r) => <span className="tabular-nums">{formatINR(r.cash)}</span> },
        { key: 'collected', header: 'Total Collected', render: (r) => <span className="font-semibold text-emerald-700 tabular-nums">{formatINR(r.collected)}</span> },
      ],
      mobileCardRender: (r) => (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-slate-900">{r.label}</span>
            <span className="font-bold text-emerald-700 tabular-nums">{formatINR(r.collected)}</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 tabular-nums">
            <span>{r.transactions} txn(s)</span>
            <span>UPI/Bank: {formatINR(r.upiAndBank)}</span>
            <span>Cash: {formatINR(r.cash)}</span>
          </div>
        </div>
      ),
    },
    weekly: {
      rowKey: (r) => r.weekStart,
      data: weeklyData,
      columns: [
        { key: 'weekStart', header: 'Week Starting', render: (r) => <span className="tabular-nums font-medium">{formatDate(r.weekStart)}</span> },
        { key: 'transactions', header: 'Transactions', render: (r) => <span className="tabular-nums">{r.transactions}</span> },
        { key: 'upiAndBank', header: 'UPI / Bank', render: (r) => <span className="tabular-nums">{formatINR(r.upiAndBank)}</span> },
        { key: 'cash', header: 'Cash', render: (r) => <span className="tabular-nums">{formatINR(r.cash)}</span> },
        { key: 'collected', header: 'Total Collected', render: (r) => <span className="font-semibold text-emerald-700 tabular-nums">{formatINR(r.collected)}</span> },
      ],
      mobileCardRender: (r) => (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-slate-900 tabular-nums">
              Week of {formatDate(r.weekStart)}
            </span>
            <span className="font-bold text-emerald-700 tabular-nums">{formatINR(r.collected)}</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 tabular-nums">
            <span>{r.transactions} txn(s)</span>
            <span>UPI/Bank: {formatINR(r.upiAndBank)}</span>
            <span>Cash: {formatINR(r.cash)}</span>
          </div>
        </div>
      ),
    },
    monthly: {
      rowKey: (r) => r.monthKey,
      data: monthlyData,
      columns: [
        { key: 'monthLabel', header: 'Month' },
        { key: 'expected', header: 'Expected', render: (r) => <span className="tabular-nums">{formatINR(r.expected)}</span> },
        { key: 'collected', header: 'Collected', render: (r) => <span className="font-semibold text-emerald-700 tabular-nums">{formatINR(r.collected)}</span> },
        { key: 'pending', header: 'Pending', render: (r) => <span className="font-semibold text-rose-600 tabular-nums">{formatINR(r.pending)}</span> },
        { key: 'collectionRate', header: 'Collection %', render: (r) => <span className="font-semibold tabular-nums">{r.collectionRate}%</span> },
      ],
      mobileCardRender: (r) => (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-slate-900">{r.monthLabel}</span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 tabular-nums">
              {r.collectionRate}% collected
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs tabular-nums pt-1 border-t border-slate-100">
            <div>
              <p className="text-slate-500">Expected</p>
              <p className="font-medium text-slate-900">{formatINR(r.expected)}</p>
            </div>
            <div>
              <p className="text-slate-500">Collected</p>
              <p className="font-semibold text-emerald-700">{formatINR(r.collected)}</p>
            </div>
            <div>
              <p className="text-slate-500">Pending</p>
              <p className="font-semibold text-rose-600">{formatINR(r.pending)}</p>
            </div>
          </div>
        </div>
      ),
    },
    batch: {
      rowKey: (r) => r.batchId,
      data: batchData,
      columns: [
        { key: 'batchName', header: 'Batch', render: (r) => <span className="font-semibold text-slate-900">{r.batchName} ({r.batchCode})</span> },
        { key: 'classLevel', header: 'Class', render: (r) => <Badge variant={r.classLevel} /> },
        { key: 'studentCount', header: 'Active Students', render: (r) => <span className="tabular-nums">{r.studentCount}</span> },
        { key: 'collected', header: 'Collected (Range)', render: (r) => <span className="font-semibold text-emerald-700 tabular-nums">{formatINR(r.collected)}</span> },
        { key: 'pending', header: 'Pending Balance', render: (r) => <span className="font-semibold text-rose-600 tabular-nums">{formatINR(r.pending)}</span> },
        { key: 'collectionRate', header: 'Rate %', render: (r) => <span className="tabular-nums font-medium">{r.collectionRate}%</span> },
      ],
      mobileCardRender: (r) => (
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-semibold text-slate-900">{r.batchName}</p>
              <p className="text-xs text-slate-500">{r.batchCode} · {r.studentCount} active student(s)</p>
            </div>
            <Badge variant={r.classLevel} />
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs tabular-nums pt-1.5 border-t border-slate-100">
            <div>
              <p className="text-slate-500">Collected</p>
              <p className="font-semibold text-emerald-700">{formatINR(r.collected)}</p>
            </div>
            <div>
              <p className="text-slate-500">Pending</p>
              <p className="font-semibold text-rose-600">{formatINR(r.pending)}</p>
            </div>
            <div>
              <p className="text-slate-500">Rate</p>
              <p className="font-semibold text-slate-900">{r.collectionRate}%</p>
            </div>
          </div>
        </div>
      ),
    },
    class: {
      rowKey: (r) => r.classLevel,
      data: classData,
      columns: [
        { key: 'label', header: 'Class', render: (r) => <Badge variant={r.classLevel} /> },
        { key: 'studentCount', header: 'Active Students', render: (r) => <span className="tabular-nums">{r.studentCount}</span> },
        { key: 'expected', header: 'Session Expected', render: (r) => <span className="tabular-nums">{formatINR(r.expected)}</span> },
        { key: 'collected', header: 'Collected (Range)', render: (r) => <span className="font-semibold text-emerald-700 tabular-nums">{formatINR(r.collected)}</span> },
        { key: 'pending', header: 'Pending Balance', render: (r) => <span className="font-semibold text-rose-600 tabular-nums">{formatINR(r.pending)}</span> },
        { key: 'collectionRate', header: 'Rate %', render: (r) => <span className="tabular-nums font-medium">{r.collectionRate}%</span> },
      ],
      mobileCardRender: (r) => (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Badge variant={r.classLevel} />
            <span className="text-xs text-slate-600 tabular-nums">
              {r.studentCount} active · {r.collectionRate}% collected
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs tabular-nums pt-1.5 border-t border-slate-100">
            <div>
              <p className="text-slate-500">Expected</p>
              <p className="font-medium text-slate-900">{formatINR(r.expected)}</p>
            </div>
            <div>
              <p className="text-slate-500">Collected</p>
              <p className="font-semibold text-emerald-700">{formatINR(r.collected)}</p>
            </div>
            <div>
              <p className="text-slate-500">Pending</p>
              <p className="font-semibold text-rose-600">{formatINR(r.pending)}</p>
            </div>
          </div>
        </div>
      ),
    },
    student: {
      rowKey: (r) => r.id,
      data: studentData,
      columns: [
        { key: 'rollNo', header: 'Student ID', render: (r) => <span className="font-mono text-xs">{r.rollNo}</span> },
        { key: 'studentName', header: 'Student Name', render: (r) => <span className="font-semibold text-slate-900">{r.studentName}</span> },
        { key: 'classLevel', header: 'Class', render: (r) => <Badge variant={r.classLevel} /> },
        { key: 'batchName', header: 'Batch' },
        { key: 'paidInRange', header: 'Paid (Range)', render: (r) => <span className="tabular-nums text-slate-700">{formatINR(r.paidInRange)}</span> },
        { key: 'totalPaid', header: 'Session Paid', render: (r) => <span className="font-semibold text-emerald-700 tabular-nums">{formatINR(r.totalPaid)}</span> },
        { key: 'pending', header: 'Pending', render: (r) => <span className={`font-semibold tabular-nums ${r.pending > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>{formatINR(r.pending)}</span> },
        { key: 'status', header: 'Status', render: (r) => <Badge variant={r.status} /> },
      ],
      mobileCardRender: (r) => (
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-semibold text-slate-900">{r.studentName}</p>
              <p className="text-xs text-slate-500">{r.rollNo} · {r.batchName}</p>
            </div>
            <div className="flex items-center gap-1.5">
              <Badge variant={r.classLevel} />
              <Badge variant={r.status} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs tabular-nums pt-1.5 border-t border-slate-100">
            <div>
              <p className="text-slate-500">In Range</p>
              <p className="font-medium text-slate-800">{formatINR(r.paidInRange)}</p>
            </div>
            <div>
              <p className="text-slate-500">Session Paid</p>
              <p className="font-semibold text-emerald-700">{formatINR(r.totalPaid)}</p>
            </div>
            <div>
              <p className="text-slate-500">Pending</p>
              <p className={`font-semibold ${r.pending > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                {formatINR(r.pending)}
              </p>
            </div>
          </div>
        </div>
      ),
    },
    pending: {
      rowKey: (r) => r.id,
      data: pendingData,
      columns: [
        { key: 'studentName', header: 'Student Name', render: (r) => <span className="font-semibold text-slate-900">{r.studentName}</span> },
        { key: 'classLevel', header: 'Class', render: (r) => <Badge variant={r.classLevel} /> },
        { key: 'batchName', header: 'Batch' },
        { key: 'monthKey', header: 'Fee Month', render: (r) => formatMonthKey(r.monthKey) },
        { key: 'expected', header: 'Total Due', render: (r) => <span className="tabular-nums">{formatINR(r.expected)}</span> },
        { key: 'paid', header: 'Paid', render: (r) => <span className="text-emerald-700 tabular-nums">{formatINR(r.paid)}</span> },
        { key: 'pending', header: 'Remaining', render: (r) => <span className="font-bold text-rose-600 tabular-nums">{formatINR(r.pending)}</span> },
        { key: 'status', header: 'Status', render: (r) => <Badge variant={r.status} /> },
      ],
      mobileCardRender: (r) => (
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-semibold text-slate-900">{r.studentName}</p>
              <p className="text-xs text-slate-500">{r.batchName} · {formatMonthKey(r.monthKey)}</p>
            </div>
            <div className="flex items-center gap-1.5">
              <Badge variant={r.classLevel} />
              <Badge variant={r.status} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs tabular-nums pt-1.5 border-t border-slate-100">
            <div>
              <p className="text-slate-500">Total Due</p>
              <p className="font-medium text-slate-900">{formatINR(r.expected)}</p>
            </div>
            <div>
              <p className="text-slate-500">Paid</p>
              <p className="font-semibold text-emerald-700">{formatINR(r.paid)}</p>
            </div>
            <div>
              <p className="text-slate-500">Remaining</p>
              <p className="font-bold text-rose-600">{formatINR(r.pending)}</p>
            </div>
          </div>
        </div>
      ),
    },
  };

  const activeTable = tableConfigs[activeReport];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Reports"
        description="Daily, weekly, monthly, batch-wise, class-wise, student-wise, and pending fee analytics derived from live payment records."
        actions={
          <Button
            variant="secondary"
            onClick={handleExportCsv}
            disabled={activeTable.data.length === 0}
          >
            <Download className="w-4 h-4" />
            Export Current Report CSV
          </Button>
        }
      />

      {/* Date Range & Class Filters */}
      <FilterBar>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs font-medium text-slate-600">From:</label>
          <input
            type="date"
            aria-label="Report start date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="h-9 px-3 text-[13px] bg-white border border-slate-200/90 rounded-lg tabular-nums transition-all focus:outline-none focus:ring-3 focus:ring-indigo-500/12 focus:border-indigo-500"
          />
          <label className="text-xs font-medium text-slate-600 ml-1">To:</label>
          <input
            type="date"
            aria-label="Report end date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="h-9 px-3 text-[13px] bg-white border border-slate-200/90 rounded-lg tabular-nums transition-all focus:outline-none focus:ring-3 focus:ring-indigo-500/12 focus:border-indigo-500"
          />
        </div>

        <SelectFilter
          label="Filter by Class"
          value={classFilter}
          onChange={setClassFilter}
          options={buildClassFilterOptions(students, batches, { allLabel: 'All Classes' })}
        />

        <div className="flex flex-wrap gap-1.5 ml-auto">
          <Button size="sm" variant="ghost" onClick={() => applyPresetRange('dec')}>
            Dec 2026
          </Button>
          <Button size="sm" variant="ghost" onClick={() => applyPresetRange('nov_dec')}>
            Nov–Dec
          </Button>
          <Button size="sm" variant="ghost" onClick={() => applyPresetRange('session')}>
            Full Session
          </Button>
        </div>
      </FilterBar>

      {/* Top Calculated Summary KPIs (Derived strictly from payment allocations) */}
      {reportsLoading ? (
        <LoadingState variant="cards" />
      ) : (
        <MetricStrip
          items={[
            {
              label: 'Total Collection',
              value: formatINR(rangeSummary.collectedInRange),
              subtext: `${rangeSummary.allocationsCount} settled allocation(s) in range`,
              tone: 'success',
            },
            {
              label: 'Total Outstanding Fees',
              value: formatINR(rangeSummary.totalPending),
              subtext: `${pendingData.length} unpaid / partial month(s)`,
              tone: 'danger',
            },
            {
              label: 'Collection Efficiency',
              value: `${rangeSummary.efficiency}%`,
              subtext: 'Allocated vs. expected in range',
              tone: 'ink',
            },
            {
              label: `Students (${statusMonthFilter === 'all' ? 'Session' : formatMonthKey(statusMonthFilter)})`,
              value: `${studentStatusBreakdown.paid} / ${studentStatusBreakdown.partial} / ${studentStatusBreakdown.unpaid}`,
              subtext: 'Paid / Partially Paid / Unpaid',
              tone: 'neutral',
            },
          ]}
        />
      )}

      {/* Paid, Partially Paid & Unpaid Students Card */}
      <Card>
        <CardHeader
          title="Paid, Partially Paid & Unpaid Students"
          subtitle="Student fee status counts calculated from settled payment allocations"
          action={
            <SelectFilter
              label="Student status month"
              value={statusMonthFilter}
              onChange={setStatusMonthFilter}
              options={[
                ...ACTIVE_SESSION_MONTHS.map((m) => ({ value: m, label: formatMonthKey(m) })),
                { value: 'all', label: 'Full Session (Apr–Dec 2026)' },
              ]}
            />
          }
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
              <div className="flex items-center gap-2 text-emerald-700 text-xs font-medium">
                <CheckCircle2 className="w-4 h-4" />
                <span>Paid Students</span>
              </div>
              <p className="text-2xl font-bold text-emerald-800 tabular-nums mt-2">
                {studentStatusBreakdown.paid}
              </p>
              <p className="text-[11px] text-emerald-700/80 mt-0.5">Full dues allocated</p>
            </div>

            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
              <div className="flex items-center gap-2 text-amber-800 text-xs font-medium">
                <Users className="w-4 h-4" />
                <span>Partially Paid</span>
              </div>
              <p className="text-2xl font-bold text-amber-900 tabular-nums mt-2">
                {studentStatusBreakdown.partial}
              </p>
              <p className="text-[11px] text-amber-800/80 mt-0.5">Partial allocation only</p>
            </div>

            <div className="p-4 rounded-xl bg-rose-50/80 border border-rose-200/90">
              <div className="flex items-center gap-2 text-rose-700 text-xs font-medium">
                <AlertCircle className="w-4 h-4" />
                <span>Unpaid Students</span>
              </div>
              <p className="text-2xl font-bold font-display text-rose-700 tabular-nums mt-2">
                {studentStatusBreakdown.unpaid}
              </p>
              <p className="text-[11px] text-rose-700/80 mt-0.5">₹0 allocated for period</p>
            </div>
          </div>

          <div className="lg:col-span-5" style={{ width: '100%', height: 210 }}>
            {studentStatusBreakdown.chartData.every((d) => d.count === 0) ? (
              <div className="h-full flex items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 text-xs text-slate-500">
                No active student obligations for this period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={studentStatusBreakdown.chartData.filter((d) => d.count > 0)}
                    dataKey="count"
                    nameKey="name"
                    cx="50%"
                    cy="45%"
                    innerRadius={45}
                    outerRadius={70}
                    paddingAngle={3}
                  >
                    {studentStatusBreakdown.chartData
                      .filter((d) => d.count > 0)
                      .map((entry) => (
                        <Cell key={entry.name} fill={entry.fill} />
                      ))}
                  </Pie>
                  <Tooltip
                    content={
                      <ChartTooltip valueFormatter={(val) => `${val} student(s)`} />
                    }
                  />
                  <Legend
                    iconType="circle"
                    iconSize={7}
                    wrapperStyle={{ fontSize: '11px', color: '#57534e' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </Card>

      {/* 7-Report Selector Tabs */}
      <div className="bg-[#f3f3f0] p-1 rounded-xl border border-[#e6e5e0] flex flex-wrap gap-1">
        {REPORT_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveReport(tab.id)}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-[13px] font-medium cursor-pointer transition-all ${
              activeReport === tab.id
                ? 'bg-white text-[#111214] shadow-2xs ring-1 ring-[#e2e1dc]'
                : 'text-stone-600 hover:text-[#111214]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Recharts Graph */}
      <ReportChartPanel
        reportType={activeReport}
        dailyData={dailyData}
        weeklyData={weeklyData}
        monthlyData={monthlyData}
        batchData={batchData}
        classData={classData}
        studentData={studentData}
        pendingData={pendingData}
      />

      {/* Detailed Report Table */}
      <DataTable
        key={activeReport}
        columns={activeTable.columns}
        data={activeTable.data}
        rowKey={activeTable.rowKey}
        mobileCardRender={activeTable.mobileCardRender}
        emptyState={
          <EmptyState
            icon={BarChart3}
            title="No records in selected range"
            description="Adjust the start/end date or class filter to view report rows."
          />
        }
      />
    </div>
  );
}
