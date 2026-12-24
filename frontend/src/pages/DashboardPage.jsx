import {
  AlertCircle,
  CalendarCheck,
  GraduationCap,
  IndianRupee,
  Plus,
  UserCheck,
  Users,
} from 'lucide-react';
import { useMemo } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { BatchDistributionChart } from '../components/charts/BatchDistributionChart';
import { MonthlyCollectionChart } from '../components/charts/MonthlyCollectionChart';
import { MonthlyComparisonChart } from '../components/charts/MonthlyComparisonChart';
import { Badge } from '../components/common/Badge';
import { Card, CardHeader } from '../components/common/Card';
import { DataTable } from '../components/common/DataTable';
import { EmptyState } from '../components/common/EmptyState';
import { StatCard } from '../components/common/StatCard';
import { RecentActivityWidget } from '../components/dashboard/RecentActivityWidget';
import { PageHeader } from '../components/layout/PageHeader';
import { useCoachingData } from '../hooks/useCoachingData';
import { usePermissions } from '../hooks/usePermissions';
import { reportService } from '../services/reportService';
import { formatINR } from '../utils/currency';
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
      header: 'Student Name',
      render: (row) => <span className="font-semibold text-slate-900">{row.studentName}</span>,
    },
    {
      key: 'classLevel',
      header: 'Class',
      render: (row) => <Badge variant={row.classLevel} />,
    },
    {
      key: 'batchName',
      header: 'Batch',
      render: (row) => <span className="text-slate-600">{row.batchName}</span>,
    },
    {
      key: 'amount',
      header: 'Amount',
      render: (row) => (
        <span className="font-semibold text-emerald-700 tabular-nums">
          {formatINR(row.amount)}
        </span>
      ),
    },
    {
      key: 'paidDate',
      header: 'Payment Date',
      render: (row) => (
        <span className="text-slate-500 tabular-nums whitespace-nowrap">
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
      header: 'Student Name',
      render: (row) => <span className="font-semibold text-slate-900">{row.studentName}</span>,
    },
    {
      key: 'classLevel',
      header: 'Class',
      render: (row) => <Badge variant={row.classLevel} />,
    },
    {
      key: 'batchName',
      header: 'Batch',
      render: (row) => <span className="text-slate-600">{row.batchName}</span>,
    },
    {
      key: 'pending',
      header: 'Pending Amount',
      render: (row) => (
        <span className="font-semibold text-rose-600 tabular-nums">{formatINR(row.pending)}</span>
      ),
    },
    {
      key: 'monthKey',
      header: 'Due Month',
      render: (row) => (
        <div className="flex items-center gap-2">
          <span className="text-slate-700 whitespace-nowrap font-medium">
            {formatMonthKey(row.monthKey)}
          </span>
          <Badge variant={row.status} />
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description={`${settings.centreName} · Live fee & batch metrics calculated from academic session ${settings.academicSession}.`}
        actions={
          <Link
            to="/add-payment"
            className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-lg text-sm font-medium bg-emerald-600 text-white hover:bg-emerald-700 shadow-[0_1px_2px_rgba(5,150,105,0.25)] transition-all"
          >
            <Plus className="w-4 h-4" />
            Add Payment
          </Link>
        }
      />

      {/* Top KPI StatCards */}
      <section aria-label="Key statistics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <StatCard
          label="Total Students"
          value={kpis.totalStudents}
          subtext="Class 11th & 12th enrolled"
          icon={Users}
          tone="navy"
          onClick={() => navigate('/students')}
        />
        <StatCard
          label="Active Students"
          value={kpis.activeStudents}
          subtext={`${kpis.totalStudents - kpis.activeStudents} inactive / transferred`}
          icon={UserCheck}
          tone="neutral"
          onClick={() => navigate('/students')}
        />
        {canViewPayments && (
          <>
            <StatCard
              label="Total Fees Collected"
              value={formatINR(kpis.totalFeesCollected)}
              subtext="Apr–Dec 2026 settled"
              icon={IndianRupee}
              tone="success"
              onClick={() => navigate('/payments')}
            />
            <StatCard
              label="Pending Fees"
              value={formatINR(kpis.totalPendingFees)}
              subtext={`${kpis.pendingDuesCount} unpaid monthly dues`}
              icon={AlertCircle}
              tone="danger"
              onClick={() => navigate('/pending-fees')}
            />
            <StatCard
              label="Today's Collection"
              value={formatINR(kpis.todaysCollection)}
              subtext={`${kpis.todaysCount} receipt${kpis.todaysCount === 1 ? '' : 's'} on ${formatDate(TODAY_ISO)}`}
              icon={CalendarCheck}
              tone="success"
              onClick={() => navigate('/payments')}
            />
          </>
        )}
      </section>

      {/* Charts Row 1 */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {canViewPayments && (
          <Card className="lg:col-span-2">
            <CardHeader
              title="Monthly Fee Collection"
              subtitle="Settled fee inflows across Apr–Dec 2026"
            />
            <MonthlyCollectionChart data={monthlySeries} />
          </Card>
        )}

        <Card className={canViewPayments ? '' : 'lg:col-span-3'}>
          <CardHeader
            title="Batch-Wise Student Distribution"
            subtitle={`${kpis.activeStudents} active students across ${batches.length} batches`}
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
                title="Monthly Collection Comparison"
                subtitle="Expected vs. Collected vs. Pending fees per month"
              />
              <MonthlyComparisonChart data={monthlySeries} />
            </Card>
          </section>

          {/* Tables: Recent Payments & Upcoming Dues */}
          <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between px-0.5">
                <div>
                  <h2 className="text-[15px] font-semibold text-slate-900">Recent Payments</h2>
                  <p className="text-xs text-slate-500">Latest student fee transactions</p>
                </div>
                <Link
                  to="/payments"
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 transition-colors"
                >
                  View all →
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
                    description="Try clearing the search bar in the header."
                  />
                }
                mobileCardRender={(row) => (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">{row.studentName}</span>
                      <span className="font-semibold text-emerald-700 tabular-nums">
                        {formatINR(row.amount)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500">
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
                  <h2 className="text-[15px] font-semibold text-slate-900">Upcoming Dues</h2>
                  <p className="text-xs text-slate-500">Pending &amp; overdue student installments</p>
                </div>
                <Link
                  to="/pending-fees"
                  className="text-xs font-semibold text-rose-600 hover:text-rose-700 transition-colors"
                >
                  View all →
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
                      <span className="font-semibold text-slate-900">{row.studentName}</span>
                      <span className="font-semibold text-rose-600 tabular-nums">
                        {formatINR(row.pending)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500">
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

      {/* Recent Activity Section */}
      <section>
        <RecentActivityWidget activities={activities || []} />
      </section>
    </div>
  );
}
