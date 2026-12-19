import { CheckCircle2, IndianRupee, MessageCircle, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { DataTable } from '../components/common/DataTable';
import { EmptyState } from '../components/common/EmptyState';
import { FilterBar, SelectFilter } from '../components/common/FilterBar';
import { SearchInput } from '../components/common/SearchInput';
import { StatCard } from '../components/common/StatCard';
import { PageHeader } from '../components/layout/PageHeader';
import { MonthlyFeeMatrix } from '../components/payments/MonthlyFeeMatrix';
import { RecordPaymentModal } from '../components/payments/RecordPaymentModal';
import { WhatsAppReminderModal } from '../components/payments/WhatsAppReminderModal';
import { useCoachingData } from '../hooks/useCoachingData';
import { useDebounce } from '../hooks/useDebounce';
import { useToast } from '../hooks/useToast';
import { formatINR } from '../utils/currency';
import { formatDate, formatMonthKey } from '../utils/date';
import { computePendingDues } from '../utils/feeCalculator';

export function FeesAndDuesPage() {
  const { students, batches, payments, settings, recordPayment } = useCoachingData();
  const { addToast } = useToast();

  const [activeTab, setActiveTab] = useState('pending');
  const [search, setSearch] = useState('');
  const [batchFilter, setBatchFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentPrefill, setPaymentPrefill] = useState(null);
  const [reminderDue, setReminderDue] = useState(null);

  const debouncedSearch = useDebounce(search, 200);
  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  const batchMap = useMemo(() => new Map(batches.map((b) => [b.id, b])), [batches]);

  const allPendingDues = useMemo(
    () => computePendingDues(students, batches, payments, settings.monthlyDueDay),
    [students, batches, payments, settings.monthlyDueDay],
  );

  const filteredDues = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return allPendingDues.filter((due) => {
      if (batchFilter !== 'all' && due.batchId !== batchFilter) return false;
      if (statusFilter !== 'all' && due.status !== statusFilter) return false;
      if (q && !`${due.studentName} ${due.rollNo} ${due.guardianPhone}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [allPendingDues, batchFilter, statusFilter, debouncedSearch]);

  const filteredPayments = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return payments.filter((p) => {
      const stu = studentMap.get(p.studentId);
      if (batchFilter !== 'all' && p.batchId !== batchFilter) return false;
      if (q) {
        const hay = `${stu?.name || ''} ${p.receiptNo} ${p.utr}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [payments, studentMap, batchFilter, debouncedSearch]);

  const totalPendingAmount = useMemo(
    () => allPendingDues.reduce((sum, d) => sum + d.pending, 0),
    [allPendingDues],
  );
  const overdueAmount = useMemo(
    () => allPendingDues.filter((d) => d.status === 'overdue').reduce((s, d) => s + d.pending, 0),
    [allPendingDues],
  );
  const decCollected = useMemo(
    () =>
      payments
        .filter((p) => p.monthKey === '2026-12' && p.status === 'verified')
        .reduce((s, p) => s + Number(p.amount || 0), 0),
    [payments],
  );

  const handleRecordPayment = (formValues) => {
    const created = recordPayment(formValues, 'manual');
    if (created) {
      addToast({
        type: 'success',
        title: 'Payment recorded',
        message: `Receipt ${created.receiptNo} for ${formatINR(created.amount)} posted.`,
      });
    }
  };

  const pendingColumns = [
    {
      key: 'student',
      header: 'Student',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.studentName}</p>
          <p className="text-xs text-slate-500">
            {row.batchName} · {row.rollNo}
          </p>
        </div>
      ),
    },
    {
      key: 'month',
      header: 'Fee Month',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-800">{formatMonthKey(row.monthKey)}</p>
          {row.overdueDays > 0 && (
            <p className="text-xs text-rose-600 tabular-nums">{row.overdueDays} days past due</p>
          )}
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Balance Due',
      render: (row) => (
        <div>
          <p className="font-bold text-slate-900 tabular-nums">{formatINR(row.pending)}</p>
          {row.paid > 0 && (
            <p className="text-xs text-slate-500 tabular-nums">Paid {formatINR(row.paid)}</p>
          )}
        </div>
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
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setReminderDue(row)}
            title="Send WhatsApp Reminder"
          >
            <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
            Remind
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setPaymentPrefill(row);
              setPaymentModalOpen(true);
            }}
          >
            Collect
          </Button>
        </div>
      ),
    },
  ];

  const paymentColumns = [
    {
      key: 'receipt',
      header: 'Receipt & Date',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900 tabular-nums">{row.receiptNo}</p>
          <p className="text-xs text-slate-500">{formatDate(row.paidDate)}</p>
        </div>
      ),
    },
    {
      key: 'student',
      header: 'Student & Batch',
      render: (row) => {
        const stu = studentMap.get(row.studentId);
        const batch = batchMap.get(row.batchId);
        return (
          <div>
            <p className="font-medium text-slate-900">{stu?.name || 'Student'}</p>
            <p className="text-xs text-slate-500">{batch?.name}</p>
          </div>
        );
      },
    },
    {
      key: 'month',
      header: 'Fee Month',
      render: (row) => <span className="text-sm text-slate-800">{formatMonthKey(row.monthKey)}</span>,
    },
    {
      key: 'mode',
      header: 'Mode & UTR',
      render: (row) => (
        <div>
          <p className="text-sm font-medium text-slate-800">
            {row.mode}{' '}
            {row.source === 'whatsapp_ai' && (
              <span className="text-[11px] text-indigo-600 font-semibold">(AI)</span>
            )}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">{row.utr || 'Cash receipt'}</p>
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      render: (row) => (
        <span className="font-bold text-emerald-700 tabular-nums">{formatINR(row.amount)}</span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Monthly Fees & Dues"
        description="Track Class 11th & 12th monthly fees, collect payments, and send WhatsApp reminders."
        actions={
          <Button
            onClick={() => {
              setPaymentPrefill(null);
              setPaymentModalOpen(true);
            }}
          >
            <Plus className="w-4 h-4" />
            Record Payment
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Collected (Dec 2026)"
          value={formatINR(decCollected)}
          icon={IndianRupee}
          tone="emerald"
        />
        <StatCard
          label="Total Pending Dues"
          value={formatINR(totalPendingAmount)}
          subtext={`${allPendingDues.length} unpaid monthly dues`}
          icon={IndianRupee}
          tone="amber"
        />
        <StatCard
          label="Overdue (>15 days)"
          value={formatINR(overdueAmount)}
          subtext={`Due day: ${settings.monthlyDueDay}th of month`}
          icon={IndianRupee}
          tone="rose"
        />
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
        {[
          { id: 'pending', label: `Pending Dues (${allPendingDues.length})` },
          { id: 'records', label: `Payment Records (${payments.length})` },
          { id: 'matrix', label: 'Monthly Matrix' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-2 rounded-lg text-sm font-medium cursor-pointer transition-colors ${
              activeTab === tab.id
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab !== 'matrix' && (
        <FilterBar>
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder={
              activeTab === 'pending'
                ? 'Search student, roll no, or phone...'
                : 'Search student, receipt #, or UTR...'
            }
            className="flex-1 min-w-[220px]"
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
          {activeTab === 'pending' && (
            <SelectFilter
              label="Filter by Due Status"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'all', label: 'All Due Statuses' },
                { value: 'overdue', label: 'Overdue' },
                { value: 'pending', label: 'Pending' },
                { value: 'partial', label: 'Partial' },
              ]}
            />
          )}
        </FilterBar>
      )}

      {activeTab === 'pending' && (
        <DataTable
          columns={pendingColumns}
          data={filteredDues}
          emptyState={
            <EmptyState
              icon={CheckCircle2}
              title="No pending fees match your filters"
              description="All matching students have cleared their monthly coaching fees."
            />
          }
          mobileCardRender={(row) => (
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-slate-900">{row.studentName}</p>
                  <p className="text-xs text-slate-500">
                    {row.batchName} · {formatMonthKey(row.monthKey)}
                  </p>
                </div>
                <Badge variant={row.status} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-base font-bold text-slate-900 tabular-nums">
                  {formatINR(row.pending)}
                </span>
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setReminderDue(row)}>
                    Remind
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      setPaymentPrefill(row);
                      setPaymentModalOpen(true);
                    }}
                  >
                    Collect
                  </Button>
                </div>
              </div>
            </div>
          )}
        />
      )}

      {activeTab === 'records' && (
        <DataTable
          columns={paymentColumns}
          data={filteredPayments}
          emptyState={
            <EmptyState
              icon={IndianRupee}
              title="No payment records found"
              description="Try clearing your search or batch filter."
            />
          }
          mobileCardRender={(row) => {
            const stu = studentMap.get(row.studentId);
            return (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900">{stu?.name || 'Student'}</span>
                  <span className="font-bold text-emerald-700 tabular-nums">
                    {formatINR(row.amount)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>
                    {row.receiptNo} · {formatMonthKey(row.monthKey)}
                  </span>
                  <span>
                    {row.mode} · {formatDate(row.paidDate)}
                  </span>
                </div>
              </div>
            );
          }}
        />
      )}

      {activeTab === 'matrix' && (
        <MonthlyFeeMatrix
          students={students}
          batches={batches}
          payments={payments}
          dueDay={settings.monthlyDueDay}
          onSelectPendingCell={(cell) => {
            setPaymentPrefill(cell);
            setPaymentModalOpen(true);
          }}
        />
      )}

      <RecordPaymentModal
        isOpen={paymentModalOpen}
        onClose={() => {
          setPaymentModalOpen(false);
          setPaymentPrefill(null);
        }}
        students={students}
        payments={payments}
        prefill={paymentPrefill}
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
            message: 'WhatsApp message copied to clipboard.',
          })
        }
      />
    </div>
  );
}
