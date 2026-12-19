import { useState } from 'react';
import { DAYS_OF_WEEK } from '../../utils/date';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';

function ScheduleSlotContent({ batches, teachers, onClose, onSave }) {
  const [form, setForm] = useState(() => ({
    batchId: batches[0]?.id || '',
    subject: batches[0]?.subjects?.[0] || 'Physics',
    teacherId: teachers[0]?.id || '',
    day: 'Monday',
    startTime: '16:00',
    endTime: '17:15',
    room: batches[0]?.room || 'Hall A (201)',
    topicFocus: '',
  }));
  const [error, setError] = useState('');

  const handleBatchChange = (batchId) => {
    const batch = batches.find((b) => b.id === batchId);
    setForm((prev) => ({
      ...prev,
      batchId,
      subject: batch?.subjects?.[0] || prev.subject,
      room: batch?.room || prev.room,
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const conflict = onSave(form);
    if (conflict) {
      setError(conflict);
      return;
    }
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Batch</label>
          <select
            value={form.batchId}
            onChange={(e) => handleBatchChange(e.target.value)}
            className="w-full h-9 px-3 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-indigo-500"
          >
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Subject</label>
          <input
            type="text"
            required
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            className="w-full h-9 px-3 text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Teacher</label>
          <select
            value={form.teacherId}
            onChange={(e) => setForm({ ...form, teacherId: e.target.value })}
            className="w-full h-9 px-3 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-indigo-500"
          >
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Day</label>
          <select
            value={form.day}
            onChange={(e) => setForm({ ...form, day: e.target.value })}
            className="w-full h-9 px-3 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-indigo-500"
          >
            {DAYS_OF_WEEK.map((day) => (
              <option key={day} value={day}>
                {day}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Start Time</label>
          <input
            type="time"
            required
            value={form.startTime}
            onChange={(e) => setForm({ ...form, startTime: e.target.value })}
            className="w-full h-9 px-3 text-sm rounded-lg border border-slate-300 tabular-nums focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">End Time</label>
          <input
            type="time"
            required
            value={form.endTime}
            onChange={(e) => setForm({ ...form, endTime: e.target.value })}
            className="w-full h-9 px-3 text-sm rounded-lg border border-slate-300 tabular-nums focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Room</label>
          <input
            type="text"
            required
            value={form.room}
            onChange={(e) => setForm({ ...form, room: e.target.value })}
            className="w-full h-9 px-3 text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Topic / Focus</label>
          <input
            type="text"
            value={form.topicFocus}
            onChange={(e) => setForm({ ...form, topicFocus: e.target.value })}
            placeholder="e.g., Electrostatics Revision"
            className="w-full h-9 px-3 text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      <div className="flex justify-end gap-2.5 pt-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit">Add Slot</Button>
      </div>
    </form>
  );
}

export function ScheduleSlotModal({ isOpen, onClose, batches, users, onSave }) {
  const teachers = users.filter((u) => u.status === 'active');

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Add Class Schedule Slot"
      subtitle="Automatic room & teacher overlap detection enabled"
    >
      {isOpen && (
        <ScheduleSlotContent
          batches={batches}
          teachers={teachers}
          onClose={onClose}
          onSave={onSave}
        />
      )}
    </Modal>
  );
}
