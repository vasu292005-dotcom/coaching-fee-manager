import {
  CheckCircle2,
  Download,
  History,
  MessageCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { DataTable } from '../components/common/DataTable';
import { EmptyState } from '../components/common/EmptyState';
import { FilterBar, SelectFilter } from '../components/common/FilterBar';
import { MetricStrip } from '../components/common/MetricStrip';
import { SearchBar } from '../components/common/SearchBar';
import { PageHeader } from '../components/layout/PageHeader';
import { RecordPaymentModal } from '../components/payments/RecordPaymentModal';
import { WhatsAppReminderModal } from '../components/payments/WhatsAppReminderModal';
import { StudentDetailDrawer } from '../components/students/StudentDetailDrawer';
import { useAuth } from '../hooks/useAuth';
import { useCoachingData } from '../hooks/useCoachingData';
import { useDebounce } from '../hooks/useDebounce';
import { usePermissions } from '../hooks/usePermissions';
import { useToast } from '../hooks/useToast';
import { buildClassFilterOptions } from '../utils/classLevels';
import { formatINR } from '../utils/currency';
import { formatDate, formatMonthKey } from '../utils/date';
import { exportToCsv } from '../utils/exportCsv';
import { ACTIVE_SESSION_MONTHS, computePendingDues } from '../utils/feeCalculator';

export function PendingFeesPage() {
  const outletContext = useOutletContext();
  const headerSearch = String(outletContext?.searchQuery || '');

  const { user } = useAuth();
  const { canRecordPayments } = usePermissions();
  const { students, batches, payments, settings, recordPayment } = useCoachingData();
  const { addToast } = useToast();

  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [batchFilter, setBatchFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [collectPrefill, setCollectPrefill] = useState(null);
  const [reminderDue, setReminderDue] = useState(null);
  const [historyStudentId, setHistoryStudentId] = useState(null);

  const effectiveSearch = (search || headerSearch).trim();
  const debouncedSearch = useDebounce(effectiveSearch, 180);

  const batchMap = useMemo(() => new Map(batches.map((b) => [b.id, b])), [batches]);
  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);

  const allPendingDues = useMemo(
    () => computePendingDues(students, batches, payments, settings.monthlyDueDay),
    [students, batches, payments, settings.monthlyDueDay],
  );

  const filteredDues = useMemo(() => {
    const q = debouncedSearch.toLowerCase();
    return allPendingDues.filter((due) => {
      if (classFilter !== 'all' && due.classLevel !== classFilter) return false;
      if (batchFilter !== 'all' && due.batchId !== batchFilter) return false;
      if (monthFilter !== 'all' && due.monthKey !== monthFilter) return false;
      if (statusFilter !== 'all') {
        if (statusFilter === 'unpaid' && due.paid > 0) return false;
        if (statusFilter !== 'unpaid' && due.status !== statusFilter) return false;
      }
      if (
        q &&
        !`${due.studentName} ${due.rollNo} ${due.batchName}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [allPendingDues, classFilter, batchFilter, monthFilter, statusFilter, debouncedSearch]);

  const kpis = useMemo(() => {
    const totalRemaining = filteredDues.reduce((sum, d) => sum + d.pending, 0);
    const overdueAmount = filteredDues
      .filter((d) => d.status === 'overdue')
      .reduce((sum, d) => sum + d.pending, 0);
    const uniqueStudents = new Set(filteredDues.map((d) => d.studentId)).size;
    const partialCount = filteredDues.filter((d) => d.status === 'partial').length;
    return { totalRemaining, overdueAmount, uniqueStudents, partialCount };
  }, [filteredDues]);

  const historyStudent = historyStudentId ? studentMap.get(historyStudentId) || null : null;

  const handleRecordPayment = async (formValues) => {
    try {
      const created = await recordPayment(
        { ...formValues, recordedBy: user?.name || 'Teacher' },
        'manual',
      );
      if (created) {
        addToast({
          type: 'success',
          title: 'Payment saved',
          message: `${created.paymentId} for ${formatINR(created.amount)} persisted to your ledger.`,
        });
      }
      return created;
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Could not save payment',
        message: err?.message || 'Check the entered transaction ID and allocation amounts.',
      });
      throw err;
    }
  };

  const handleExportCsv = () => {
    if (filteredDues.length === 0) {
      addToast({
        type: 'error',
        title: 'No rows to export',
        message: 'Adjust your filters so at least one pending fee row is listed.',
      });
      return;
    }
    exportToCsv(
      'pending-fees-report.csv',
      [
        'Student ID',
        'Student Name',
        'Class',
        'Batch',
        'Month',
        'Total Due (INR)',
        'Amount Paid (INR)',
        'Remaining Balance (INR)',
        'Last Payment Date',
        'Payment Status',
      ],
      filteredDues.map((d) => [
        d.rollNo,
        d.studentName,
        d.classLevel,
        d.batchName,
        formatMonthKey(d.monthKey),
        d.expected,
        d.paid,
        d.pending,
        d.lastPaymentDate ? formatDate(d.lastPaymentDate) : 'No payments yet',
        d.status,
      ]),
    );
    addToast({
      type: 'success',
      title: 'Pending fees CSV exported',
      message: `Downloaded ${filteredDues.length} pending due row(s).`,
    });
  };

  const hasActiveFilters =
    Boolean(search) ||
    classFilter !== 'all' ||
    batchFilter !== 'all' ||
    monthFilter !== 'all' ||
    statusFilter !== 'all';

  const handleReset = () => {
    setSearch('');
    setClassFilter('all');
    setBatchFilter('all');
    setMonthFilter('all');
    setStatusFilter('all');
    addToast({
      type: 'info',
      title: 'Filters reset',
      message: 'Showing all pending fee obligations.',
    });
  };

  const columns = [
    {
      key: 'studentName',
      header: 'Student Name',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900 whitespace-nowrap">{row.studentName}</p>
          <p className="text-[11px] text-slate-500 tabular-nums">{row.rollNo}</p>
        </div>
      ),
    },
    {
      key: 'classLevel',
      header: 'Class',
      render: (row) => <Badge variant={row.classLevel} />,
    },
    {
      key: 'batchName',
      header: 'Batch',
      render: (row) => <span className="text-slate-700 whitespace-nowrap">{row.batchName}</span>,
    },
    {
      key: 'monthKey',
      header: 'Month',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-800 whitespace-nowrap">
            {formatMonthKey(row.monthKey)}
          </p>
          {row.overdueDays > 0 && (
            <p className="text-[11px] text-rose-600 font-medium tabular-nums">
              {row.overdueDays}d overdue
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'expected',
      header: 'Total Due',
      render: (row) => (
        <span className="text-slate-700 tabular-nums whitespace-nowrap">
          {formatINR(row.expected)}
        </span>
      ),
    },
    {
      key: 'paid',
      header: 'Amount Paid',
      render: (row) => (
        <span className="font-medium text-emerald-700 tabular-nums whitespace-nowrap">
          {formatINR(row.paid)}
        </span>
      ),
    },
    {
      key: 'pending',
      header: 'Remaining Balance',
      render: (row) => (
        <span className="font-bold text-rose-600 tabular-nums whitespace-nowrap">
          {formatINR(row.pending)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <Badge variant={row.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div
          className="flex items-center gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setHistoryStudentId(row.studentId)}
            title="View student payment history"
          >
            <History className="w-3.5 h-3.5" />
            History
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setReminderDue(row)}
            title="Send WhatsApp fee reminder"
          >
            <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
            Remind
          </Button>
          {canRecordPayments && (
            <Button size="sm" onClick={() => setCollectPrefill(row)}>
              Collect
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pending Fees"
        description="Unpaid and partially paid monthly fees calculated from obligations minus settled payment allocations."
        actions={
          <Button variant="secondary" onClick={handleExportCsv} disabled={filteredDues.length === 0}>
            <Download className="w-4 h-4" />
            Export CSV
          </Button>
        }
      />

      {/* Unified Hairline Metric Strip */}
      <MetricStrip
        items={[
          {
            label: 'Remaining Balance',
            value: formatINR(kpis.totalRemaining),
            subtext: `${filteredDues.length} unpaid/partial installment${filteredDues.length === 1 ? '' : 's'}`,
            tone: 'danger',
          },
          {
            label: 'Overdue (>15 days)',
            value: formatINR(kpis.overdueAmount),
            subtext: `Due on ${settings.monthlyDueDay}th of month`,
            tone: 'danger',
          },
          {
            label: 'Students with Dues',
            value: kpis.uniqueStudents,
            subtext: 'All enrolled classes',
            tone: 'ink',
          },
          {
            label: 'Partially Paid',
            value: kpis.partialCount,
            subtext: 'Installments partly allocated',
            tone: 'warning',
          },
        ]}
      />

      {/* Search & Filters */}
      <FilterBar>
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search student name, ID, or batch..."
          className="flex-1 min-w-[200px]"
        />
        <SelectFilter
          label="Filter by Class"
          value={classFilter}
          onChange={setClassFilter}
          options={buildClassFilterOptions(students, batches, { allLabel: 'All Classes' })}
        />
        <SelectFilter
          label="Filter by Batch"
          value={batchFilter}
          onChange={setBatchFilter}
          options={[
            { value: 'all', label: 'All Batches' },
            ...batches.map((b) => ({ value: b.id, label: b.name })),
          ]}
        />
        <SelectFilter
          label="Filter by Month"
          value={monthFilter}
          onChange={setMonthFilter}
          options={[
            { value: 'all', label: 'All Months' },
            ...ACTIVE_SESSION_MONTHS.map((m) => ({ value: m, label: formatMonthKey(m) })),
          ]}
        />
        <SelectFilter
          label="Filter by Payment Status"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'all', label: 'All Statuses' },
            { value: 'partial', label: 'Partially Paid' },
            { value: 'unpaid', label: 'Unpaid (₹0 Paid)' },
            { value: 'pending', label: 'Pending' },
            { value: 'overdue', label: 'Overdue' },
          ]}
        />
        {hasActiveFilters && (
          <Button size="sm" variant="ghost" onClick={handleReset}>
            Reset
          </Button>
        )}
      </FilterBar>

      {/* Pending Fees Table */}
      <DataTable
        columns={columns}
        data={filteredDues}
        onRowClick={(row) => setHistoryStudentId(row.studentId)}
        mobileSwipeActions={(row) => [
          {
            label: 'Remind',
            icon: MessageCircle,
            tone: 'ink',
            onClick: () => setReminderDue(row),
          },
          ...(canRecordPayments
            ? [
                {
                  label: 'Collect',
                  icon: CheckCircle2,
                  tone: 'success',
                  onClick: () => setCollectPrefill(row),
                },
              ]
            : []),
        ]}
        emptyState={
          <EmptyState
            icon={CheckCircle2}
            title="No pending fees match your filters"
            description="All matching student monthly fees are cleared."
            action={
              hasActiveFilters && (
                <Button size="sm" variant="secondary" onClick={handleReset}>
                  Clear Filters
                </Button>
              )
            }
          />
        }
        mobileCardRender={(row) => (
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-slate-900">{row.studentName}</p>
                <p className="text-xs text-slate-500">
                  {row.classLevel} · {row.batchName} · {formatMonthKey(row.monthKey)}
                </p>
              </div>
              <Badge variant={row.status} />
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
              <div>
                <span className="text-stone-600 block">Total Due</span>
                <span className="font-medium text-[#111214]">{formatINR(row.expected)}</span>
              </div>
              <div>
                <span className="text-stone-600 block">Paid</span>
                <span className="font-medium text-emerald-800">{formatINR(row.paid)}</span>
              </div>
              <div>
                <span className="text-stone-600 block">Remaining</span>
                <span className="font-bold text-rose-700">{formatINR(row.pending)}</span>
              </div>
            </div>
            <div
              className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs"
              onClick={(e) => e.stopPropagation()}
            >
              <Button size="sm" variant="ghost" onClick={() => setHistoryStudentId(row.studentId)}>
                History
              </Button>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => setReminderDue(row)}>
                  Remind
                </Button>
                {canRecordPayments && (
                  <Button size="sm" onClick={() => setCollectPrefill(row)}>
                    Collect
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}
      />

      {/* Student Payment History View */}
      <StudentDetailDrawer
        student={historyStudent}
        batch={historyStudent ? batchMap.get(historyStudent.batchId) : null}
        payments={payments}
        dueDay={settings.monthlyDueDay}
        canManage={false}
        canViewPayments={true}
        onClose={() => setHistoryStudentId(null)}
      />

      <RecordPaymentModal
        isOpen={Boolean(collectPrefill)}
        onClose={() => setCollectPrefill(null)}
        students={students}
        payments={payments}
        prefill={collectPrefill}
        onRecord={handleRecordPayment}
      />

      <WhatsAppReminderModal
        due={reminderDue}
        settings={settings}
        onClose={() => setReminderDue(null)}
        onCopied={() =>
          addToast({
            type: 'success',
            title: 'Reminder copied',
            message: 'WhatsApp fee reminder copied to clipboard.',
          })
        }
      />
    </div>
  );
}
