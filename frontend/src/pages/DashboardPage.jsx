import {
  AlertCircle,
  ArrowUpRight,
  GraduationCap,
  Plus,
} from 'lucide-react';
import { useMemo } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { BatchDistributionChart } from '../components/charts/BatchDistributionChart';
import { MonthlyCollectionChart } from '../components/charts/MonthlyCollectionChart';
import { MonthlyComparisonChart } from '../components/charts/MonthlyComparisonChart';
import { AvatarFanout } from '../components/common/AvatarFanout';
import { Badge } from '../components/common/Badge';
import { Card, CardHeader } from '../components/common/Card';
import { DataTable } from '../components/common/DataTable';
import { EmptyState } from '../components/common/EmptyState';
import { NumberOdometer } from '../components/common/NumberOdometer';
import { TextDecode } from '../components/common/TextDecode';
import { RecentActivityWidget } from '../components/dashboard/RecentActivityWidget';
import { PageHeader } from '../components/layout/PageHeader';
import { useCoachingData } from '../hooks/useCoachingData';
import { usePermissions } from '../hooks/usePermissions';
import { reportService } from '../services/reportService';
import { calculateRate, formatINR } from '../utils/currency';
import { formatDate, formatMonthKey } from '../utils/date';
import { computePendingDues, isSettledPayment } from '../utils/feeCalculator';

const TODAY_ISO = '2026-12-12';

