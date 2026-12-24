import { RotateCcw, Save, User } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card, CardHeader } from '../components/common/Card';
import { PageHeader } from '../components/layout/PageHeader';
import { env } from '../config/env';
import { useAuth } from '../hooks/useAuth';
import { useCoachingData } from '../hooks/useCoachingData';
import { useToast } from '../hooks/useToast';

export function StaffAndSettingsPage() {
  const { user, updateProfileName } = useAuth();
  const { settings, updateSettings, resetDemoData } = useCoachingData();
  const { addToast } = useToast();

  const [displayName, setDisplayName] = useState(user?.name || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [centreForm, setCentreForm] = useState(settings);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateProfileName(displayName);
      addToast({
        type: 'success',
        title: 'Teacher profile updated',
        message: 'Your display name has been saved.',
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Unable to update profile',
        message: err?.message || 'Enter a valid display name.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveSettings = (e) => {
    e.preventDefault();
    updateSettings({
      ...centreForm,
      monthlyDueDay: Number(centreForm.monthlyDueDay) || 10,
      lateFeePerDay: Number(centreForm.lateFeePerDay) || 0,
    });
    addToast({
      type: 'success',
      title: 'Settings saved',
      message: 'Your fee and WhatsApp reminder preferences are updated.',
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Teacher Settings"
        description="Manage your teacher profile, centre details, fee rules, and WhatsApp reminder templates."
        actions={
          env.useMockData && (
            <Button
              variant="secondary"
              onClick={() => {
                resetDemoData();
                addToast({ type: 'info', title: 'Workspace data reset to defaults' });
              }}
            >
              <RotateCcw className="w-4 h-4" />
              Reset Workspace Data
            </Button>
          )
        }
      />

      {/* Teacher Profile */}
      <Card>
        <CardHeader
          title="Teacher Profile"
          subtitle="Authenticated via passwordless 6-digit email OTP. Every teacher owns an isolated workspace."
          action={<Badge variant="teacher" />}
        />
        <form onSubmit={handleSaveProfile} className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                minLength={2}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full h-9 pl-9 pr-3 text-sm rounded-lg border border-[#e2e1dc] bg-[#fafaf8] focus:bg-white transition-all focus:outline-none focus:ring-3 focus:ring-[#111214]/8 focus:border-[#111214]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Verified Email (Read-only)
            </label>
            <input
              type="email"
              readOnly
              value={user?.email || ''}
              className="w-full h-9 px-3 text-sm rounded-lg border border-slate-200 bg-slate-50 text-slate-600"
            />
          </div>

          <div className="sm:col-span-2 flex justify-end">
            <Button type="submit" disabled={savingProfile}>
              <Save className="w-4 h-4" />
              {savingProfile ? 'Saving Profile...' : 'Save Profile'}
            </Button>
          </div>
        </form>
      </Card>

      {/* Centre & Fee Rules */}
      <Card>
        <CardHeader
          title="Coaching Centre &amp; Fee Rules"
          subtitle="Used on receipts, WhatsApp reminders, and overdue calculations for your batches"
        />
        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Institute / Classes Name
              </label>
              <input
                type="text"
                value={centreForm.centreName}
                onChange={(e) => setCentreForm({ ...centreForm, centreName: e.target.value })}
                className="w-full h-9 px-3 text-sm rounded-lg border border-[#e2e1dc] bg-[#fafaf8] focus:bg-white transition-all focus:outline-none focus:ring-3 focus:ring-[#111214]/8 focus:border-[#111214]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Official UPI ID (for Fee Reminders)
              </label>
              <input
                type="text"
                value={centreForm.upiId}
                onChange={(e) => setCentreForm({ ...centreForm, upiId: e.target.value })}
                className="w-full h-9 px-3 text-sm rounded-lg border border-[#e2e1dc] bg-[#fafaf8] focus:bg-white transition-all focus:outline-none focus:ring-3 focus:ring-[#111214]/8 focus:border-[#111214]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Monthly Due Day (1–28)
              </label>
              <input
                type="number"
                min="1"
                max="28"
                value={centreForm.monthlyDueDay}
                onChange={(e) => setCentreForm({ ...centreForm, monthlyDueDay: e.target.value })}
                className="w-full h-9 px-3 text-sm rounded-lg border border-[#e2e1dc] bg-[#fafaf8] focus:bg-white tabular-nums transition-all focus:outline-none focus:ring-3 focus:ring-[#111214]/8 focus:border-[#111214]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Academic Session
              </label>
              <input
                type="text"
                value={centreForm.academicSession}
                onChange={(e) => setCentreForm({ ...centreForm, academicSession: e.target.value })}
                className="w-full h-9 px-3 text-sm rounded-lg border border-[#e2e1dc] bg-[#fafaf8] focus:bg-white transition-all focus:outline-none focus:ring-3 focus:ring-[#111214]/8 focus:border-[#111214]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-stone-700 mb-1">
                WhatsApp Reminder Template
              </label>
              <textarea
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
              <Save className="w-4 h-4" />
              Save Settings
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
