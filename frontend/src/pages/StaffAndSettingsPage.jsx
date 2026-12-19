import { Mail, Plus, RotateCcw, Save, ShieldAlert, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card, CardHeader } from '../components/common/Card';
import { Modal } from '../components/common/Modal';
import { PageHeader } from '../components/layout/PageHeader';
import { useCoachingData } from '../hooks/useCoachingData';
import { useToast } from '../hooks/useToast';

export function StaffAndSettingsPage() {
  const {
    users,
    batches,
    settings,
    addTeacher,
    updateTeacherPermissions,
    toggleUserStatus,
    updateSettings,
    resetDemoData,
  } = useCoachingData();
  const { addToast } = useToast();

  const [centreForm, setCentreForm] = useState(settings);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteError, setInviteError] = useState('');
  const [inviteForm, setInviteForm] = useState({
    name: '',
    email: '',
    phone: '',
    designation: 'Subject Faculty',
    subjects: '',
    assignedBatchIds: [],
    canRecordPayments: false,
    canViewPayments: false,
  });

  const handleSaveSettings = (e) => {
    e.preventDefault();
    updateSettings({
      ...centreForm,
      monthlyDueDay: Number(centreForm.monthlyDueDay) || 10,
      lateFeePerDay: Number(centreForm.lateFeePerDay) || 0,
    });
    addToast({ type: 'success', title: 'Settings saved', message: 'Centre configuration updated.' });
  };

  const handleInviteTeacher = (e) => {
    e.preventDefault();
    const cleanEmail = inviteForm.email.trim().toLowerCase();
    if (!inviteForm.name.trim() || !cleanEmail.includes('@')) {
      setInviteError('Enter a valid full name and email address.');
      return;
    }
    if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      setInviteError(`An account for ${cleanEmail} already exists.`);
      return;
    }

    addTeacher(inviteForm);
    setInviteModalOpen(false);
    setInviteError('');
    setInviteForm({
      name: '',
      email: '',
      phone: '',
      designation: 'Subject Faculty',
      subjects: '',
      assignedBatchIds: [],
      canRecordPayments: false,
      canViewPayments: false,
    });
    addToast({
      type: 'success',
      title: 'Teacher invitation created',
      message: `${inviteForm.name} invited with role: Teacher.`,
    });
  };

  const toggleBatchAssignment = (batchId) => {
    setInviteForm((prev) => {
      const exists = prev.assignedBatchIds.includes(batchId);
      return {
        ...prev,
        assignedBatchIds: exists
          ? prev.assignedBatchIds.filter((id) => id !== batchId)
          : [...prev.assignedBatchIds, batchId],
      };
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Teachers & Settings"
        description="Invite teacher accounts, manage activation & payment permissions, and configure coaching centre rules."
        actions={
          <Button
            variant="secondary"
            onClick={() => {
              resetDemoData();
              addToast({ type: 'info', title: 'Demo data reset to defaults' });
            }}
          >
            <RotateCcw className="w-4 h-4" />
            Reset Sample Data
          </Button>
        }
      />

      {/* Secure Admin Teacher Invitation & Permissions */}
      <Card>
        <CardHeader
          title="Administrator &amp; Invited Teacher Accounts"
          subtitle="Only Administrators can invite, deactivate, or authorize teachers to record/view payments"
          action={
            <Button
              size="sm"
              onClick={() => {
                setInviteError('');
                setInviteModalOpen(true);
              }}
            >
              <UserPlus className="w-4 h-4" />
              Invite Teacher
            </Button>
          }
        />

        <div className="divide-y divide-slate-200/80">
          {users.map((staff) => (
            <div
              key={staff.id}
              className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-semibold text-slate-900">{staff.name}</p>
                  <Badge variant={staff.role} />
                  <Badge variant={staff.status} />
                  {staff.inviteStatus === 'invited' && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
                      <Mail className="w-3 h-3" />
                      Invite Sent
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  {staff.designation} · {staff.email} · {staff.phone}
                </p>
                <p className="text-xs text-slate-500">
                  Subjects: {staff.subjects?.join(', ') || 'General'} · Assigned Batches:{' '}
                  {staff.assignedBatchIds?.length || 0}
                </p>
              </div>

              {staff.role === 'admin' ? (
                <span className="text-xs text-slate-500 font-medium">
                  Full Administrator Privileges (Protected)
                </span>
              ) : (
                <div className="flex flex-wrap items-center gap-4">
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(staff.canViewPayments || staff.canRecordPayments)}
                      disabled={Boolean(staff.canRecordPayments)}
                      onChange={(e) => {
                        updateTeacherPermissions(staff.id, {
                          canViewPayments: e.target.checked,
                        });
                        addToast({
                          type: 'info',
                          title: 'Teacher permissions updated',
                          message: `${staff.name} payment history access updated.`,
                        });
                      }}
                    />
                    <span>View Payments</span>
                  </label>

                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(staff.canRecordPayments)}
                      onChange={(e) => {
                        updateTeacherPermissions(staff.id, {
                          canRecordPayments: e.target.checked,
                        });
                        addToast({
                          type: 'info',
                          title: 'Teacher permissions updated',
                          message: `${staff.name} payment recording ${
                            e.target.checked ? 'authorized' : 'revoked'
                          }.`,
                        });
                      }}
                    />
                    <span>Record Payments</span>
                  </label>

                  <Button
                    size="sm"
                    variant={staff.status === 'active' ? 'secondary' : 'success'}
                    onClick={() => {
                      toggleUserStatus(staff.id);
                      addToast({
                        type: 'info',
                        title:
                          staff.status === 'active' ? 'Teacher deactivated' : 'Teacher activated',
                        message: `${staff.name} is now ${
                          staff.status === 'active' ? 'inactive' : 'active'
                        }.`,
                      });
                    }}
                  >
                    {staff.status === 'active' ? 'Deactivate' : 'Activate'}
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>

      {/* Centre & Fee Rules */}
      <Card>
        <CardHeader
          title="Coaching Centre &amp; Fee Rules"
          subtitle="Used on receipts, WhatsApp reminders, and overdue calculations"
        />
        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Centre Name</label>
              <input
                type="text"
                value={centreForm.centreName}
                onChange={(e) => setCentreForm({ ...centreForm, centreName: e.target.value })}
                className="w-full h-9 px-3 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Official UPI ID (for Fee Reminders)
              </label>
              <input
                type="text"
                value={centreForm.upiId}
                onChange={(e) => setCentreForm({ ...centreForm, upiId: e.target.value })}
                className="w-full h-9 px-3 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Monthly Due Day (1–28)
              </label>
              <input
                type="number"
                min="1"
                max="28"
                value={centreForm.monthlyDueDay}
                onChange={(e) => setCentreForm({ ...centreForm, monthlyDueDay: e.target.value })}
                className="w-full h-9 px-3 text-sm rounded-lg border border-slate-300 bg-white tabular-nums focus:outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Academic Session
              </label>
              <input
                type="text"
                value={centreForm.academicSession}
                onChange={(e) => setCentreForm({ ...centreForm, academicSession: e.target.value })}
                className="w-full h-9 px-3 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-slate-900"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                WhatsApp Reminder Template
              </label>
              <textarea
                rows={3}
                value={centreForm.whatsappReminderTemplate}
                onChange={(e) =>
                  setCentreForm({ ...centreForm, whatsappReminderTemplate: e.target.value })
                }
                className="w-full p-3 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-slate-900"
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

      {/* Admin-Only Invite Teacher Modal */}
      <Modal
        isOpen={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
        title="Invite Teacher Account"
        subtitle="Role is strictly enforced as Teacher by the server — public/invite signups cannot create Admin accounts"
      >
        <form onSubmit={handleInviteTeacher} className="space-y-4">
          {inviteError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {inviteError}
            </div>
          )}

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
            <span>
              Invited teachers always start with role <strong>Teacher</strong>. You can authorize
              payment viewing/recording below or adjust it anytime.
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={inviteForm.name}
                onChange={(e) => setInviteForm({ ...inviteForm, name: e.target.value })}
                placeholder="e.g., Prof. Neha Kulkarni"
                className="w-full h-9 px-3 text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                required
                value={inviteForm.email}
                onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                placeholder="neha@apexscholars.in"
                className="w-full h-9 px-3 text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
              <input
                type="tel"
                value={inviteForm.phone}
                onChange={(e) => setInviteForm({ ...inviteForm, phone: e.target.value })}
                placeholder="+91 98110 00000"
                className="w-full h-9 px-3 text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Designation</label>
              <input
                type="text"
                value={inviteForm.designation}
                onChange={(e) => setInviteForm({ ...inviteForm, designation: e.target.value })}
                className="w-full h-9 px-3 text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Subjects (comma-separated)
              </label>
              <input
                type="text"
                value={inviteForm.subjects}
                onChange={(e) => setInviteForm({ ...inviteForm, subjects: e.target.value })}
                placeholder="Physics, Maths"
                className="w-full h-9 px-3 text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-2">
              Assign Batches
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {batches.map((b) => (
                <label
                  key={b.id}
                  className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 text-xs cursor-pointer hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={inviteForm.assignedBatchIds.includes(b.id)}
                    onChange={() => toggleBatchAssignment(b.id)}
                  />
                  <span>{b.name}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100">
            <p className="text-xs font-medium text-slate-700">Financial Permissions</p>
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={inviteForm.canViewPayments || inviteForm.canRecordPayments}
                disabled={inviteForm.canRecordPayments}
                onChange={(e) =>
                  setInviteForm({ ...inviteForm, canViewPayments: e.target.checked })
                }
              />
              <span>Allow viewing payment history &amp; pending fees</span>
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={inviteForm.canRecordPayments}
                onChange={(e) =>
                  setInviteForm({
                    ...inviteForm,
                    canRecordPayments: e.target.checked,
                    canViewPayments: e.target.checked ? true : inviteForm.canViewPayments,
                  })
                }
              />
              <span>Authorize recording confirmed payments</span>
            </label>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="secondary" onClick={() => setInviteModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">
              <Plus className="w-4 h-4" />
              Send Teacher Invite
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