export function DashboardPage() {
  const navigate = useNavigate();
  const outletContext = useOutletContext();
  const searchQuery = String(outletContext?.searchQuery || '').trim().toLowerCase();

  const { canViewPayments } = usePermissions();
  const { students, batches, payments, activities, settings } = useCoachingData();

  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  const batchMap = useMemo(() => new Map(batches.map((b) => [b.id, b])), [batches]);

  // 1. Calculated Top Statistics (zero hardcoded/random numbers)
  const kpis = useMemo(() => {
    const totalStudents = students.length;
    const activeStudents = students.filter((s) => s.status === 'active').length;

    const settledPayments = payments.filter((p) => isSettledPayment(p));
    const totalFeesCollected = settledPayments.reduce(
      (sum, p) => sum + Number(p.amount || 0),
      0,
    );

    const todaysCollection = settledPayments
      .filter((p) => p.paidDate === TODAY_ISO)
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const todaysCount = settledPayments.filter((p) => p.paidDate === TODAY_ISO).length;

    const pendingDuesList = computePendingDues(
      students,
      batches,
      payments,
      settings.monthlyDueDay,
    );
    const totalPendingFees = pendingDuesList.reduce((sum, d) => sum + d.pending, 0);

    return {
      totalStudents,
      activeStudents,
      totalFeesCollected,
      totalPendingFees,
      pendingDuesCount: pendingDuesList.length,
      todaysCollection,
      todaysCount,
      pendingDuesList,
    };
  }, [students, batches, payments, settings.monthlyDueDay]);

  // 2. Calculated Chart Datasets
  const monthlySeries = useMemo(
    () => reportService.buildMonthlySeries(students, payments),
    [students, payments],
  );

  const batchDistribution = useMemo(
    () =>
      batches.map((batch) => ({
        id: batch.id,
        name: batch.name,
        students: students.filter((s) => s.status === 'active' && s.batchId === batch.id).length,
      })),
    [batches, students],
  );

  // 3. Recent Payments Table Rows
  const recentPayments = useMemo(() => {
    return payments
      .map((p) => {
        const student = studentMap.get(p.studentId);
        const batch = batchMap.get(p.batchId);
        return {
          id: p.id,
          studentName: student?.name || 'Student',
          classLevel: student?.classLevel || '11th',
          batchName: batch?.name || 'Unassigned',
          amount: p.amount,
          paidDate: p.paidDate,
          status: p.status,
          mode: p.mode,
        };
      })
      .filter((row) => {
        if (!searchQuery) return true;
        return `${row.studentName} ${row.batchName} ${row.classLevel}`
          .toLowerCase()
          .includes(searchQuery);
      })
      .slice(0, 6);
  }, [payments, studentMap, batchMap, searchQuery]);

  // 4. Upcoming Dues Table Rows
  const upcomingDues = useMemo(() => {
    return kpis.pendingDuesList
      .filter((due) => {
        if (!searchQuery) return true;
        return `${due.studentName} ${due.batchName} ${due.classLevel}`
          .toLowerCase()
          .includes(searchQuery);
      })
      .slice(0, 6);
  }, [kpis.pendingDuesList, searchQuery]);

  const recentPaymentsColumns = [
    {
      key: 'studentName',
      header: 'Student',
      render: (row) => <span className="font-semibold text-[#111214]">{row.studentName}</span>,
    },
    {
      key: 'classLevel',
      header: 'Class',
      render: (row) => <Badge variant={row.classLevel} showDot={false} />,
    },
    {
      key: 'batchName',
      header: 'Batch',
      render: (row) => <span className="text-stone-600">{row.batchName}</span>,
    },
    {
      key: 'amount',
      header: 'Amount',
      render: (row) => (
        <span className="font-semibold text-emerald-800 tabular-nums">
          {formatINR(row.amount)}
        </span>
      ),
    },
    {
      key: 'paidDate',
      header: 'Date',
      render: (row) => (
        <span className="text-stone-500 tabular-nums whitespace-nowrap">
          {formatDate(row.paidDate)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <Badge variant={row.status} />,
    },
  ];

  const upcomingDuesColumns = [
    {
      key: 'studentName',
      header: 'Student',
      render: (row) => <span className="font-semibold text-[#111214]">{row.studentName}</span>,
    },
    {
      key: 'classLevel',
      header: 'Class',
      render: (row) => <Badge variant={row.classLevel} showDot={false} />,
    },
    {
      key: 'batchName',
      header: 'Batch',
      render: (row) => <span className="text-stone-600">{row.batchName}</span>,
    },
    {
      key: 'pending',
      header: 'Pending',
      render: (row) => (
        <span className="font-semibold text-rose-700 tabular-nums">{formatINR(row.pending)}</span>
      ),
    },
    {
      key: 'monthKey',
      header: 'Due Month',
      render: (row) => (
        <div className="flex items-center gap-2">
          <span className="text-stone-700 whitespace-nowrap font-medium">
            {formatMonthKey(row.monthKey)}
          </span>
          <Badge variant={row.status} />
        </div>
      ),
    },
  ];

  const totalBilledPool = kpis.totalFeesCollected + kpis.totalPendingFees;
  const collectedShare = calculateRate(kpis.totalFeesCollected, totalBilledPool);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        description={
          <span>
            {settings.centreName} ·{' '}
            <TextDecode
              text={`Session ${settings.academicSession} live fee ledger & batch summary.`}
              durationMs={400}
            />
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <Link
              to="/pending-fees"
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg text-[13px] font-medium bg-white text-[#111214] border border-[#e2e1dc] hover:border-[#cfcec7] transition-all"
            >
              Pending Dues
            </Link>
            <Link
              to="/add-payment"
              className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-lg text-[13px] font-medium bg-[#111214] text-white hover:bg-[#24262b] shadow-xs transition-all"
            >
              <Plus className="w-4 h-4" />
              Add Payment
            </Link>
          </div>
        }
      />

      {/* Asymmetric Mercury-Grade Hero Financial Band */}
      <section aria-label="Key statistics" className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {canViewPayments && (
          <div className="lg:col-span-5 bg-white rounded-2xl border border-[#e6e5e0] p-6 shadow-[0_1px_2px_rgba(17,18,20,0.025)] flex flex-col justify-between gap-6">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium uppercase tracking-[0.07em] text-stone-500">
                  Total Fees Collected
                </span>
                <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-800 ring-1 ring-emerald-600/20 tabular-nums">
                  <NumberOdometer value={`${collectedShare}%`} /> collected
                </span>
              </div>

              <p className="mt-2.5 text-3xl sm:text-[34px] font-bold font-display text-[#111214] tracking-[-0.035em] tabular-nums">
                <NumberOdometer value={formatINR(kpis.totalFeesCollected)} />
              </p>
              <p className="text-xs text-stone-500 mt-1">
                Apr–Dec 2026 settled receipts · {kpis.pendingDuesCount} open dues remaining
              </p>
            </div>

            <div className="space-y-2">
              <div className="h-2 w-full rounded-full bg-rose-100 overflow-hidden flex">
                <div
                  className="h-full bg-emerald-700 transition-all duration-300"
                  style={{ width: `${collectedShare}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-stone-500 tabular-nums">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-700" />
                  Collected: <strong className="text-[#111214]">{formatINR(kpis.totalFeesCollected)}</strong>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-rose-500" />
                  Pending: <strong className="text-rose-700">{formatINR(kpis.totalPendingFees)}</strong>
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Right 2x2 Architectural Hairline Metric Grid */}
        <div
          className={`${
            canViewPayments ? 'lg:col-span-7' : 'lg:col-span-12'
          } bg-white rounded-2xl border border-[#e6e5e0] shadow-[0_1px_2px_rgba(17,18,20,0.025)] overflow-hidden grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0`}
        >
          {[
            {
              label: 'Total Students',
              value: kpis.totalStudents,
              subtext: 'Class 11th & 12th enrolled',
              dot: 'bg-[#111214]',
              valueClass: 'text-[#111214]',
              to: '/students',
              border: 'sm:border-r sm:border-b border-[#ecebe6]',
            },
            {
              label: 'Active Students',
              value: kpis.activeStudents,
              subtext: `${kpis.totalStudents - kpis.activeStudents} inactive / transferred`,
              dot: 'bg-stone-400',
              valueClass: 'text-[#111214]',
              to: '/students',
              border: 'sm:border-b border-[#ecebe6]',
            },
            ...(canViewPayments
              ? [
                  {
                    label: 'Pending Fees',
                    value: formatINR(kpis.totalPendingFees),
                    subtext: `${kpis.pendingDuesCount} unpaid monthly dues`,
                    dot: 'bg-rose-600',
                    valueClass: 'text-rose-700',
                    to: '/pending-fees',
                    border: 'sm:border-r border-[#ecebe6]',
                  },
                  {
                    label: "Today's Collection",
                    value: formatINR(kpis.todaysCollection),
                    subtext: `${kpis.todaysCount} receipt${kpis.todaysCount === 1 ? '' : 's'} on ${formatDate(TODAY_ISO)}`,
                    dot: 'bg-emerald-600',
                    valueClass: 'text-emerald-800',
                    to: '/payments',
                    border: '',
                  },
                ]
              : []),
          ].map((cell) => (
            <button
              key={cell.label}
              type="button"
              onClick={() => navigate(cell.to)}
              className={`group text-left p-5 hover:bg-[#fafaf8] transition-colors cursor-pointer flex flex-col justify-between ${cell.border}`}
            >
              <div className="flex items-center justify-between gap-2 w-full">
                <span className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.06em] text-stone-500">
                  <span className={`w-1.5 h-1.5 rounded-full ${cell.dot}`} />
                  {cell.label}
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-stone-300 group-hover:text-[#111214] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
              </div>

              <div className="mt-3">
                <p
                  className={`text-2xl font-bold font-display tracking-[-0.03em] tabular-nums ${cell.valueClass}`}
                >
                  <NumberOdometer value={cell.value} />
                </p>
                <p className="text-xs text-stone-500 mt-1">{cell.subtext}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Charts Row 1 */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {canViewPayments && (
          <Card className="lg:col-span-2">
            <CardHeader
              title="Monthly Fee Collection"
              subtitle="Settled fee inflows across Apr–Dec 2026"
              action={
                <span className="text-xs font-mono font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-md ring-1 ring-emerald-600/20 tabular-nums">
                  {formatINR(kpis.totalFeesCollected)}
                </span>
              }
            />
            <MonthlyCollectionChart data={monthlySeries} />
          </Card>
        )}

        <Card className={canViewPayments ? '' : 'lg:col-span-3'}>
          <CardHeader
            title="Batch Distribution"
            subtitle={`${kpis.activeStudents} active students across ${batches.length} batches`}
            action={
              <AvatarFanout
                people={students.filter((s) => s.status === 'active')}
                maxVisible={4}
                onClick={() => navigate('/students')}
              />
            }
          />
          <BatchDistributionChart data={batchDistribution} />
        </Card>
      </section>

      {canViewPayments && (
        <>
          {/* Charts Row 2: Monthly Collection Comparison */}
          <section>
            <Card>
              <CardHeader
                title="Monthly Expected vs. Collected"
                subtitle="Expected billing vs. settled collections vs. pending dues per month"
              />
              <MonthlyComparisonChart data={monthlySeries} />
            </Card>
          </section>

          {/* Tables: Recent Payments & Upcoming Dues */}
          <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between px-0.5">
                <div>
                  <h2 className="text-[15px] font-semibold font-display text-[#111214]">
                    Recent Payments
                  </h2>
                  <p className="text-xs text-stone-500">Latest student fee transactions</p>
                </div>
                <Link
                  to="/payments"
                  className="text-xs font-medium text-[#111214] hover:underline transition-colors"
                >
                  View ledger →
                </Link>
              </div>
              <DataTable
                columns={recentPaymentsColumns}
                data={recentPayments}
                paginate={false}
                onRowClick={() => navigate('/payments')}
                emptyState={
                  <EmptyState
                    icon={GraduationCap}
                    title="No matching recent payments"
                    description="Try clearing the filter in the top bar."
                  />
                }
                mobileCardRender={(row) => (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#111214]">{row.studentName}</span>
                      <span className="font-semibold text-emerald-800 tabular-nums">
                        {formatINR(row.amount)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-stone-500">
                      <span>
                        {row.classLevel} · {row.batchName}
                      </span>
                      <div className="flex items-center gap-2">
                        <span>{formatDate(row.paidDate)}</span>
                        <Badge variant={row.status} />
                      </div>
                    </div>
                  </div>
                )}
              />
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between px-0.5">
                <div>
                  <h2 className="text-[15px] font-semibold font-display text-[#111214]">
                    Upcoming Dues
                  </h2>
                  <p className="text-xs text-stone-500">Pending &amp; overdue student installments</p>
                </div>
                <Link
                  to="/pending-fees"
                  className="text-xs font-medium text-rose-700 hover:underline transition-colors"
                >
                  View dues →
                </Link>
              </div>
              <DataTable
                columns={upcomingDuesColumns}
                data={upcomingDues}
                paginate={false}
                onRowClick={() => navigate('/pending-fees')}
                emptyState={
                  <EmptyState
                    icon={AlertCircle}
                    title="No matching upcoming dues"
                    description="All matching student dues are cleared."
                  />
                }
                mobileCardRender={(row) => (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#111214]">{row.studentName}</span>
                      <span className="font-semibold text-rose-700 tabular-nums">
                        {formatINR(row.pending)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-stone-500">
                      <span>
                        {row.classLevel} · {row.batchName}
                      </span>
                      <div className="flex items-center gap-2">
                        <span>{formatMonthKey(row.monthKey)}</span>
                        <Badge variant={row.status} />
                      </div>
                    </div>
                  </div>
                )}
              />
            </div>
          </section>
        </>
      )}

      {/* Recent Activity Timeline */}
      <section>
        <RecentActivityWidget activities={activities || []} />
      </section>
    </div>
  );
}
