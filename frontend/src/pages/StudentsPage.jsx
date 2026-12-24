import { AlertCircle, Edit2, Eye, GraduationCap, IndianRupee, Plus, UserCheck, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { DataTable } from '../components/common/DataTable';
import { EmptyState } from '../components/common/EmptyState';
import { FilterBar, SelectFilter } from '../components/common/FilterBar';
import { SearchBar } from '../components/common/SearchBar';
import { StatCard } from '../components/common/StatCard';
import { PageHeader } from '../components/layout/PageHeader';
import { StudentDetailDrawer } from '../components/students/StudentDetailDrawer';
import { StudentFormModal } from '../components/students/StudentFormModal';
import { useCoachingData } from '../hooks/useCoachingData';
import { useDebounce } from '../hooks/useDebounce';
import { usePermissions } from '../hooks/usePermissions';
import { useToast } from '../hooks/useToast';
import { formatINR } from '../utils/currency';
import { formatDate } from '../utils/date';
import { computeStudentFeeSummary, getFeePatternMeta, getStudentNetFee } from '../utils/feeCalculator';

export function StudentsPage() {
  const outletContext = useOutletContext();
  const headerSearch = String(outletContext?.searchQuery || '');

  const { canManageStudents, canViewPayments } = usePermissions();
  const { students, batches, payments, settings, addStudent, updateStudent } = useCoachingData();
  const { addToast } = useToast();

  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [batchFilter, setBatchFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [selectedStudentId, setSelectedStudentId] = useState(null);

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
          message: `${formValues.name} (${formValues.rollNo}) enrolled in Class ${formValues.classLevel}.`,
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

  const columns = [
    {
      key: 'rollNo',
      header: 'Student ID',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
          {row.rollNo}
        </span>
      ),
    },
    {
      key: 'name',
      header: 'Full Name',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900 whitespace-nowrap">{row.name}</p>
          <p className="text-xs text-slate-500 whitespace-nowrap">
            Joined {formatDate(row.joinedDate)}
          </p>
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
      header: 'Batch & Class Days',
      render: (row) => (
        <div>
          <p className="text-sm font-medium text-slate-800 whitespace-nowrap">{row.batchName}</p>
          <p className="text-xs text-slate-500 whitespace-nowrap">{row.classDays}</p>
        </div>
      ),
    },
    {
      key: 'guardian',
      header: 'Parent & Phone',
      render: (row) => (
        <div>
          <p className="text-sm text-slate-800 whitespace-nowrap">{row.guardianName}</p>
          <p className="text-xs text-slate-500 tabular-nums whitespace-nowrap">
            {row.guardianPhone}
          </p>
        </div>
      ),
    },
    ...(canViewPayments
      ? [
          {
            key: 'monthlyFee',
            header: 'Fee Plan',
            render: (row) => (
              <div className="space-y-0.5 whitespace-nowrap">
                <p className="font-medium text-slate-900 tabular-nums">
                  {formatINR(row.netMonthlyFee)}
                  <span className="text-xs text-slate-500">
                    {getFeePatternMeta(row.feePattern).shortSuffix}
                  </span>
                </p>
                <Badge variant={row.feePattern || 'monthly'} />
              </div>
            ),
          },
          {
            key: 'totalPaid',
            header: 'Total Paid',
            render: (row) => (
              <span className="font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                {formatINR(row.feeSummary.totalPaid)}
              </span>
            ),
          },
          {
            key: 'pending',
            header: 'Pending Fees',
            render: (row) => (
              <span
                className={`font-semibold tabular-nums whitespace-nowrap ${
                  row.feeSummary.totalPending > 0 ? 'text-rose-600' : 'text-emerald-700'
                }`}
              >
                {formatINR(row.feeSummary.totalPending)}
              </span>
            ),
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
      header: 'Actions',
      render: (row) => (
        <div
          className="flex items-center gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setSelectedStudentId(row.id)}
            title="View student details"
          >
            <Eye className="w-3.5 h-3.5" />
            View
          </Button>
          {canManageStudents && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setEditingStudent(row);
                setModalOpen(true);
              }}
              title="Edit student"
            >
              <Edit2 className="w-3.5 h-3.5" />
              Edit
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

      {/* Top Student Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Total Students"
          value={summaryStats.total}
          subtext="Class 11th & 12th records"
          icon={Users}
          tone="navy"
        />
        <StatCard
          label="Active Students"
          value={summaryStats.active}
          subtext={`${summaryStats.total - summaryStats.active} inactive`}
          icon={UserCheck}
          tone="neutral"
        />
        <StatCard
          label="Total Fees Paid"
          value={formatINR(summaryStats.totalPaid)}
          subtext="Verified across all students"
          icon={IndianRupee}
          tone="success"
        />
        <StatCard
          label="Total Pending Fees"
          value={formatINR(summaryStats.totalPending)}
          subtext="Open unpaid balances"
          icon={AlertCircle}
          tone="danger"
        />
      </div>

      {/* Search & Filters */}
      <FilterBar>
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search by student name or ID..."
          className="flex-1 min-w-[220px]"
        />
        <SelectFilter
          label="Filter by Class"
          value={classFilter}
          onChange={setClassFilter}
          options={[
            { value: 'all', label: 'All Classes (11th & 12th)' },
            { value: '11th', label: 'Class 11th' },
            { value: '12th', label: 'Class 12th' },
          ]}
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
        onRowClick={(row) => setSelectedStudentId(row.id)}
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
                {row.guardianName} · {row.guardianPhone}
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
      />
    </div>
  );
}
