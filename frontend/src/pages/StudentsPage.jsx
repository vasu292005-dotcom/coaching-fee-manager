import { Edit2, Eye, GraduationCap, Plus } from 'lucide-react';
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
import { StudentDetailDrawer } from '../components/students/StudentDetailDrawer';
import { StudentFormModal } from '../components/students/StudentFormModal';
import { useCoachingData } from '../hooks/useCoachingData';
import { useDebounce } from '../hooks/useDebounce';
import { usePermissions } from '../hooks/usePermissions';
import { useToast } from '../hooks/useToast';
import { buildClassFilterOptions } from '../utils/classLevels';
import { formatINR } from '../utils/currency';
import { formatDate } from '../utils/date';
import { computeStudentFeeSummary, getFeePatternMeta, getStudentNetFee } from '../utils/feeCalculator';
import { toTelHref } from '../utils/validators';

export function StudentsPage() {
  const outletContext = useOutletContext();
  const headerSearch = String(outletContext?.searchQuery || '');

  const { canManageStudents, canViewPayments } = usePermissions();
  const {
    students,
    batches,
    payments,
    settings,
    addStudent,
    updateStudent,
    deleteStudent,
    restoreStudentSnapshot,
    assignStudentToBatch,
  } = useCoachingData();
  const { addToast } = useToast();

  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [batchFilter, setBatchFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [collapsingStudentId, setCollapsingStudentId] = useState(null);

  const effectiveSearch = (search || headerSearch).trim();
  const debouncedSearch = useDebounce(effectiveSearch, 180);
  const batchMap = useMemo(() => new Map(batches.map((b) => [b.id, b])), [batches]);

  const enrichedStudents = useMemo(() => {
    return students.map((student) => {
      const batch = batchMap.get(student.batchId);
      const feeSummary = computeStudentFeeSummary(student, payments, settings.monthlyDueDay);
      return {
        ...student,
        batchName: batch?.name || 'Unassigned',
        netMonthlyFee: getStudentNetFee(student),
        feeSummary,
      };
    });
  }, [students, batchMap, payments, settings.monthlyDueDay]);

  const summaryStats = useMemo(() => {
    const total = enrichedStudents.length;
    const active = enrichedStudents.filter((s) => s.status === 'active').length;
    const totalPaid = enrichedStudents.reduce((sum, s) => sum + s.feeSummary.totalPaid, 0);
    const totalPending = enrichedStudents.reduce((sum, s) => sum + s.feeSummary.totalPending, 0);
    return { total, active, totalPaid, totalPending };
  }, [enrichedStudents]);

  const filteredStudents = useMemo(() => {
    const q = debouncedSearch.toLowerCase();
    return enrichedStudents.filter((s) => {
      if (classFilter !== 'all' && s.classLevel !== classFilter) return false;
      if (batchFilter !== 'all' && s.batchId !== batchFilter) return false;
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (q && !s.name.toLowerCase().includes(q) && !s.rollNo.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [enrichedStudents, debouncedSearch, classFilter, batchFilter, statusFilter]);

  const classFilterOptions = useMemo(
    () => buildClassFilterOptions(students, batches, { allLabel: 'All' }),
    [students, batches],
  );

  const handleMoveStudentBatch = async (stu, targetBatchId) => {
    const previousBatchId = stu.batchId;
    const previousBatch = batchMap.get(previousBatchId);
    const targetBatch = batchMap.get(targetBatchId);
    try {
      await assignStudentToBatch(stu.id, targetBatchId);
      addToast({
        type: 'success',
        title: 'Student moved to new batch',
        message: `${stu.name} moved to ${targetBatch?.name || 'selected batch'}.`,
        action:
          previousBatchId && previousBatchId !== targetBatchId
            ? {
                label: 'Undo',
                onClick: async () => {
                  try {
                    await assignStudentToBatch(stu.id, previousBatchId);
                    addToast({
                      type: 'info',
                      title: 'Batch move undone',
                      message: `${stu.name} moved back to ${previousBatch?.name || 'previous batch'}.`,
                    });
                  } catch (undoErr) {
                    addToast({
                      type: 'error',
                      title: 'Undo failed',
                      message: undoErr?.message || 'Could not restore previous batch.',
                    });
                  }
                },
              }
            : null,
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Unable to move student',
        message: err?.message || 'The server rejected this batch transfer.',
      });
    }
  };

  const selectedStudent = students.find((s) => s.id === selectedStudentId) || null;

  const handleSaveStudent = async (formValues) => {
    try {
      if (editingStudent) {
        await updateStudent(editingStudent.id, {
          ...formValues,
          monthlyFee: Number(formValues.monthlyFee),
        });
        addToast({
          type: 'success',
          title: 'Student updated',
          message: `${formValues.name} (${formValues.rollNo}) saved.`,
        });
      } else {
        await addStudent(formValues);
        addToast({
          type: 'success',
          title: 'Student added',
          message: `${formValues.name} (${formValues.rollNo}) enrolled in ${formValues.classLevel}.`,
        });
      }
      setEditingStudent(null);
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Unable to save student',
        message: err?.message || 'The server rejected this student update.',
      });
    }
  };

  const handleDeleteStudent = async (stu) => {
    const snapshot = { ...stu };
    setSelectedStudentId(null);
    setCollapsingStudentId(stu.id);
    await new Promise((resolve) => window.setTimeout(resolve, 240));
    try {
      await deleteStudent(stu.id);
      addToast({
        type: 'info',
        title: 'Student record deleted',
        message: `${stu.name} (${stu.rollNo}) removed from your workspace.`,
        action: {
          label: 'Undo',
          onClick: async () => {
            try {
              await restoreStudentSnapshot(snapshot);
              addToast({
                type: 'success',
                title: 'Student restored',
                message: `${snapshot.name} (${snapshot.rollNo}) restored.`,
              });
            } catch (restoreErr) {
              addToast({
                type: 'error',
                title: 'Undo failed',
                message: restoreErr?.message || 'Unable to restore this student record.',
              });
            }
          },
        },
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Unable to delete student',
        message: err?.message || 'Remove or mark inactive if payments exist.',
      });
    } finally {
      setCollapsingStudentId(null);
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Student',
      render: (row) => {
        const initials = String(row.name || 'S')
          .split(' ')
          .map((p) => p[0])
          .join('')
          .slice(0, 2)
          .toUpperCase();
        return (
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#f3f3f0] border border-[#e2e1dc] text-[#111214] text-[11px] font-semibold font-display flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-[#111214] whitespace-nowrap">{row.name}</p>
              <p className="text-[11px] font-mono text-stone-500 whitespace-nowrap">
                {row.rollNo} · Joined {formatDate(row.joinedDate)}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      key: 'classLevel',
      header: 'Class',
      render: (row) => <Badge variant={row.classLevel} showDot={false} />,
    },
    {
      key: 'batchName',
      header: 'Batch & Days',
      render: (row) => (
        <div>
          <p className="text-[13px] font-medium text-[#111214] whitespace-nowrap">{row.batchName}</p>
          <p className="text-xs text-stone-500 whitespace-nowrap">{row.classDays}</p>
        </div>
      ),
    },
    {
      key: 'guardian',
      header: 'Parent Contact',
      render: (row) => (
        <div>
          <p className="text-[13px] text-[#111214] whitespace-nowrap">{row.guardianName}</p>
          <a
            href={toTelHref(row.guardianPhone)}
            onClick={(e) => e.stopPropagation()}
            className="text-xs text-stone-600 hover:text-emerald-700 hover:underline tabular-nums whitespace-nowrap inline-block"
          >
            {row.guardianPhone}
          </a>
        </div>
      ),
    },
    ...(canViewPayments
      ? [
          {
            key: 'monthlyFee',
            header: 'Fee Plan',
            render: (row) => (
              <div className="space-y-1 whitespace-nowrap">
                <p className="font-semibold text-[#111214] tabular-nums">
                  {formatINR(row.netMonthlyFee)}
                  <span className="text-xs font-normal text-stone-500">
                    {getFeePatternMeta(row.feePattern).shortSuffix}
                  </span>
                </p>
                <Badge variant={row.feePattern || 'monthly'} showDot={false} />
              </div>
            ),
          },
          {
            key: 'totalPaid',
            header: 'Paid / Balance',
            render: (row) => {
              const total = row.feeSummary.totalExpected || 0;
              const pct = total > 0 ? Math.min(100, Math.round((row.feeSummary.totalPaid / total) * 100)) : 0;
              return (
                <div className="min-w-[130px] space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                    <span className="font-semibold text-emerald-800">
                      {formatINR(row.feeSummary.totalPaid)}
                    </span>
                    <span
                      className={`font-semibold ${
                        row.feeSummary.totalPending > 0 ? 'text-rose-700' : 'text-stone-600'
                      }`}
                    >
                      {row.feeSummary.totalPending > 0 ? `−${formatINR(row.feeSummary.totalPending)}` : 'Cleared'}
                    </span>
                  </div>
                  <div className="h-1 w-full rounded-full bg-[#ecebe6] overflow-hidden">
                    <div
                      className="h-full bg-emerald-700 rounded-full"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            },
          },
        ]
      : []),
    {
      key: 'status',
      header: 'Status',
      render: (row) => <Badge variant={row.status} />,
    },
    {
      key: 'actions',
      header: '',
      render: (row) => (
        <div
          className="flex items-center justify-end gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            size="xs"
            variant="secondary"
            onClick={() => setSelectedStudentId(row.id)}
            title="View student details"
          >
            <Eye className="w-3.5 h-3.5" />
            Details
          </Button>
          {canManageStudents && (
            <Button
              size="xs"
              variant="ghost"
              onClick={() => {
                setEditingStudent(row);
                setModalOpen(true);
              }}
              aria-label={`Edit ${row.name}`}
              title="Edit student"
            >
              <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Students"
        description="Manage Class 11th & 12th enrollments, parent contacts, schedules, and individual fee histories."
        actions={
          canManageStudents && (
            <Button
              onClick={() => {
                setEditingStudent(null);
                setModalOpen(true);
              }}
            >
              <Plus className="w-4 h-4" />
              Add Student
            </Button>
          )
        }
      />

      {/* Unified Hairline Metric Strip */}
      <MetricStrip
        items={[
          {
            label: 'Total Students',
            value: summaryStats.total,
            subtext: 'All enrolled classes',
            tone: 'ink',
          },
          {
            label: 'Active Students',
            value: summaryStats.active,
            subtext: `${summaryStats.total - summaryStats.active} inactive`,
            tone: 'neutral',
          },
          ...(canViewPayments
            ? [
                {
                  label: 'Total Fees Paid',
                  value: formatINR(summaryStats.totalPaid),
                  subtext: 'Settled across enrolled plans',
                  tone: 'success',
                },
                {
                  label: 'Total Pending Fees',
                  value: formatINR(summaryStats.totalPending),
                  subtext: 'Open unpaid balances',
                  tone: 'danger',
                },
              ]
            : []),
        ]}
      />

      {/* Segmented Class Pills + Search & Filters */}
      <FilterBar>
        <div className="inline-flex flex-wrap p-1 rounded-xl bg-[#f3f3f0] border border-[#e6e5e0] shrink-0">
          {classFilterOptions.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setClassFilter(opt.value)}
              className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer transition-all ${
                classFilter === opt.value
                  ? 'bg-white text-[#111214] shadow-2xs ring-1 ring-[#e2e1dc]'
                  : 'text-stone-600 hover:text-[#111214]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search by student name or ID..."
          className="flex-1 min-w-[200px]"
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
          label="Filter by Status"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'all', label: 'All Statuses' },
            { value: 'active', label: 'Active' },
            { value: 'inactive', label: 'Inactive' },
          ]}
        />
      </FilterBar>

      {/* Students Table */}
      <DataTable
        columns={columns}
        data={filteredStudents}
        collapsingRowKey={collapsingStudentId}
        onRowClick={(row) => setSelectedStudentId(row.id)}
        mobileSwipeActions={(row) => [
          {
            label: 'View',
            icon: Eye,
            tone: 'ink',
            onClick: () => setSelectedStudentId(row.id),
          },
          ...(canManageStudents
            ? [
                {
                  label: 'Edit',
                  icon: Edit2,
                  tone: 'success',
                  onClick: () => {
                    setEditingStudent(row);
                    setModalOpen(true);
                  },
                },
              ]
            : []),
        ]}
        emptyState={
          <EmptyState
            icon={GraduationCap}
            title="No students match your filters"
            description="Try clearing your search or changing the class, batch, or status filter."
          />
        }
        mobileCardRender={(row) => (
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-slate-900">{row.name}</p>
                <p className="text-xs text-slate-500">
                  {row.rollNo} · {row.batchName} ({row.classDays})
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <Badge variant={row.classLevel} />
                <Badge variant={row.status} />
              </div>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>
                {row.guardianName} ·{' '}
                <a
                  href={toTelHref(row.guardianPhone)}
                  onClick={(e) => e.stopPropagation()}
                  className="text-emerald-700 font-medium underline underline-offset-2 tabular-nums"
                >
                  {row.guardianPhone}
                </a>
              </span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
              <div className="space-x-3 tabular-nums">
                <span className="text-emerald-700 font-semibold">
                  Paid: {formatINR(row.feeSummary.totalPaid)}
                </span>
                <span className="text-rose-600 font-semibold">
                  Pending: {formatINR(row.feeSummary.totalPending)}
                </span>
              </div>
              <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                <Button size="sm" variant="secondary" onClick={() => setSelectedStudentId(row.id)}>
                  View
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setEditingStudent(row);
                    setModalOpen(true);
                  }}
                >
                  Edit
                </Button>
              </div>
            </div>
          </div>
        )}
      />

      <StudentFormModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingStudent(null);
        }}
        batches={batches}
        students={students}
        initialStudent={editingStudent}
        onSave={handleSaveStudent}
      />

      <StudentDetailDrawer
        student={selectedStudent}
        batch={selectedStudent ? batchMap.get(selectedStudent.batchId) : null}
        batches={batches}
        payments={payments}
        dueDay={settings.monthlyDueDay}
        canManage={canManageStudents}
        canViewPayments={canViewPayments}
        onClose={() => setSelectedStudentId(null)}
        onEdit={(stu) => {
          setSelectedStudentId(null);
          setEditingStudent(stu);
          setModalOpen(true);
        }}
        onDelete={handleDeleteStudent}
        onMoveBatch={handleMoveStudentBatch}
      />
    </div>
  );
}
