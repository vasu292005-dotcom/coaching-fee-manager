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
          studentAgeGroup: initialStudent.studentAgeGroup || 'under_18',
          guardianConsent: Boolean(initialStudent.guardianConsent ?? true),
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
          studentAgeGroup: 'under_18',
          guardianConsent: false,
        },
  );
  const [errors, setErrors] = useState({});

  const handleBatchChange = (batchId) => {
    const selected = batches.find((b) => b.id === batchId);
    setForm((prev) => ({
      ...prev,
      batchId,
      classLevel: prev.classLevel.trim() ? prev.classLevel : selected?.classLevel || prev.classLevel,
      monthlyFee: selected?.monthlyFee || prev.monthlyFee,
      feePattern: selected?.feePattern || prev.feePattern,
    }));
  };

  const handleClassChange = (classLevel) => {
    const normalized = classLevel.trim().toLowerCase();
    const matchingBatch = batches.find(
      (b) => String(b.classLevel || '').trim().toLowerCase() === normalized,
    );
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
    if (!form.classLevel.trim()) {
      nextErrors.classLevel = 'Class / course is required.';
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
    if (!form.guardianConsent) {
      nextErrors.guardianConsent =
        form.studentAgeGroup === 'under_18'
          ? 'Verifiable parent/guardian consent is required for minor students.'
          : 'Please confirm student enrollment consent.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    onSave({
      ...form,
      classLevel: form.classLevel.trim(),
      rollNo: form.rollNo.trim().toUpperCase(),
      monthlyFee: Number(form.monthlyFee),
      guardianConsentAt: initialStudent?.guardianConsentAt || new Date().toISOString(),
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
          <label htmlFor="student-class-input" className="block text-xs font-medium text-slate-700 mb-1">
            Class / Course <span className="text-red-500">*</span>
          </label>
          <input
            id="student-class-input"
            type="text"
            maxLength={40}
            value={form.classLevel}
            onChange={(e) => handleClassChange(e.target.value)}
            placeholder="e.g., 8th, 10th, 11th, 12th, JEE"
            className={inputClass('classLevel')}
          />
          {errors.classLevel && (
            <p className="text-[11px] text-red-600 mt-1">{errors.classLevel}</p>
          )}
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
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer transition-all ${
                  form.classDays === preset
                    ? 'bg-[#111214] text-white border-[#111214]'
                    : 'bg-[#fafaf8] text-stone-600 border-[#e2e1dc] hover:bg-white hover:text-[#111214]'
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
                      ? 'bg-[#111214] text-white border-[#111214]'
                      : 'bg-[#fafaf8] text-stone-700 border-[#e2e1dc] hover:bg-white hover:border-[#cfcec7]'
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
          <label className="block text-xs font-medium text-stone-700 mb-1">Status</label>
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
                      ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                      : 'bg-stone-200 border-stone-500 text-[#111214]'
                    : 'bg-white border-[#e2e1dc] text-stone-700 hover:bg-[#fafaf8]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Data Minimization & Minor Age / Guardian Consent */}
        <div className="sm:col-span-2 p-3.5 rounded-xl bg-[#fafaf8] border border-[#e6e5e0] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[#111214]">
                Student Age &amp; Minor Consent Check
              </p>
              <p className="text-[11px] text-stone-600">
                Data minimization active: student personal phones, addresses &amp; IDs are not collected.
              </p>
            </div>
            <select
              aria-label="Student age bracket"
              value={form.studentAgeGroup}
              onChange={(e) => setForm({ ...form, studentAgeGroup: e.target.value })}
              className="h-8 px-2.5 text-xs rounded-lg border border-[#e2e1dc] bg-white text-[#111214] focus:outline-none focus:ring-2 focus:ring-[#111214]/15"
            >
              <option value="under_18">Under 18 (Minor)</option>
              <option value="18_plus">18 or older</option>
            </select>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-stone-700 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(form.guardianConsent)}
              onChange={(e) => setForm({ ...form, guardianConsent: e.target.checked })}
              className="mt-0.5 h-4 w-4 rounded border-stone-400 text-[#111214] focus:ring-2 focus:ring-[#111214] shrink-0"
            />
            <span className="leading-relaxed">
              {form.studentAgeGroup === 'under_18'
                ? 'I confirm verifiable parent / legal guardian consent has been obtained from the guardian named above for storing this minor student’s fee & batch records.'
                : 'I confirm consent has been obtained to store this student’s coaching enrollment and fee records.'}{' '}
              <span className="text-rose-700 font-semibold">*</span>
            </span>
          </label>
          {errors.guardianConsent && (
            <p className="text-[11px] text-rose-700 font-medium">{errors.guardianConsent}</p>
          )}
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
      subtitle="Enter student class or course, parent contact details, and fee plan"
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
