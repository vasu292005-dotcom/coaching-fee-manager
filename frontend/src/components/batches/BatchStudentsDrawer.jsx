import { Share2, UserPlus, Users } from 'lucide-react';
import { useState } from 'react';
import { formatTime12h } from '../../services/batchService';
import { formatINR } from '../../utils/currency';
import { toTelHref } from '../../utils/validators';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { Drawer } from '../common/Drawer';
import { EmptyState } from '../common/EmptyState';

export function BatchStudentsDrawer({
  batch,
  batches,
  students,
  canManage = true,
  onClose,
  onShareInvite,
  onAssignOrMoveStudent,
}) {
  const [candidateId, setCandidateId] = useState('');

  if (!batch) return null;

  const assignedStudents = students.filter((s) => s.batchId === batch.id);
  const assignableStudents = students.filter((s) => s.batchId !== batch.id);
  const otherBatches = batches.filter((b) => b.id !== batch.id);

  const selectedCandidate = assignableStudents.some((s) => s.id === candidateId)
    ? candidateId
    : assignableStudents[0]?.id || '';

  const handleAssignSubmit = (e) => {
    e.preventDefault();
    if (!selectedCandidate) return;
    onAssignOrMoveStudent(selectedCandidate, batch.id);
    setCandidateId('');
  };

  return (
    <Drawer
      isOpen={Boolean(batch)}
      onClose={onClose}
      title={`${batch.name} (${batch.batchCode || batch.id.toUpperCase()})`}
      subtitle={`Class ${batch.classLevel} · ${(batch.daysOfClasses || []).join(', ')} · ${formatTime12h(batch.startTime)} – ${formatTime12h(batch.endTime)}`}
    >
      <div className="space-y-6">
        {/* Batch Quick Summary */}
        {canManage && onShareInvite && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onShareInvite(batch)}
            className="w-full bg-emerald-50/70 border-emerald-200 text-emerald-900 hover:bg-emerald-100/70"
          >
            <Share2 className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
            Share Batch Invite Link &amp; Photo
          </Button>
        )}

        <div className="grid grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl bg-[#fafaf8] border border-[#e6e5e0]">
            <p className="text-[11px] font-medium text-stone-500">Assigned</p>
            <p className="text-lg font-bold font-display text-[#111214] tabular-nums mt-0.5">
              {assignedStudents.length}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#fafaf8] border border-[#e6e5e0]">
            <p className="text-[11px] font-medium text-stone-500">Capacity</p>
            <p className="text-lg font-bold font-display text-[#111214] tabular-nums mt-0.5">
              {batch.capacity}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
            <p className="text-[11px] font-medium text-emerald-800">Fee Rate</p>
            <p className="text-lg font-bold font-display text-emerald-800 tabular-nums mt-0.5">
              {formatINR(batch.monthlyFee)}
            </p>
          </div>
        </div>

        {/* Assign Student to This Batch */}
        {canManage && (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <p className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
              <UserPlus className="w-4 h-4 text-slate-700" />
              Assign Student to {batch.name}
            </p>
            {assignableStudents.length === 0 ? (
              <p className="text-xs text-slate-500">All students are already assigned to this batch.</p>
            ) : (
              <form onSubmit={handleAssignSubmit} className="flex flex-col sm:flex-row gap-2">
                <select
                  value={selectedCandidate}
                  onChange={(e) => setCandidateId(e.target.value)}
                  className="flex-1 h-9 px-3 text-xs rounded-lg border border-slate-200/90 bg-white transition-all focus:outline-none focus:ring-3 focus:ring-indigo-500/12 focus:border-indigo-500"
                >
                  {assignableStudents.map((s) => {
                    const currentBatch = batches.find((b) => b.id === s.batchId);
                    return (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.rollNo} · currently {currentBatch?.name || 'Unassigned'})
                      </option>
                    );
                  })}
                </select>
                <Button type="submit" size="sm">
                  Assign to Batch
                </Button>
              </form>
            )}
          </div>
        )}

        {/* Assigned Students & Change Batch Control */}
        <div>
          <h3 className="text-sm font-semibold text-slate-900 mb-3">
            Assigned Students ({assignedStudents.length})
          </h3>

          {assignedStudents.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No students assigned to this batch"
              description="Assign a student above, or delete this empty batch from the Batches list."
            />
          ) : (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-white">
              {assignedStudents.map((student) => (
                <div
                  key={student.id}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-slate-900">{student.name}</p>
                      <Badge variant={student.status} />
                    </div>
                    <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                      {student.rollNo} · Parent: {student.guardianName} (
                      <a
                        href={toTelHref(student.guardianPhone)}
                        className="text-emerald-700 hover:underline"
                      >
                        {student.guardianPhone}
                      </a>
                      )
                    </p>
                  </div>

                  {canManage && otherBatches.length > 0 && (
                    <div className="shrink-0 flex items-center gap-2">
                      <label className="text-[11px] text-slate-500 whitespace-nowrap">
                        Move to:
                      </label>
                      <select
                        aria-label={`Change batch for ${student.name}`}
                        value={student.batchId}
                        onChange={(e) => {
                          if (e.target.value !== student.batchId) {
                            onAssignOrMoveStudent(student.id, e.target.value);
                          }
                        }}
                        className="h-8 px-2.5 text-xs rounded-lg border border-slate-200/90 bg-slate-50 focus:bg-white transition-all focus:outline-none focus:ring-3 focus:ring-indigo-500/12 focus:border-indigo-500"
                      >
                        <option value={batch.id}>{batch.name} (Current)</option>
                        {otherBatches.map((target) => (
                          <option key={target.id} value={target.id}>
                            {target.name} ({target.classLevel})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Drawer>
  );
}
