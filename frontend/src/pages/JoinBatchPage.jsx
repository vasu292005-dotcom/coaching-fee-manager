import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Clock,
  MapPin,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AppLogo } from '../components/common/AppLogo';
import { Button } from '../components/common/Button';
import { batchService, formatTime12h } from '../services/batchService';
import { formatINR } from '../utils/currency';
import { getFeePatternMeta } from '../utils/feeCalculator';
import { isValidPhone } from '../utils/validators';

/**
 * Isolated public student self-registration page (`/join/:token`).
 * Students can ONLY view this batch's summary and submit their own enrollment form —
 * no login prompt, no sidebar, no access to dashboards, payments, or other students.
 */
export function JoinBatchPage() {
  const { token } = useParams();

  const [batch, setBatch] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [form, setForm] = useState(() => ({
    fullName: '',
    classLevel: '',
    parentName: '',
    parentPhone: '',
    joiningDate: new Date().toISOString().slice(0, 10),
    guardianConsent: false,
    website: '', // hidden honeypot
  }));
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');

    batchService
      .fetchPublicBatchInvite(token)
      .then((data) => {
        if (!active) return;
        setBatch(data);
        setForm((prev) => ({
          ...prev,
          classLevel: prev.classLevel || data.class_level || '',
        }));
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(
          err?.message || 'This registration link is invalid or has been disabled by the teacher.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const validate = () => {
    const next = {};
    if (form.fullName.trim().length < 2) {
      next.fullName = 'Please enter your full name.';
    }
    if (!form.classLevel.trim()) {
      next.classLevel = 'Please enter your class (e.g. 9th, 10th, 11th, B.Sc).';
    }
    if (form.parentName.trim().length < 2) {
      next.parentName = 'Please enter parent or guardian name.';
    }
    if (!isValidPhone(form.parentPhone)) {
      next.parentPhone = 'Enter a valid 10-digit WhatsApp mobile number.';
    }
    if (!form.guardianConsent) {
      next.guardianConsent = 'Parent or guardian consent is required to register.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate() || submitting || batch?.is_full) return;

    setSubmitting(true);
    setErrors((prev) => ({ ...prev, submit: '' }));
    try {
      const result = await batchService.registerViaBatchInvite(token, form);
      setConfirmation(result);
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        submit: err?.message || 'Could not complete registration. Please check your details.',
      }));
    } finally {
      setSubmitting(false);
    }
  };

  const feeMeta = getFeePatternMeta(batch?.fee_pattern || 'monthly');
  const timeRange = batch
    ? `${formatTime12h(batch.start_time)} – ${formatTime12h(batch.end_time)}`
    : '';

  return (
    <div className="min-h-screen bg-[#f7f7f5] text-[#111214] py-8 px-4 sm:px-6 flex flex-col items-center">
      <div className="w-full max-w-lg space-y-5">
        <div className="flex items-center justify-center gap-2.5">
          <AppLogo size="sm" />
          <div className="text-left">
            <p className="text-sm font-bold font-display text-[#111214] leading-tight">
              {batch?.centre_name || 'Coaching Fee Manager'}
            </p>
            <p className="text-[11px] text-stone-500">Student Batch Registration</p>
          </div>
        </div>

        {loading && (
          <div className="rounded-2xl bg-white border border-[#e6e5e0] p-8 text-center shadow-xs space-y-2">
            <div className="w-6 h-6 mx-auto border-2 border-[#111214] border-t-transparent rounded-full animate-spin" />
            <p className="text-xs text-stone-600">Loading batch details...</p>
          </div>
        )}

        {!loading && loadError && (
          <div className="rounded-2xl bg-white border border-rose-200 p-6 shadow-xs space-y-3 text-center">
            <div className="w-11 h-11 mx-auto rounded-full bg-rose-50 flex items-center justify-center text-rose-700">
              <AlertCircle className="w-5 h-5" aria-hidden="true" />
            </div>
            <h1 className="text-base font-bold font-display text-[#111214]">
              Link unavailable
            </h1>
            <p className="text-xs text-stone-600 leading-relaxed">{loadError}</p>
            <p className="text-[11px] text-stone-500">
              Please ask your teacher to share a fresh batch invite link.
            </p>
          </div>
        )}

        {!loading && !loadError && confirmation && (
          <div className="rounded-2xl bg-white border border-emerald-200 p-6 sm:p-7 shadow-xs space-y-4 text-center">
            <div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 flex items-center justify-center text-emerald-700">
              <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h1 className="text-lg font-bold font-display text-[#111214]">
                You&apos;re added to {confirmation.batch_name}!
              </h1>
              <p className="text-xs text-stone-600 leading-relaxed">{confirmation.message}</p>
            </div>

            <dl className="rounded-xl bg-[#fafaf8] border border-[#e6e5e0] p-4 text-left text-xs space-y-2">
              <div className="flex justify-between gap-2">
                <dt className="text-stone-500">Student Code</dt>
                <dd className="font-mono font-semibold text-[#111214]">{confirmation.student_code}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-stone-500">Student Name</dt>
                <dd className="font-medium text-[#111214]">{confirmation.full_name}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-stone-500">Batch</dt>
                <dd className="font-medium text-[#111214]">
                  {confirmation.batch_name} ({confirmation.class_level})
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-stone-500">Fee Plan</dt>
                <dd className="font-semibold text-emerald-800 tabular-nums">
                  {formatINR(confirmation.monthly_fee)}
                  {getFeePatternMeta(confirmation.fee_pattern).shortSuffix}
                </dd>
              </div>
            </dl>

            <p className="text-[11px] text-stone-500">
              Save your student code for reference. You may safely close this page now.
            </p>
          </div>
        )}

        {!loading && !loadError && batch && !confirmation && (
          <div className="rounded-2xl bg-white border border-[#e6e5e0] shadow-xs overflow-hidden">
            <div className="p-5 sm:p-6 bg-[#111214] text-white space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="inline-block px-2 py-0.5 rounded-md bg-white/15 text-[11px] font-medium">
                    Class {batch.class_level}
                  </span>
                  <h1 className="text-xl font-bold font-display mt-2 truncate">
                    {batch.batch_name}
                  </h1>
                  <p className="text-xs text-stone-300">{batch.stream}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-lg font-bold tabular-nums">{formatINR(batch.monthly_fee)}</p>
                  <p className="text-[11px] text-stone-300">{feeMeta.label}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-white/15 text-[11px] text-stone-200">
                <p className="flex items-center gap-1.5">
                  <CalendarClock className="w-3.5 h-3.5 text-stone-400 shrink-0" aria-hidden="true" />
                  <span>{(batch.days_of_classes || []).join(', ') || 'Schedule TBD'}</span>
                </p>
                <p className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-stone-400 shrink-0" aria-hidden="true" />
                  <span>{timeRange}</span>
                </p>
                <p className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0" aria-hidden="true" />
                  <span>{batch.room}</span>
                </p>
                <p className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-stone-400 shrink-0" aria-hidden="true" />
                  <span>
                    {batch.is_full
                      ? 'Batch is currently full'
                      : `${batch.seats_remaining} seat(s) open`}
                  </span>
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4" noValidate>
              <div className="flex items-center gap-2 text-xs text-stone-600">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                <span>Fill in your details below to join this batch. No account needed.</span>
              </div>

              {batch.is_full && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900"
                >
                  This batch has reached capacity ({batch.capacity} students). Please contact your
                  teacher.
                </div>
              )}

              {errors.submit && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800"
                >
                  {errors.submit}
                </div>
              )}

              {/* Hidden spam trap field */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="join-website">Website</label>
                <input
                  id="join-website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={form.website}
                  onChange={(e) => setForm((p) => ({ ...p, website: e.target.value }))}
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="join-full-name" className="text-xs font-semibold text-[#111214]">
                  Student Full Name *
                </label>
                <input
                  id="join-full-name"
                  type="text"
                  required
                  value={form.fullName}
                  onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                  placeholder="Enter student name"
                  className={`w-full h-10 px-3 rounded-xl border text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#111214] ${
                    errors.fullName ? 'border-rose-400' : 'border-[#e2e1dc]'
                  }`}
                />
                {errors.fullName && <p className="text-[11px] text-rose-700">{errors.fullName}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="join-class-level" className="text-xs font-semibold text-[#111214]">
                    Class / Level *
                  </label>
                  <input
                    id="join-class-level"
                    type="text"
                    required
                    value={form.classLevel}
                    onChange={(e) => setForm((p) => ({ ...p, classLevel: e.target.value }))}
                    placeholder="e.g. 10th, 12th, B.Sc"
                    className={`w-full h-10 px-3 rounded-xl border text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#111214] ${
                      errors.classLevel ? 'border-rose-400' : 'border-[#e2e1dc]'
                    }`}
                  />
                  {errors.classLevel && (
                    <p className="text-[11px] text-rose-700">{errors.classLevel}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label htmlFor="join-date" className="text-xs font-semibold text-[#111214]">
                    Joining Date
                  </label>
                  <input
                    id="join-date"
                    type="date"
                    value={form.joiningDate}
                    onChange={(e) => setForm((p) => ({ ...p, joiningDate: e.target.value }))}
                    className="w-full h-10 px-3 rounded-xl border border-[#e2e1dc] text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#111214]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="join-parent-name" className="text-xs font-semibold text-[#111214]">
                  Parent / Guardian Name *
                </label>
                <input
                  id="join-parent-name"
                  type="text"
                  required
                  value={form.parentName}
                  onChange={(e) => setForm((p) => ({ ...p, parentName: e.target.value }))}
                  placeholder="Enter guardian name"
                  className={`w-full h-10 px-3 rounded-xl border text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#111214] ${
                    errors.parentName ? 'border-rose-400' : 'border-[#e2e1dc]'
                  }`}
                />
                {errors.parentName && (
                  <p className="text-[11px] text-rose-700">{errors.parentName}</p>
                )}
              </div>

              <div className="space-y-1">
                <label htmlFor="join-parent-phone" className="text-xs font-semibold text-[#111214]">
                  Parent / Guardian WhatsApp Number *
                </label>
                <input
                  id="join-parent-phone"
                  type="tel"
                  required
                  value={form.parentPhone}
                  onChange={(e) => setForm((p) => ({ ...p, parentPhone: e.target.value }))}
                  placeholder="10-digit mobile number"
                  className={`w-full h-10 px-3 rounded-xl border text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#111214] ${
                    errors.parentPhone ? 'border-rose-400' : 'border-[#e2e1dc]'
                  }`}
                />
                <p className="text-[11px] text-stone-500">
                  Used strictly for fee reminders from your teacher.
                </p>
                {errors.parentPhone && (
                  <p className="text-[11px] text-rose-700">{errors.parentPhone}</p>
                )}
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#fafaf8] border border-[#e6e5e0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.guardianConsent}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, guardianConsent: e.target.checked }))
                  }
                  className="mt-0.5 rounded border-stone-300 text-[#111214] focus:ring-[#111214]"
                />
                <span className="text-xs text-stone-700 leading-relaxed">
                  I confirm that parent/guardian permission has been given to share these details for
                  enrollment and fee reminders in <strong>{batch.batch_name}</strong>.
                </span>
              </label>
              {errors.guardianConsent && (
                <p className="text-[11px] text-rose-700 -mt-2">{errors.guardianConsent}</p>
              )}

              <Button
                type="submit"
                disabled={submitting || batch.is_full}
                className="w-full h-11 text-sm"
              >
                {submitting ? 'Adding you to batch...' : `Join ${batch.batch_name}`}
              </Button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
