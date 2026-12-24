import { useState } from 'react';
import { studentService } from '../../services/studentService';
import { formatINR } from '../../utils/currency';
import { FEE_PATTERNS, getFeePatternMeta } from '../../utils/feeCalculator';
import { isValidAmount, isValidPhone } from '../../utils/validators';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';

const CLASS_DAY_PRESETS = [
  'Mon, Wed, Fri',
  'Tue, Thu, Sat',
  'Mon, Wed, Fri, Sat',
  'Wed, Fri, Sun',
  'Mon–Sat',
];

function StudentFormContent({ batches, students, initialStudent, onClose, onSave }) {
  const firstBatch = batches[0];
  const defaultClass = initialStudent?.classLevel || firstBatch?.classLevel || '11th';

  const [form, setForm] = useState(() =>
    initialStudent
      ? {
          rollNo: initialStudent.rollNo,
          name: initialStudent.name,
          classLevel: initialStudent.classLevel,
          batchId: initialStudent.batchId,
          classDays: initialStudent.classDays || 'Mon, Wed, Fri',
          guardianName: initialStudent.guardianName,
          guardianPhone: initialStudent.guardianPhone,
          monthlyFee: initialStudent.monthlyFee,
          feePattern: initialStudent.feePattern || 'monthly',
          joinedDate: initialStudent.joinedDate,
          status: initialStudent.status || 'active',
        }
      : {
          rollNo: studentService.suggestNextStudentId(defaultClass, students),
          name: '',
          classLevel: defaultClass,
          batchId: firstBatch?.id || '',
          classDays: 'Mon, Wed, Fri, Sat',
          guardianName: '',
          guardianPhone: '',
          monthlyFee: firstBatch?.monthlyFee || 4500,
          feePattern: firstBatch?.feePattern || 'monthly',
          joinedDate: '2026-12-12',
          status: 'active',
        },
  );
  const [errors, setErrors] = useState({});

  const handleBatchChange = (batchId) => {
    const selected = batches.find((b) => b.id === batchId);
    setForm((prev) => ({
      ...prev,
      batchId,
      classLevel: selected?.classLevel || prev.classLevel,
      monthlyFee: selected?.monthlyFee || prev.monthlyFee,
      feePattern: selected?.feePattern || prev.feePattern,
    }));
  };

  const handleClassChange = (classLevel) => {
    const matchingBatch = batches.find((b) => b.classLevel === classLevel);
    setForm((prev) => ({
      ...prev,
      classLevel,
      batchId: matchingBatch?.id || prev.batchId,
      monthlyFee: matchingBatch?.monthlyFee || prev.monthlyFee,
      feePattern: matchingBatch?.feePattern || prev.feePattern,
      rollNo: initialStudent
        ? prev.rollNo
        : studentService.suggestNextStudentId(classLevel, students),
    }));
  };

  const handleFeePatternChange = (nextPattern) => {
    setForm((prev) => {
      const prevMult = getFeePatternMeta(prev.feePattern).intervalMonths || 1;
      const nextMult = getFeePatternMeta(nextPattern).intervalMonths || 1;
      const unitMonthly = Math.round((Number(prev.monthlyFee) || 4500) / prevMult);
      return {
        ...prev,
        feePattern: nextPattern,
        monthlyFee: initialStudent ? prev.monthlyFee : Math.max(1, unitMonthly * nextMult),
      };
    });
  };

  const validate = () => {
    const nextErrors = {};

    if (!form.rollNo.trim()) {
      nextErrors.rollNo = 'Student ID is required.';
    } else if (
      studentService.isDuplicateStudentId(form.rollNo, students, initialStudent?.id || null)
    ) {
      nextErrors.rollNo = `Student ID "${form.rollNo.trim().toUpperCase()}" already exists.`;
    }

    if (!form.name.trim()) {
      nextErrors.name = 'Full name is required.';
    }
    if (!form.batchId) {
      nextErrors.batchId = 'Please select a batch.';
    }
    if (!form.classDays.trim()) {
      nextErrors.classDays = 'Class days are required.';
    }
    if (!form.guardianName.trim()) {
      nextErrors.guardianName = 'Parent name is required.';
    }
    if (!isValidPhone(form.guardianPhone)) {
      nextErrors.guardianPhone = 'Enter a valid 10-digit Indian mobile number (e.g., 9811045210).';
    }
    if (!isValidAmount(form.monthlyFee)) {
      nextErrors.monthlyFee = 'Monthly fee must be greater than ₹0.';
    }
    if (!form.joinedDate) {
      nextErrors.joinedDate = 'Joining date is required.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    onSave({
      ...form,
      rollNo: form.rollNo.trim().toUpperCase(),
      monthlyFee: Number(form.monthlyFee),
    });
    onClose();
  };

  const inputClass = (field) =>
    `w-full h-9 px-3 text-sm rounded-lg border bg-white transition-all focus:outline-none focus:ring-3 ${
      errors[field]
        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
        : 'border-slate-200/90 focus:border-indigo-500 focus:ring-indigo-500/12'
    }`;

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Student ID <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={form.rollNo}
            onChange={(e) => setForm({ ...form, rollNo: e.target.value })}
            placeholder="e.g., ASA-11-008"
            className={`${inputClass('rollNo')} uppercase tabular-nums`}
          />
          {errors.rollNo && <p className="text-[11px] text-red-600 mt-1">{errors.rollNo}</p>}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Full Name <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="e.g., Riya Sharma"
            className={inputClass('name')}
          />
          {errors.name && <p className="text-[11px] text-red-600 mt-1">{errors.name}</p>}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Class</label>
          <select
            value={form.classLevel}
            onChange={(e) => handleClassChange(e.target.value)}
            className={inputClass('classLevel')}
          >
            <option value="11th">Class 11th</option>
            <option value="12th">Class 12th</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Batch</label>
          <select
            value={form.batchId}
            onChange={(e) => handleBatchChange(e.target.value)}
            className={inputClass('batchId')}
          >
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.classLevel})
              </option>
            ))}
          </select>
          {errors.batchId && <p className="text-[11px] text-red-600 mt-1">{errors.batchId}</p>}
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Class Days <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={form.classDays}
            onChange={(e) => setForm({ ...form, classDays: e.target.value })}
            placeholder="e.g., Mon, Wed, Fri"
            className={inputClass('classDays')}
          />
          <div className="flex flex-wrap gap-1.5 mt-2">
            {CLASS_DAY_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setForm({ ...form, classDays: preset })}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium border cursor-pointer transition-all ${
                  form.classDays === preset
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
          {errors.classDays && <p className="text-[11px] text-red-600 mt-1">{errors.classDays}</p>}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Parent Name <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={form.guardianName}
            onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
            placeholder="Father / Mother / Guardian"
            className={inputClass('guardianName')}
          />
          {errors.guardianName && (
            <p className="text-[11px] text-red-600 mt-1">{errors.guardianName}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Parent Phone Number <span className="text-red-500">*</span>
          </label>
          <input
            type="tel"
            value={form.guardianPhone}
            onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })}
            placeholder="+91 98110 45210"
            className={`${inputClass('guardianPhone')} tabular-nums`}
          />
          {errors.guardianPhone && (
            <p className="text-[11px] text-red-600 mt-1">{errors.guardianPhone}</p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Fee Pattern / Billing Cycle <span className="text-red-500">*</span>
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {FEE_PATTERNS.map((pattern) => {
              const selected = form.feePattern === pattern.value;
              return (
                <button
                  key={pattern.value}
                  type="button"
                  onClick={() => handleFeePatternChange(pattern.value)}
                  className={`h-9 px-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-all ${
                    selected
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                  }`}
                >
                  {pattern.label}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-500 mt-1.5">
            Bills{' '}
            <strong className="text-slate-700">
              {formatINR(Number(form.monthlyFee) || 0)}
              {getFeePatternMeta(form.feePattern).shortSuffix}
            </strong>{' '}
            every {getFeePatternMeta(form.feePattern).intervalMonths} month(s) starting from joining
            date.
          </p>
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

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Joining Date <span className="text-red-500">*</span>
          </label>
          <input
            type="date"
            value={form.joinedDate}
            onChange={(e) => setForm({ ...form, joinedDate: e.target.value })}
            className={`${inputClass('joinedDate')} tabular-nums`}
          />
          {errors.joinedDate && (
            <p className="text-[11px] text-red-600 mt-1">{errors.joinedDate}</p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setForm({ ...form, status: opt.value })}
                className={`h-9 rounded-lg border text-sm font-medium cursor-pointer transition-colors ${
                  form.status === opt.value
                    ? opt.value === 'active'
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                      : 'bg-slate-200 border-slate-400 text-slate-900'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit">{initialStudent ? 'Save Changes' : 'Add Student'}</Button>
      </div>
    </form>
  );
}

export function StudentFormModal({
  isOpen,
  onClose,
  batches,
  students,
  initialStudent,
  onSave,
}) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialStudent ? 'Edit Student' : 'Add New Student'}
      subtitle="Enter Class 11th or 12th student details, parent contact, and fee plan"
    >
      {isOpen && (
        <StudentFormContent
          key={initialStudent?.id || 'new-student'}
          batches={batches}
          students={students}
          initialStudent={initialStudent}
          onClose={onClose}
          onSave={onSave}
        />
      )}
    </Modal>
  );
}
