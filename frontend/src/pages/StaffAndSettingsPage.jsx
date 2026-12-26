import { Bug, Download, Mail, RotateCcw, Save, ShieldCheck, Sliders, Trash2, User } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card, CardHeader } from '../components/common/Card';
import { Modal } from '../components/common/Modal';
import { SystemHealthCard } from '../components/common/SystemHealthCard';
import { PageHeader } from '../components/layout/PageHeader';
import { ProfilePictureEditor } from '../components/settings/ProfilePictureEditor';
import { env } from '../config/env';
import { FEATURE_FLAG_DEFINITIONS } from '../config/featureFlags';
import { THIRD_PARTY_SDKS_AUDIT, triggerCookiePreferences } from '../data/legalPolicies';
import { useAuth } from '../hooks/useAuth';
import { useCoachingData } from '../hooks/useCoachingData';
import { useFeatureFlags } from '../hooks/useFeatureFlags';
import { useToast } from '../hooks/useToast';
import { errorTracker } from '../services/errorTracker';
import { toMailtoHref } from '../utils/validators';

export function StaffAndSettingsPage() {
  const { user, updateProfileName, deleteAccountData } = useAuth();
  const {
    settings,
    batches,
    students,
    payments,
    schedules,
    updateSettings,
    resetDemoData,
  } = useCoachingData();
  const { addToast } = useToast();
  const { flags, setFlag, resetAll } = useFeatureFlags();
  const navigate = useNavigate();
  const location = useLocation();

  const [displayNameDraft, setDisplayNameDraft] = useState(null);
  const [profileError, setProfileError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [centreFormDraft, setCentreFormDraft] = useState(null);
  const [settingsErrors, setSettingsErrors] = useState({});
  const [errorLogs, setErrorLogs] = useState(() => errorTracker.getRecentErrors());
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletingWorkspace, setDeletingWorkspace] = useState(false);

  const displayName = displayNameDraft !== null ? displayNameDraft : user?.name || '';
  const centreForm = centreFormDraft !== null ? centreFormDraft : settings;
  const setDisplayName = (val) => setDisplayNameDraft(val);
  const setCentreForm = (val) => setCentreFormDraft(val);

  useEffect(() => {
    if (location.hash === '#profile') {
      document.getElementById('profile')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [location.hash]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const cleaned = displayName.trim();
    if (cleaned.length < 2) {
      setProfileError('Display name must be at least 2 characters long.');
      return;
    }
    setProfileError('');
    setSavingProfile(true);
    try {
      await updateProfileName(cleaned);
      setDisplayNameDraft(null);
      addToast({
        type: 'success',
        title: 'Teacher profile updated',
        message: 'Your display name has been saved.',
      });
    } catch (err) {
      const msg = err?.message || 'Enter a valid display name.';
      setProfileError(msg);
      addToast({
        type: 'error',
        title: 'Unable to update profile',
        message: msg,
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveSettings = (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!String(centreForm.centreName || '').trim()) {
      nextErrors.centreName = 'Institute / Classes name is required.';
    }
    const cleanUpi = String(centreForm.upiId || '').trim();
    if (cleanUpi && !/^[a-zA-Z0-9._-]+@[a-zA-Z0-9]+$/.test(cleanUpi)) {
      nextErrors.upiId = 'Enter a valid UPI ID format (e.g., academy@okaxis).';
    }
    const dueDay = Number(centreForm.monthlyDueDay);
    if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 28) {
      nextErrors.monthlyDueDay = 'Monthly due day must be a whole number between 1 and 28.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setSettingsErrors(nextErrors);
      addToast({
        type: 'error',
        title: 'Check settings fields',
        message: Object.values(nextErrors)[0],
      });
      return;
    }

    setSettingsErrors({});
    updateSettings({
      ...centreForm,
      centreName: centreForm.centreName.trim(),
      upiId: cleanUpi,
      monthlyDueDay: dueDay,
      lateFeePerDay: Number(centreForm.lateFeePerDay) || 0,
    });
    setCentreFormDraft(null);
    addToast({
      type: 'success',
      title: 'Settings saved',
      message: 'Your fee and WhatsApp reminder preferences are updated.',
    });
  };

  const handleExportWorkspaceJson = () => {
    const exportPayload = {
      exportedAt: new Date().toISOString(),
      teacher: { id: user?.id, email: user?.email, name: user?.name },
      settings,
      batches,
      students,
      payments,
      schedules,
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `coaching-workspace-export-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    addToast({
      type: 'success',
      title: 'Data exported',
      message: 'Your workspace records have been downloaded as JSON.',
    });
  };

  const handleDeleteWorkspace = async () => {
    setDeletingWorkspace(true);
    try {
      await deleteAccountData();
      setDeleteModalOpen(false);
      addToast({
        type: 'info',
        title: 'Workspace data deleted',
        message: 'All teacher workspace records and local data have been erased.',
      });
      navigate('/login');
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Unable to delete workspace data',
        message: err?.message || 'Please try again.',
      });
    } finally {
      setDeletingWorkspace(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Teacher Settings"
        description="Manage your teacher profile, centre details, fee rules, and privacy & data deletion controls."
        actions={
          env.useMockData && (
            <Button
              variant="secondary"
              onClick={() => {
                resetDemoData();
                addToast({ type: 'info', title: 'Workspace data reset to defaults' });
              }}
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Reset Workspace Data
            </Button>
          )
        }
      />

      {/* Teacher Profile & Picture */}
      <div id="profile" className="scroll-mt-20">
        <Card>
          <CardHeader
            title="Teacher Profile"
            subtitle="Manage your profile picture, display name, and verified account details."
            action={<Badge variant="teacher" />}
          />
          <ProfilePictureEditor />
          <form onSubmit={handleSaveProfile} noValidate className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
          <div>
            <label htmlFor="settings-display-name" className="block text-xs font-medium text-stone-700 mb-1">
              Full Name <span className="text-rose-600">*</span>
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                id="settings-display-name"
                type="text"
                required
                minLength={2}
                aria-invalid={Boolean(profileError)}
                value={displayName}
                onChange={(e) => {
                  setDisplayName(e.target.value);
                  if (profileError) setProfileError('');
                }}
                className={`w-full h-9 pl-9 pr-3 text-sm rounded-lg border bg-[#fafaf8] focus:bg-white transition-all focus:outline-none focus:ring-3 ${
                  profileError
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                    : 'border-[#e2e1dc] focus:ring-[#111214]/8 focus:border-[#111214]'
                }`}
              />
            </div>
            {profileError && (
              <p role="alert" className="text-[11px] text-rose-600 mt-1">
                {profileError}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="settings-email" className="block text-xs font-medium text-stone-700 mb-1">
              Verified Email (Read-only)
            </label>
            <input
              id="settings-email"
              type="email"
              readOnly
              value={user?.email || ''}
              className="w-full h-9 px-3 text-sm rounded-lg border border-[#e6e5e0] bg-[#f4f4f1] text-stone-700"
            />
            {user?.email && (
              <a
                href={toMailtoHref(user.email)}
                className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 hover:underline"
              >
                <Mail className="w-3 h-3" aria-hidden="true" />
                Open in mail app ({user.email})
              </a>
            )}
          </div>

          <div className="sm:col-span-2 flex justify-end">
            <Button type="submit" disabled={savingProfile}>
              <Save className="w-4 h-4" aria-hidden="true" />
              {savingProfile ? 'Saving Profile...' : 'Save Profile'}
            </Button>
          </div>
        </form>
        </Card>
      </div>

      {/* Centre & Fee Rules */}
      <Card>
        <CardHeader
          title="Coaching Centre & Fee Rules"
          subtitle="Used on receipts, WhatsApp reminders, and overdue calculations for your batches"
        />
        <form onSubmit={handleSaveSettings} noValidate className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="settings-centre-name" className="block text-xs font-medium text-stone-700 mb-1">
                Institute / Classes Name <span className="text-rose-600">*</span>
              </label>
              <input
                id="settings-centre-name"
                type="text"
                aria-invalid={Boolean(settingsErrors.centreName)}
                value={centreForm.centreName}
                onChange={(e) => {
                  setCentreForm({ ...centreForm, centreName: e.target.value });
                  setSettingsErrors((prev) => ({ ...prev, centreName: undefined }));
                }}
                className={`w-full h-9 px-3 text-sm rounded-lg border bg-[#fafaf8] focus:bg-white transition-all focus:outline-none focus:ring-3 ${
                  settingsErrors.centreName
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                    : 'border-[#e2e1dc] focus:ring-[#111214]/8 focus:border-[#111214]'
                }`}
              />
              {settingsErrors.centreName && (
                <p role="alert" className="text-[11px] text-rose-600 mt-1">
                  {settingsErrors.centreName}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="settings-upi-id" className="block text-xs font-medium text-stone-700 mb-1">
                Official UPI ID (for Fee Reminders)
              </label>
              <input
                id="settings-upi-id"
                type="text"
                aria-invalid={Boolean(settingsErrors.upiId)}
                value={centreForm.upiId}
                onChange={(e) => {
                  setCentreForm({ ...centreForm, upiId: e.target.value });
                  setSettingsErrors((prev) => ({ ...prev, upiId: undefined }));
                }}
                className={`w-full h-9 px-3 text-sm rounded-lg border bg-[#fafaf8] focus:bg-white transition-all focus:outline-none focus:ring-3 ${
                  settingsErrors.upiId
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                    : 'border-[#e2e1dc] focus:ring-[#111214]/8 focus:border-[#111214]'
                }`}
              />
              {settingsErrors.upiId && (
                <p role="alert" className="text-[11px] text-rose-600 mt-1">
                  {settingsErrors.upiId}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="settings-due-day" className="block text-xs font-medium text-stone-700 mb-1">
                Monthly Due Day (1–28) <span className="text-rose-600">*</span>
              </label>
              <input
                id="settings-due-day"
                type="number"
                min="1"
                max="28"
                aria-invalid={Boolean(settingsErrors.monthlyDueDay)}
                value={centreForm.monthlyDueDay}
                onChange={(e) => {
                  setCentreForm({ ...centreForm, monthlyDueDay: e.target.value });
                  setSettingsErrors((prev) => ({ ...prev, monthlyDueDay: undefined }));
                }}
                className={`w-full h-9 px-3 text-sm rounded-lg border bg-[#fafaf8] focus:bg-white tabular-nums transition-all focus:outline-none focus:ring-3 ${
                  settingsErrors.monthlyDueDay
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                    : 'border-[#e2e1dc] focus:ring-[#111214]/8 focus:border-[#111214]'
                }`}
              />
              {settingsErrors.monthlyDueDay && (
                <p role="alert" className="text-[11px] text-rose-600 mt-1">
                  {settingsErrors.monthlyDueDay}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="settings-session" className="block text-xs font-medium text-stone-700 mb-1">
                Academic Session
              </label>
              <input
                id="settings-session"
                type="text"
                value={centreForm.academicSession}
                onChange={(e) => setCentreForm({ ...centreForm, academicSession: e.target.value })}
                className="w-full h-9 px-3 text-sm rounded-lg border border-[#e2e1dc] bg-[#fafaf8] focus:bg-white transition-all focus:outline-none focus:ring-3 focus:ring-[#111214]/8 focus:border-[#111214]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="settings-wa-template" className="block text-xs font-medium text-stone-700 mb-1">
                WhatsApp Reminder Template
              </label>
              <textarea
                id="settings-wa-template"
                rows={3}
                value={centreForm.whatsappReminderTemplate}
                onChange={(e) =>
                  setCentreForm({ ...centreForm, whatsappReminderTemplate: e.target.value })
                }
                className="w-full p-3 text-sm rounded-lg border border-[#e2e1dc] bg-[#fafaf8] focus:bg-white transition-all focus:outline-none focus:ring-3 focus:ring-[#111214]/8 focus:border-[#111214]"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit">
              <Save className="w-4 h-4" aria-hidden="true" />
              Save Settings
            </Button>
          </div>
        </form>
      </Card>

      {/* System Health & Connection Pool */}
      <SystemHealthCard />

      {/* Feature Flags */}
      <Card>
        <CardHeader
          title="Feature Flags"
          subtitle="Toggle staged capabilities locally without redeploying (env defaults via VITE_FLAG_*)"
          icon={Sliders}
          action={
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                resetAll();
                addToast({
                  type: 'info',
                  title: 'Feature flags reset',
                  message: 'Restored default feature flag values for this environment.',
                });
              }}
            >
              Reset Defaults
            </Button>
          }
        />
        <div className="divide-y divide-[#ecebe6]">
          {FEATURE_FLAG_DEFINITIONS.map((def) => {
            const enabled = Boolean(flags[def.key]);
            return (
              <div key={def.key} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#111214]">{def.label}</p>
                  <p className="text-[11px] text-stone-500 mt-0.5 leading-relaxed">{def.description}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={def.label}
                  onClick={() => {
                    setFlag(def.key, !enabled);
                    addToast({
                      type: 'info',
                      title: `${def.label} ${!enabled ? 'enabled' : 'disabled'}`,
                    });
                  }}
                  className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111214] ${
                    enabled ? 'bg-emerald-600' : 'bg-stone-300'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                      enabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Client Error Tracking Diagnostics */}
      {flags.errorTelemetry && (
        <Card>
          <CardHeader
            title="Error Tracking & Telemetry"
            subtitle="PII-redacted client crash & 5xx API error buffer (last 25 captured events)"
            icon={Bug}
            action={
              errorLogs.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    errorTracker.clearErrors();
                    setErrorLogs([]);
                    addToast({ type: 'info', title: 'Diagnostics log cleared' });
                  }}
                >
                  Clear Log
                </Button>
              )
            }
          />
          {errorLogs.length === 0 ? (
            <p className="text-xs text-stone-500 py-2">
              No runtime crashes or 5xx API errors captured in this browser session.
            </p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {errorLogs.slice(0, 8).map((entry) => (
                <div
                  key={entry.id}
                  className="p-2.5 rounded-xl bg-rose-50/70 border border-rose-200 text-xs flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-rose-900 truncate">
                      {entry.name}: {entry.message}
                    </p>
                    <p className="text-[11px] font-mono text-rose-700 mt-0.5 truncate">
                      {entry.source} · {entry.route || '/'}
                    </p>
                  </div>
                  <span className="text-[10px] font-mono text-rose-700 shrink-0">
                    {entry.timestamp.slice(11, 19)}Z
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Privacy, Third-Party SDK Audit & Data Deletion */}
      <Card>
        <CardHeader
          title="Privacy, Third-Party SDKs & Data Deletion"
          subtitle="Export your records, manage cookie consent, inspect integrated SDKs, or erase all workspace data"
          icon={ShieldCheck}
        />

        <div className="space-y-5">
          <div className="flex flex-wrap gap-2.5 text-xs">
            <Link
              to="/privacy-policy"
              className="inline-flex items-center h-8 px-3 rounded-lg bg-[#fafaf8] border border-[#e2e1dc] font-medium text-[#111214] hover:bg-white"
            >
              Privacy Policy
            </Link>
            <Link
              to="/terms-of-service"
              className="inline-flex items-center h-8 px-3 rounded-lg bg-[#fafaf8] border border-[#e2e1dc] font-medium text-[#111214] hover:bg-white"
            >
              Terms of Service
            </Link>
            <Link
              to="/cookie-policy"
              className="inline-flex items-center h-8 px-3 rounded-lg bg-[#fafaf8] border border-[#e2e1dc] font-medium text-[#111214] hover:bg-white"
            >
              Cookie Policy
            </Link>
            <Button type="button" size="sm" variant="secondary" onClick={triggerCookiePreferences}>
              Manage Cookie Preferences
            </Button>
          </div>

          {/* SDK Audit Summary */}
          <div className="rounded-xl border border-[#e6e5e0] bg-[#fafaf8] p-4 space-y-2">
            <p className="text-xs font-semibold text-[#111214]">
              Verified Third-Party SDKs (Zero Advertising or Analytics Trackers)
            </p>
            <ul className="space-y-1 text-xs text-stone-700 list-disc list-inside">
              {THIRD_PARTY_SDKS_AUDIT.map((sdk) => (
                <li key={sdk.name}>
                  <strong className="text-[#111214]">{sdk.name}</strong> ({sdk.scope}): {sdk.tracking}
                </li>
              ))}
            </ul>
          </div>

          {/* Export & Permanent Deletion */}
          <div className="pt-4 border-t border-[#ecebe6] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#111214]">Export or Delete Workspace Data</p>
              <p className="text-xs text-stone-600 max-w-xl leading-relaxed">
                Download a full JSON archive of your coaching data or permanently delete all batches,
                students, payment records, and screenshots associated with your teacher account.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Button type="button" variant="secondary" onClick={handleExportWorkspaceJson}>
                <Download className="w-4 h-4" aria-hidden="true" />
                Export JSON
              </Button>
              <Button type="button" variant="danger" onClick={() => setDeleteModalOpen(true)}>
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                Delete My Data
              </Button>
            </div>
          </div>
        </div>
      </Card>

      <Modal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title="Delete All Workspace Data?"
        subtitle="This permanently deletes your students, batches, fee dues, payments, and private screenshots."
      >
        <div className="space-y-4 text-xs text-stone-700">
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 leading-relaxed">
            <strong>Permanent action:</strong> All records owned by{' '}
            <span className="font-mono font-semibold">{user?.email || 'your account'}</span> will
            be erased and you will be signed out immediately. Consider exporting a JSON copy first.
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="secondary"
              disabled={deletingWorkspace}
              onClick={() => setDeleteModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={deletingWorkspace}
              onClick={handleDeleteWorkspace}
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              {deletingWorkspace ? 'Deleting Data...' : 'Yes, Permanently Delete Data'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
