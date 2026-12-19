import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '../components/common/Button';
import { FilterBar, SelectFilter } from '../components/common/FilterBar';
import { PageHeader } from '../components/layout/PageHeader';
import { ScheduleSlotModal } from '../components/schedule/ScheduleSlotModal';
import { WeeklyTimetableGrid } from '../components/schedule/WeeklyTimetableGrid';
import { useAuth } from '../hooks/useAuth';
import { useCoachingData } from '../hooks/useCoachingData';
import { usePermissions } from '../hooks/usePermissions';
import { useToast } from '../hooks/useToast';

export function SchedulePage() {
  const { user } = useAuth();
  const { isAdmin, canManageSchedule } = usePermissions();
  const { schedules, batches, users, addScheduleSlot, deleteScheduleSlot } = useCoachingData();
  const { addToast } = useToast();

  const [batchFilter, setBatchFilter] = useState('all');
  const [teacherFilter, setTeacherFilter] = useState(isAdmin ? 'all' : user?.id || 'all');
  const [modalOpen, setModalOpen] = useState(false);

  const filteredSlots = useMemo(() => {
    return schedules.filter((slot) => {
      if (batchFilter !== 'all' && slot.batchId !== batchFilter) return false;
      if (teacherFilter !== 'all' && slot.teacherId !== teacherFilter) return false;
      return true;
    });
  }, [schedules, batchFilter, teacherFilter]);

  const handleSaveSlot = (formValues) => {
    const conflict = addScheduleSlot(formValues);
    if (!conflict) {
      addToast({
        type: 'success',
        title: 'Schedule updated',
        message: `${formValues.subject} added for ${formValues.day}.`,
      });
    }
    return conflict;
  };

  const handleDeleteSlot = (slotId) => {
    deleteScheduleSlot(slotId);
    addToast({ type: 'info', title: 'Class slot removed' });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Class Schedule"
        description="Weekly Class 11th & 12th timetable with classroom and faculty conflict checks."
        actions={
          canManageSchedule && (
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="w-4 h-4" />
              Add Class Slot
            </Button>
          )
        }
      />

      <FilterBar>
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
          label="Filter by Teacher"
          value={teacherFilter}
          onChange={setTeacherFilter}
          options={[
            { value: 'all', label: 'All Teachers' },
            ...users.map((u) => ({ value: u.id, label: u.name })),
          ]}
        />
      </FilterBar>

      <WeeklyTimetableGrid
        slots={filteredSlots}
        batches={batches}
        users={users}
        canManage={canManageSchedule}
        onDeleteSlot={handleDeleteSlot}
      />

      <ScheduleSlotModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        batches={batches}
        users={users}
        onSave={handleSaveSlot}
      />
    </div>
  );
}
