import { Layers, Plus } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { BatchCard } from '../components/batches/BatchCard';
import { BatchFormModal } from '../components/batches/BatchFormModal';
import { BatchInviteModal } from '../components/batches/BatchInviteModal';
import { BatchStudentsDrawer } from '../components/batches/BatchStudentsDrawer';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card, CardHeader } from '../components/common/Card';
import { CollapseItem } from '../components/common/CollapseItem';
import { EmptyState } from '../components/common/EmptyState';
import { FilterBar } from '../components/common/FilterBar';
import { MetricStrip } from '../components/common/MetricStrip';
import { SearchBar } from '../components/common/SearchBar';
import { PageHeader } from '../components/layout/PageHeader';
import { useAuth } from '../hooks/useAuth';
import { useCoachingData } from '../hooks/useCoachingData';
import { useDebounce } from '../hooks/useDebounce';
import { usePermissions } from '../hooks/usePermissions';
import { useToast } from '../hooks/useToast';
import { buildTimingSummary } from '../services/batchService';
import { buildClassFilterOptions } from '../utils/classLevels';

export function BatchesPage() {
  const outletContext = useOutletContext();
  const headerSearch = String(outletContext?.searchQuery || '');

  const { user } = useAuth();
  const { canManageBatches } = usePermissions();
  const {
    batches,
    students,
    addBatch,
    updateBatch,
    deleteBatch,
    restoreBatchSnapshot,
    assignStudentToBatch,
  } = useCoachingData();
  const { addToast } = useToast();

  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBatch, setEditingBatch] = useState(null);
  const [sharingBatch, setSharingBatch] = useState(null);
  const [viewingBatchId, setViewingBatchId] = useState(null);
  const [collapsingBatchIds, setCollapsingBatchIds] = useState(() => new Set());

  const handleInviteUpdated = useCallback(() => {
    // Invite link state is managed directly by the server and modal.
  }, []);

  const effectiveSearch = (search || headerSearch).trim();
  const debouncedSearch = useDebounce(effectiveSearch, 180);

  const batchCounts = useMemo(() => {
    const map = new Map();
    batches.forEach((b) => {
      const assigned = students.filter((s) => s.batchId === b.id);
      const active = assigned.filter((s) => s.status === 'active');
      map.set(b.id, { assigned: assigned.length, active: active.length, list: assigned });
    });
    return map;
  }, [batches, students]);

  const summary = useMemo(() => {
    const class11Count = batches.filter((b) => b.classLevel === '11th').length;
    const class12Count = batches.filter((b) => b.classLevel === '12th').length;
    const totalAssigned = students.filter((s) => batches.some((b) => b.id === s.batchId)).length;
    return {
      totalBatches: batches.length,
      class11Count,
      class12Count,
      totalAssigned,
    };
  }, [batches, students]);

  const filteredBatches = useMemo(() => {
    const q = debouncedSearch.toLowerCase();
    return batches.filter((b) => {
      if (classFilter !== 'all' && b.classLevel !== classFilter) return false;
      if (q) {
        const days = (b.daysOfClasses || []).join(' ');
        const hay = `${b.batchCode || ''} ${b.name} ${b.stream || ''} ${days}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [batches, classFilter, debouncedSearch]);

  const classFilterOptions = useMemo(
    () => buildClassFilterOptions(students, batches, { allLabel: 'All Classes' }),
    [students, batches],
  );

  const viewingBatch = batches.find((b) => b.id === viewingBatchId) || null;

  const handleSaveBatch = async (formValues) => {
    const timingSummary = buildTimingSummary(
      formValues.daysOfClasses,
      formValues.startTime,
      formValues.endTime,
    );

    try {
      if (editingBatch) {
        await updateBatch(editingBatch.id, {
          ...formValues,
          timingSummary,
        });
        addToast({
          type: 'success',
          title: 'Batch updated',
          message: `${formValues.name} (${formValues.batchCode}) saved.`,
        });
      } else {
        await addBatch(formValues);
        addToast({
          type: 'success',
          title: 'Batch created',
          message: `${formValues.name} (${formValues.batchCode}) added.`,
        });
      }
      setEditingBatch(null);
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Unable to save batch',
        message: err?.message || 'The server rejected this batch change.',
      });
    }
  };

  const handleDeleteBatch = async (batch) => {
    const snapshot = { ...batch };
    const counts = batchCounts.get(batch.id) || { assigned: 0 };
    if (counts.assigned > 0) {
      addToast({
        type: 'error',
        title: 'Cannot delete batch',
        message: `${batch.name} still has ${counts.assigned} assigned student(s). Reassign them first.`,
      });
      return;
    }

    setCollapsingBatchIds((prev) => {
      const next = new Set(prev);
      next.add(batch.id);
      return next;
    });

    await new Promise((resolve) => window.setTimeout(resolve, 240));

    try {
      const removed = await deleteBatch(batch.id);
      if (removed) {
        if (viewingBatchId === batch.id) setViewingBatchId(null);
        addToast({
          type: 'info',
          title: 'Batch deleted',
          message: `${batch.name} (${batch.batchCode}) removed.`,
          action: {
            label: 'Undo',
            onClick: async () => {
              try {
                await restoreBatchSnapshot(snapshot);
                addToast({
                  type: 'success',
                  title: 'Batch restored',
                  message: `${snapshot.name} (${snapshot.batchCode}) restored.`,
                });
              } catch (restoreErr) {
                addToast({
                  type: 'error',
                  title: 'Undo failed',
                  message: restoreErr?.message || 'Unable to restore batch.',
                });
              }
            },
          },
        });
      }
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Unable to delete batch',
        message: err?.message || 'The server rejected deleting this batch.',
      });
    } finally {
      setCollapsingBatchIds((prev) => {
        const next = new Set(prev);
        next.delete(batch.id);
        return next;
      });
    }
  };

  const handleAssignOrMoveStudent = async (studentId, targetBatchId) => {
    const student = students.find((s) => s.id === studentId);
    const previousBatchId = student?.batchId;
    const previousBatch = batches.find((b) => b.id === previousBatchId);
    const targetBatch = batches.find((b) => b.id === targetBatchId);
    try {
      await assignStudentToBatch(studentId, targetBatchId);
      addToast({
        type: 'success',
        title: 'Batch updated',
        message: `${student?.name || 'Student'} assigned to ${targetBatch?.name || 'batch'}.`,
        action:
          previousBatchId && previousBatchId !== targetBatchId
            ? {
                label: 'Undo',
                onClick: async () => {
                  try {
                    await assignStudentToBatch(studentId, previousBatchId);
                    addToast({
                      type: 'info',
                      title: 'Batch move undone',
                      message: `${student?.name || 'Student'} moved back to ${previousBatch?.name || 'previous batch'}.`,
                    });
                  } catch (undoErr) {
                    addToast({
                      type: 'error',
                      title: 'Undo failed',
                      message: undoErr?.message || 'Could not revert batch change.',
                    });
                  }
                },
              }
            : null,
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Unable to assign batch',
        message: err?.message || 'Failed to update student batch.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Batches"
        description="Manage Class 11th & 12th batches, weekly class days, timings, monthly fees, and student assignments."
        actions={
          canManageBatches && (
            <Button
              onClick={() => {
                setEditingBatch(null);
                setModalOpen(true);
              }}
            >
              <Plus className="w-4 h-4" />
              Create Batch
            </Button>
          )
        }
      />

      {/* Unified Hairline Metric Strip */}
      <MetricStrip
        items={[
          {
            label: 'Total Batches',
            value: summary.totalBatches,
            subtext: 'Configured coaching batches',
            tone: 'ink',
          },
          {
            label: 'Class 11th Batches',
            value: summary.class11Count,
            subtext: 'Foundation & board batches',
            tone: 'neutral',
          },
          {
            label: 'Class 12th Batches',
            value: summary.class12Count,
            subtext: 'Board & competitive batches',
            tone: 'neutral',
          },
          {
            label: 'Assigned Students',
            value: summary.totalAssigned,
            subtext: 'Distributed across batches',
            tone: 'success',
          },
        ]}
      />

      {/* Batch-Wise Student Count Strip */}
      <Card padding="p-4 sm:p-5">
        <CardHeader
          title="Batch Capacity Overview"
          subtitle="Click any batch pill to inspect or reassign enrolled students"
          className="mb-3"
        />
        <div className="flex flex-wrap gap-2">
          {batches.map((b) => {
            const counts = batchCounts.get(b.id) || { assigned: 0, active: 0 };
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setViewingBatchId(b.id)}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#fafaf8] border border-[#e2e1dc] hover:bg-white hover:border-[#111214] text-xs cursor-pointer transition-all"
              >
                <span className="font-semibold text-[#111214]">{b.name}</span>
                <Badge variant={b.classLevel} showDot={false} className="text-[10px] py-0 px-1.5" />
                <span
                  className={`px-2 py-0.5 rounded-md font-semibold tabular-nums ${
                    counts.assigned === 0
                      ? 'bg-stone-100 text-stone-500'
                      : 'bg-emerald-50 text-emerald-800'
                  }`}
                >
                  {counts.assigned}
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Segmented Class Filter + Search */}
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
          placeholder="Search batches by ID, name, days (e.g., Monday), or stream..."
          className="flex-1 min-w-[240px]"
        />
      </FilterBar>

      {/* Batch Cards Grid */}
      {filteredBatches.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="No batches match your search"
          description="Try clearing your search query or creating a new batch."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredBatches.map((batch) => {
            const counts = batchCounts.get(batch.id) || { assigned: 0, active: 0, list: [] };
            const leadName = user?.name || 'Teacher';

            return (
              <CollapseItem key={batch.id} collapsed={collapsingBatchIds.has(batch.id)}>
                <BatchCard
                  batch={batch}
                  assignedStudents={counts.list}
                  assignedStudentsCount={counts.assigned}
                  activeStudentsCount={counts.active}
                  leadTeacherName={leadName}
                  canManage={canManageBatches}
                  onViewStudents={(target) => setViewingBatchId(target.id)}
                  onShareInvite={(target) => setSharingBatch(target)}
                  onEdit={(target) => {
                    setEditingBatch(target);
                    setModalOpen(true);
                  }}
                  onDelete={handleDeleteBatch}
                />
              </CollapseItem>
            );
          })}
        </div>
      )}

      <BatchFormModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingBatch(null);
        }}
        currentTeacher={user}
        batches={batches}
        initialBatch={editingBatch}
        onSave={handleSaveBatch}
      />

      <BatchInviteModal
        batch={sharingBatch}
        isOpen={Boolean(sharingBatch)}
        onClose={() => setSharingBatch(null)}
        onInviteUpdated={handleInviteUpdated}
        onToast={addToast}
      />

      <BatchStudentsDrawer
        batch={viewingBatch}
        batches={batches}
        students={students}
        canManage={canManageBatches}
        onClose={() => setViewingBatchId(null)}
        onShareInvite={(target) => setSharingBatch(target)}
        onAssignOrMoveStudent={handleAssignOrMoveStudent}
      />
    </div>
  );
}
