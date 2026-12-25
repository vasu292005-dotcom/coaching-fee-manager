import { useState } from 'react';
import { batchService } from '../../services/batchService';
import { DAYS_OF_WEEK } from '../../utils/date';
import { FEE_PATTERNS, getFeePatternMeta } from '../../utils/feeCalculator';
import { isValidAmount } from '../../utils/validators';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';

function BatchFormContent({ teachers, batches, initialBatch, onClose, onSave }) {
  const defaultClass = initialBatch?.classLevel || '11th';

  const [form, setForm] = useState(() =>
    initialBatch
      ? {
          batchCode: initialBatch.batchCode || initialBatch.id.toUpperCase(),
          name: initialBatch.name,
          classLevel: initialBatch.classLevel,
          stream: initialBatch.stream || 'Science (PCM)',
          subjects: (initialBatch.subjects || []).join(', '),
          leadTeacherId: initialBatch.leadTeacherId || teachers[0]?.id || '',
          daysOfClasses: initialBatch.daysOfClasses || ['Monday', 'Wednesday', 'Friday'],
          startTime: initialBatch.startTime || '16:00',
          endTime: initialBatch.endTime || '18:00',
          monthlyFee: initialBatch.monthlyFee || 4500,
          feePattern: initialBatch.feePattern || 'monthly',
          capacity: initialBatch.capacity || 30,
          room: initialBatch.room || 'Hall A (201)',
        }
      : {
          batchCode: batchService.suggestNextBatchCode(defaultClass, batches),
          name: '',
          classLevel: defaultClass,
          stream: 'Science (PCM)',
          subjects: 'Physics, Chemistry, Mathematics',
          leadTeacherId: teachers[0]?.id || '',
          daysOfClasses: ['Monday', 'Wednesday', 'Friday'],
          startTime: '16:00',
          endTime: '18:00',
          monthlyFee: 4500,
          feePattern: 'monthly',
          capacity: 30,
          room: 'Hall A (201)',
        },
  );
  const [errors, setErrors] = useState({});

  const handleClassChange = (classLevel) => {
    setForm((prev) => {
      const baseMonthly = classLevel === '12th' ? 5000 : 4500;
      const mult = getFeePatternMeta(prev.feePattern).intervalMonths;
      return {
        ...prev,
        classLevel,
        monthlyFee: initialBatch ? prev.monthlyFee : baseMonthly * mult,
        batchCode: initialBatch
          ? prev.batchCode
          : batchService.suggestNextBatchCode(classLevel, batches),
      };
    });
  };

  const handlePatternChange = (nextPattern) => {
    setForm((prev) => {
      if (initialBatch) {
        return { ...prev, feePattern: nextPattern };
      }
      const prevMult = getFeePatternMeta(prev.feePattern).intervalMonths || 1;
      const nextMult = getFeePatternMeta(nextPattern).intervalMonths || 1;
      const unitMonthly = Math.round((Number(prev.monthlyFee) || 4500) / prevMult);
      return {
        ...prev,
        feePattern: nextPattern,
        monthlyFee: Math.max(1, unitMonthly * nextMult),
      };
    });
  };

  const toggleDay = (day) => {
    setForm((prev) => {
      const exists = prev.daysOfClasses.includes(day);
      const updated = exists
        ? prev.daysOfClasses.filter((d) => d !== day)
        : DAYS_OF_WEEK.filter((d) => d === day || prev.daysOfClasses.includes(d));
      return { ...prev, daysOfClasses: updated };
    });
  };

  const validate = () => {
    const next = {};
    if (!form.batchCode.trim()) {
      next.batchCode = 'Batch ID is required.';
    } else if (
      batchService.isDuplicateBatchCode(form.batchCode, batches, initialBatch?.id || null)
    ) {
      next.batchCode = `Batch ID "${form.batchCode.trim().toUpperCase()}" already exists.`;
    }
    if (!form.name.trim()) {
      next.name = 'Batch name is required.';
    }
    if (!form.classLevel.trim()) {
      next.classLevel = 'Class / course is required.';
    }
    if (form.daysOfClasses.length === 0) {
      next.daysOfClasses = 'Select at least one class day.';
    }
    if (!form.startTime || !form.endTime || form.endTime <= form.startTime) {
      next.time = 'End time must be later than start time.';
    }
    if (!isValidAmount(form.monthlyFee)) {
      next.monthlyFee = 'Fee amount must be greater than ₹0.';
    }
    const cap = Number(form.capacity);
    if (!Number.isFinite(cap) || cap < 1 || cap > 500) {
      next.capacity = 'Seat capacity must be between 1 and 500.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    onSave({
      ...form,
      classLevel: form.classLevel.trim(),
      batchCode: form.batchCode.trim().toUpperCase(),
      monthlyFee: Number(form.monthlyFee),
      capacity: Number(form.capacity) || 30,
    });
    onClose();
  };

  const inputClass = (field) =>
    `w-full h-9 px-3 text-sm rounded-lg border bg-[#fafaf8] focus:bg-white transition-all focus:outline-none focus:ring-3 ${
      errors[field]
        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
        : 'border-[#e2e1dc] focus:border-[#111214] focus:ring-[#111214]/8'
    }`;

  const errorList = Object.values(errors).filter(Boolean);

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {errorList.length > 0 && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-1"
        >
          <p className="font-semibold">
            Please fix {errorList.length} field{errorList.length === 1 ? '' : 's'} before saving:
          </p>
          <ul className="list-disc list-inside space-y-0.5">
            {errorList.slice(0, 4).map((msg) => (
              <li key={msg}>{msg}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Batch ID <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={form.batchCode}
            onChange={(e) => setForm({ ...form, batchCode: e.target.value })}
            placeholder="e.g., BATCH-11C"
            className={`${inputClass('batchCode')} uppercase tabular-nums`}
          />
          {errors.batchCode && <p className="text-[11px] text-red-600 mt-1">{errors.batchCode}</p>}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Batch Name <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="e.g., Batch 11C"
            className={inputClass('name')}
          />
          {errors.name && <p className="text-[11px] text-red-600 mt-1">{errors.name}</p>}
        </div>

        <div>
          <label htmlFor="batch-class-input" className="block text-xs font-medium text-slate-700 mb-1">
            Class / Course <span className="text-red-500">*</span>
          </label>
          <input
            id="batch-class-input"
            type="text"
            maxLength={40}
            value={form.classLevel}
            onChange={(e) => handleClassChange(e.target.value)}
            placeholder="e.g., 9th, 10th, 11th, 12th, JEE"
            className={inputClass('classLevel')}
          />
          {errors.classLevel && (
            <p className="text-[11px] text-red-600 mt-1">{errors.classLevel}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Default Fee Pattern <span className="text-red-500">*</span>
          </label>
          <select
            value={form.feePattern}
            onChange={(e) => handlePatternChange(e.target.value)}
            className={inputClass('feePattern')}
          >
            {FEE_PATTERNS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Fee Amount ({getFeePatternMeta(form.feePattern).label}) (₹){' '}
            <span className="text-red-500">*</span>
          </label>
          <input
            type="number"
            min="1"
            value={form.monthlyFee}
            onChange={(e) => setForm({ ...form, monthlyFee: e.target.value })}
            className={`${inputClass('monthlyFee')} tabular-nums`}
          />
          {errors.monthlyFee && (
            <p className="text-[11px] text-red-600 mt-1">{errors.monthlyFee}</p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Days of Classes <span className="text-red-500">*</span>
          </label>
          <div className="flex flex-wrap gap-1.5">
            {DAYS_OF_WEEK.map((day) => {
              const selected = form.daysOfClasses.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleDay(day)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-all ${
                    selected
                      ? 'bg-[#111214] text-white border-[#111214]'
                      : 'bg-[#fafaf8] text-stone-600 border-[#e2e1dc] hover:bg-white hover:text-[#111214]'
                  }`}
                >
                  {day.slice(0, 3)}
                </button>
              );
            })}
          </div>
          {errors.daysOfClasses && (
            <p className="text-[11px] text-red-600 mt-1">{errors.daysOfClasses}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Start Time <span className="text-red-500">*</span>
          </label>
          <input
            type="time"
            value={form.startTime}
            onChange={(e) => setForm({ ...form, startTime: e.target.value })}
            className={`${inputClass('time')} tabular-nums`}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            End Time <span className="text-red-500">*</span>
          </label>
          <input
            type="time"
            value={form.endTime}
            onChange={(e) => setForm({ ...form, endTime: e.target.value })}
            className={`${inputClass('time')} tabular-nums`}
          />
          {errors.time && <p className="text-[11px] text-red-600 mt-1">{errors.time}</p>}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Stream</label>
          <input
            type="text"
            value={form.stream}
            onChange={(e) => setForm({ ...form, stream: e.target.value })}
            className={inputClass('stream')}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Lead Faculty</label>
          <select
            value={form.leadTeacherId}
            onChange={(e) => setForm({ ...form, leadTeacherId: e.target.value })}
            className={inputClass('leadTeacherId')}
          >
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Classroom</label>
          <input
            type="text"
            value={form.room}
            onChange={(e) => setForm({ ...form, room: e.target.value })}
            className={inputClass('room')}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Seat Capacity</label>
          <input
            type="number"
            min="1"
            max="500"
            value={form.capacity}
            onChange={(e) => setForm({ ...form, capacity: e.target.value })}
            aria-invalid={Boolean(errors.capacity)}
            className={`${inputClass('capacity')} tabular-nums`}
          />
          {errors.capacity && <p className="text-[11px] text-red-600 mt-1">{errors.capacity}</p>}
        </div>
      </div>

      <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit">{initialBatch ? 'Save Batch' : 'Create Batch'}</Button>
      </div>
    </form>
  );
}

export function BatchFormModal({
  isOpen,
  onClose,
  currentTeacher = null,
  batches,
  initialBatch,
  onSave,
}) {
  const teachers = currentTeacher ? [currentTeacher] : [{ id: 'teacher', name: 'Teacher' }];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialBatch ? 'Edit Batch' : 'Create New Batch'}
      subtitle="Configure batch schedule, class days, timings, and monthly fee"
    >
      {isOpen && (
        <BatchFormContent
          key={initialBatch?.id || 'new-batch'}
          teachers={teachers}
          batches={batches}
          initialBatch={initialBatch}
          onClose={onClose}
          onSave={onSave}
        />
      )}
    </Modal>
  );
}
