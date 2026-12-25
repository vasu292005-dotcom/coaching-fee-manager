import {
  CreditCard,
  Eye,
  FileImage,
  History,
  Plus,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { DataTable } from '../components/common/DataTable';
import { EmptyState } from '../components/common/EmptyState';
import { FilterBar, SelectFilter } from '../components/common/FilterBar';
import { MetricStrip } from '../components/common/MetricStrip';
import { SearchBar } from '../components/common/SearchBar';
import { PageHeader } from '../components/layout/PageHeader';
import { PaymentDetailDrawer } from '../components/payments/PaymentDetailDrawer';
import { ScreenshotModal } from '../components/payments/ScreenshotModal';
import { useCoachingData } from '../hooks/useCoachingData';
import { useDebounce } from '../hooks/useDebounce';
import { usePermissions } from '../hooks/usePermissions';
import { useToast } from '../hooks/useToast';
import { buildClassFilterOptions } from '../utils/classLevels';
import { formatINR } from '../utils/currency';
import { formatDate, formatMonthKey } from '../utils/date';
import { ACTIVE_SESSION_MONTHS } from '../utils/feeCalculator';

export function PaymentsPage() {
  const outletContext = useOutletContext();
  const headerSearch = String(outletContext?.searchQuery || '');

  const { canRecordPayments } = usePermissions();
  const { payments, students, batches, settings, updatePaymentStatus } = useCoachingData();
  const { addToast } = useToast();

  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [batchFilter, setBatchFilter] = useState('all');
  const [paymentDateFilter, setPaymentDateFilter] = useState('');
  const [monthFilter, setMonthFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [historyStudentId, setHistoryStudentId] = useState('');

  const [selectedPaymentId, setSelectedPaymentId] = useState(null);
  const [screenshotPaymentId, setScreenshotPaymentId] = useState(null);

  const effectiveSearch = (search || headerSearch).trim();
  const debouncedSearch = useDebounce(effectiveSearch, 180);

  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  const batchMap = useMemo(() => new Map(batches.map((b) => [b.id, b])), [batches]);

  const enrichedPayments = useMemo(() => {
    return payments.map((p) => {
      const student = studentMap.get(p.studentId);
      const batch = batchMap.get(p.batchId);
      return {
        ...p,
        displayPaymentId: p.paymentId || p.receiptNo || p.id,
        studentName: student?.name || 'Unknown Student',
        studentRollNo: student?.rollNo || '',
        classLevel: student?.classLevel || batch?.classLevel || '11th',
        batchName: batch?.name || 'Unassigned',
        recordedByName: p.recordedBy || 'Staff',
        feeMonthDisplay:
          Array.isArray(p.allocations) && p.allocations.length > 1
            ? p.allocations.map((a) => formatMonthKey(a.monthKey)).join(', ')
            : formatMonthKey(p.monthKey),
      };
    });
  }, [payments, studentMap, batchMap]);

  const kpis = useMemo(() => {
    const reconciled = enrichedPayments
      .filter((p) => p.status === 'reconciled')
      .reduce((s, p) => s + Number(p.amount || 0), 0);
    const recorded = enrichedPayments
      .filter((p) => p.status === 'recorded')
      .reduce((s, p) => s + Number(p.amount || 0), 0);
    const needsVerification = enrichedPayments.filter(
      (p) => p.status === 'needs_verification',
    );
    const reversed = enrichedPayments
      .filter((p) => p.status === 'reversed')
      .reduce((s, p) => s + Number(p.amount || 0), 0);

    return {
      reconciled,
      recorded,
      needsVerificationCount: needsVerification.length,
      needsVerificationAmount: needsVerification.reduce((s, p) => s + Number(p.amount || 0), 0),
      reversed,
    };
  }, [enrichedPayments]);

  const filteredPayments = useMemo(() => {
    const q = debouncedSearch.toLowerCase();
    return enrichedPayments.filter((row) => {
      if (historyStudentId && row.studentId !== historyStudentId) return false;
      if (classFilter !== 'all' && row.classLevel !== classFilter) return false;
      if (batchFilter !== 'all' && row.batchId !== batchFilter) return false;
      if (paymentDateFilter && row.paidDate !== paymentDateFilter) return false;
      if (monthFilter !== 'all') {
        const matchesMonth =
          Array.isArray(row.allocations) && row.allocations.length > 0
            ? row.allocations.some((a) => a.monthKey === monthFilter)
            : row.monthKey === monthFilter;
        if (!matchesMonth) return false;
      }
      if (statusFilter !== 'all' && row.status !== statusFilter) return false;
      if (q) {
        const hay = `${row.studentName} ${row.studentRollNo} ${row.utr || ''} ${row.displayPaymentId}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    enrichedPayments,
    historyStudentId,
    classFilter,
    batchFilter,
    paymentDateFilter,
    monthFilter,
    statusFilter,
    debouncedSearch,
  ]);

  const selectedPayment = payments.find((p) => p.id === selectedPaymentId) || null;
  const screenshotPayment = payments.find((p) => p.id === screenshotPaymentId) || null;
  const historyStudent = historyStudentId ? studentMap.get(historyStudentId) : null;

  const handleUpdateStatus = async (paymentId, nextStatus, note) => {
    const existing = payments.find((p) => p.id === paymentId);
    const previousStatus = existing?.status;
    try {
      await updatePaymentStatus(paymentId, nextStatus, note);
      const canUndo =
        previousStatus &&
        previousStatus !== nextStatus &&
        nextStatus !== 'reversed' &&
        previousStatus !== 'reversed';
      addToast({
        type: nextStatus === 'reversed' ? 'info' : 'success',
        title: `Payment marked ${nextStatus.replace('_', ' ')}`,
        message: note,
        action: canUndo
          ? {
              label: 'Undo',
              onClick: async () => {
                try {
                  await updatePaymentStatus(
                    paymentId,
                    previousStatus,
                    `Reverted back to ${previousStatus.replace('_', ' ')}`,
                  );
                  addToast({
                    type: 'info',
                    title: 'Payment status restored',
                    message: `Returned to ${previousStatus.replace('_', ' ')}.`,
                  });
                } catch (undoErr) {
                  addToast({
                    type: 'error',
                    title: 'Undo failed',
                    message: undoErr?.message || 'Unable to revert status.',
                  });
                }
              },
            }
          : null,
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Status update failed',
        message: err?.message || 'Unable to update payment status.',
      });
    }
  };

  const handleResetFilters = () => {
    setSearch('');
    setClassFilter('all');
    setBatchFilter('all');
    setPaymentDateFilter('');
    setMonthFilter('all');
    setStatusFilter('all');
    setHistoryStudentId('');
    addToast({
      type: 'info',
      title: 'Payment filters cleared',
      message: 'Showing all recorded transactions.',
    });
  };

  const hasActiveFilters =
    Boolean(search) ||
    classFilter !== 'all' ||
    batchFilter !== 'all' ||
    Boolean(paymentDateFilter) ||
    monthFilter !== 'all' ||
    statusFilter !== 'all' ||
    Boolean(historyStudentId);

  const columns = [
    {
      key: 'paymentId',
      header: 'Payment ID',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
          {row.displayPaymentId}
        </span>
      ),
    },
    {
      key: 'studentName',
      header: 'Student Name',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900 whitespace-nowrap">{row.studentName}</p>
          <p className="text-[11px] text-slate-500 tabular-nums">{row.studentRollNo}</p>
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
      key: 'amount',
      header: 'Amount',
      render: (row) => (
        <span
          className={`font-semibold tabular-nums whitespace-nowrap ${
            row.status === 'reversed' ? 'text-rose-600 line-through' : 'text-emerald-700'
          }`}
        >
          {formatINR(row.amount)}
        </span>
      ),
    },
    {
      key: 'utr',
      header: 'Transaction ID',
      render: (row) => (
        <span className="font-mono text-xs text-slate-700 whitespace-nowrap">
          {row.utr || 'Cash (N/A)'}
        </span>
      ),
    },
    {
      key: 'paidDate',
      header: 'Payment Date',
      render: (row) => (
        <span className="text-slate-700 tabular-nums whitespace-nowrap">
          {formatDate(row.paidDate)}
        </span>
      ),
    },
    {
      key: 'monthKey',
      header: 'Fee Month',
      render: (row) => (
        <span className="text-slate-700 whitespace-nowrap">{row.feeMonthDisplay}</span>
      ),
    },
    {
      key: 'mode',
      header: 'Payment Method',
      render: (row) => <span className="text-slate-700 whitespace-nowrap">{row.mode}</span>,
    },
    {
      key: 'recordedBy',
      header: 'Recorded By',
      render: (row) => (
        <span className="text-slate-600 whitespace-nowrap">{row.recordedByName}</span>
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
          className="flex items-center gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setSelectedPaymentId(row.id)}
            title="View payment details"
          >
            <Eye className="w-3.5 h-3.5" />
            Details
          </Button>
          {row.screenshotUrl && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setScreenshotPaymentId(row.id)}
              title="View WhatsApp payment screenshot"
            >
              <FileImage className="w-3.5 h-3.5 text-slate-700" />
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setHistoryStudentId(row.studentId);
            }}
            title="View student's complete payment history"
          >
            <History className="w-3.5 h-3.5 text-slate-700" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments"
        description="Complete fee transaction ledger with bank reconciliation statuses, UTR search, and screenshot inspection."
        actions={
          <Link
            to="/add-payment"
            className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-lg text-[13px] font-medium bg-[#111214] text-white hover:bg-[#24262b] shadow-xs transition-all"
          >
            <Plus className="w-4 h-4" />
            Add Payment
          </Link>
        }
      />

      {/* Unified Clickable Status Metric Strip */}
      <MetricStrip
        items={[
          {
            label: 'Reconciled Payments',
            value: formatINR(kpis.reconciled),
            subtext: 'Verified in bank / cash ledger',
            tone: 'success',
            active: statusFilter === 'reconciled',
            onClick: () => setStatusFilter(statusFilter === 'reconciled' ? 'all' : 'reconciled'),
          },
          {
            label: 'Recorded (Awaiting Match)',
            value: formatINR(kpis.recorded),
            subtext: 'Logged by desk, pending bank match',
            tone: 'ink',
            active: statusFilter === 'recorded',
            onClick: () => setStatusFilter(statusFilter === 'recorded' ? 'all' : 'recorded'),
          },
          {
            label: 'Needs Verification',
            value: kpis.needsVerificationCount,
            subtext: `${formatINR(kpis.needsVerificationAmount)} screenshot-only`,
            tone: 'warning',
            active: statusFilter === 'needs_verification',
            onClick: () =>
              setStatusFilter(
                statusFilter === 'needs_verification' ? 'all' : 'needs_verification',
              ),
          },
          {
            label: 'Reversed Transactions',
            value: formatINR(kpis.reversed),
            subtext: 'Excluded from settled fee totals',
            tone: 'danger',
            active: statusFilter === 'reversed',
            onClick: () => setStatusFilter(statusFilter === 'reversed' ? 'all' : 'reversed'),
          },
        ]}
      />

      {/* Student Complete Payment History Banner (when active) */}
      {historyStudent && (
        <div className="p-4 rounded-xl bg-gradient-to-r from-[#0b1120] to-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-slate-800 shadow-sm">
          <div>
            <p className="text-[11px] text-indigo-300 uppercase tracking-wider font-semibold">
              Complete Payment History
            </p>
            <p className="text-base font-semibold font-display mt-0.5">
              {historyStudent.name} ({historyStudent.rollNo}) · Class {historyStudent.classLevel}
            </p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setHistoryStudentId('')}
          >
            <X className="w-3.5 h-3.5" />
            Show All Students
          </Button>
        </div>
      )}

      {/* Search & Multi-Attribute Filters */}
      <FilterBar>
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search by student name or transaction ID / UTR..."
          className="flex-1 min-w-[230px]"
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
          label="Filter by Fee Month"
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
            { value: 'reconciled', label: 'Reconciled' },
            { value: 'recorded', label: 'Recorded' },
            { value: 'needs_verification', label: 'Needs verification' },
            { value: 'reversed', label: 'Reversed' },
          ]}
        />
        <div className="flex items-center gap-1.5">
          <input
            type="date"
            aria-label="Filter by payment date"
            value={paymentDateFilter}
            onChange={(e) => setPaymentDateFilter(e.target.value)}
            className="h-9 px-3 text-[13px] bg-white border border-slate-200/90 rounded-lg text-slate-700 tabular-nums transition-all focus:outline-none focus:ring-3 focus:ring-indigo-500/12 focus:border-indigo-500"
          />
          {hasActiveFilters && (
            <Button size="sm" variant="ghost" onClick={handleResetFilters}>
              Reset
            </Button>
          )}
        </div>
      </FilterBar>

      {/* Transactions Table */}
      <DataTable
        columns={columns}
        data={filteredPayments}
        onRowClick={(row) => setSelectedPaymentId(row.id)}
        mobileSwipeActions={(row) => [
          ...(row.screenshotUrl
            ? [
                {
                  label: 'Receipt',
                  icon: FileImage,
                  tone: 'ink',
                  onClick: () => setScreenshotPaymentId(row.id),
                },
              ]
            : []),
          {
            label: 'Details',
            icon: Eye,
            tone: 'success',
            onClick: () => setSelectedPaymentId(row.id),
          },
        ]}
        emptyState={
          <EmptyState
            icon={CreditCard}
            title="No payment transactions found"
            description="Try adjusting your search query, date, month, or status filters."
            action={
              hasActiveFilters && (
                <Button size="sm" variant="secondary" onClick={handleResetFilters}>
                  Clear Filters
                </Button>
              )
            }
          />
        }
        mobileCardRender={(row) => (
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-slate-900">{row.studentName}</p>
                <p className="text-xs text-slate-500">
                  {row.displayPaymentId} · {row.batchName} · {formatMonthKey(row.monthKey)}
                </p>
              </div>
              <Badge variant={row.status} />
            </div>
            <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
              <span>
                {row.mode} · {row.utr || 'Cash'} · {formatDate(row.paidDate)}
              </span>
              <span
                className={`font-bold ${
                  row.status === 'reversed' ? 'text-rose-600 line-through' : 'text-emerald-700'
                }`}
              >
                {formatINR(row.amount)}
              </span>
            </div>
            <div
              className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs"
              onClick={(e) => e.stopPropagation()}
            >
              <span className="text-slate-500">By {row.recordedByName}</span>
              <div className="flex gap-2">
                {row.screenshotUrl && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setScreenshotPaymentId(row.id)}
                  >
                    Screenshot
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setHistoryStudentId(row.studentId)}
                >
                  History
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setSelectedPaymentId(row.id)}
                >
                  Details
                </Button>
              </div>
            </div>
          </div>
        )}
      />

      <PaymentDetailDrawer
        payment={selectedPayment}
        student={selectedPayment ? studentMap.get(selectedPayment.studentId) : null}
        batch={selectedPayment ? batchMap.get(selectedPayment.batchId) : null}
        allPayments={payments}
        dueDay={settings.monthlyDueDay}
        canManagePayments={canRecordPayments}
        onClose={() => setSelectedPaymentId(null)}
        onOpenScreenshot={(pay) => setScreenshotPaymentId(pay.id)}
        onUpdateStatus={handleUpdateStatus}
        onOpenStudentHistory={(studentId) => {
          setSelectedPaymentId(null);
          setHistoryStudentId(studentId);
        }}
      />

      <ScreenshotModal
        payment={screenshotPayment}
        student={screenshotPayment ? studentMap.get(screenshotPayment.studentId) : null}
        batch={screenshotPayment ? batchMap.get(screenshotPayment.batchId) : null}
        onClose={() => setScreenshotPaymentId(null)}
      />
    </div>
  );
}
