import { useState } from 'react';
import { GraduationCap, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Button } from '../components/common/Button';
import { env } from '../config/env';
import { useAuth } from '../hooks/useAuth';
import { useCoachingData } from '../hooks/useCoachingData';
import { useToast } from '../hooks/useToast';

export function LoginPage() {
  const { isAuthenticated, login, switchDemoUser } = useAuth();
  const { users, settings } = useCoachingData();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('owner@apexscholars.in');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const signedIn = await login({ email, password }, users);
      addToast({
        type: 'success',
        title: `Welcome, ${signedIn.name}`,
        message: `Signed in as ${signedIn.role === 'admin' ? 'Administrator' : 'Teacher'}.`,
      });
      navigate('/dashboard');
    } catch (err) {
      setError(err?.message || 'Unable to sign in. Check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickDemoLogin = (targetUser) => {
    switchDemoUser(targetUser);
    addToast({
      type: 'info',
      title: `Signed in as ${targetUser.name}`,
      message:
        targetUser.role === 'admin'
          ? 'Administrator workspace'
          : targetUser.canRecordPayments
            ? 'Teacher (Payment recording enabled)'
            : 'Teacher (Screenshot upload only)',
    });
    navigate('/dashboard');
  };

  const ownerUser = users.find((u) => u.role === 'admin');
  const authorizedTeacher = users.find(
    (u) => u.role === 'teacher' && u.status === 'active' && u.canRecordPayments,
  );
  const restrictedTeacher = users.find(
    (u) => u.role === 'teacher' && u.status === 'active' && !u.canRecordPayments,
  );

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-10 px-4 sm:px-6">
      <div className="max-w-md w-full mx-auto">
        <div className="text-center mb-8">
          <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white font-bold text-lg flex items-center justify-center mx-auto shadow-sm">
            CF
          </div>
          <h1 className="mt-4 text-2xl font-bold text-slate-900">{settings.centreName}</h1>
          <p className="text-sm text-slate-500 mt-1">
            Coaching Fee Manager · Class 11th &amp; 12th
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-7 space-y-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Staff / Administrator Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
                placeholder="owner@apexscholars.in"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
              />
            </div>

            <Button
              type="submit"
              className="w-full h-10 bg-slate-900 hover:bg-slate-800 text-white"
              disabled={submitting}
            >
              {submitting ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>

          {/* Security notice: no public admin registration */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 flex items-start gap-2">
            <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
            <span>
              Accounts are strictly invitation-only. Public registration cannot create administrator
              or staff accounts — ask your coaching centre administrator for an invite.
            </span>
          </div>

          {!env.isSupabaseConfigured && (
            <>
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-white px-2 text-slate-400 font-medium">
                    Local Demo Role Testing
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                {ownerUser && (
                  <button
                    type="button"
                    onClick={() => handleQuickDemoLogin(ownerUser)}
                    className="w-full flex items-center justify-between gap-2.5 p-3 rounded-xl border border-slate-300 bg-slate-900 text-white hover:bg-slate-800 text-left cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                      <div>
                        <p className="text-xs font-semibold">Administrator ({ownerUser.name})</p>
                        <p className="text-[11px] text-slate-300">
                          Full access · Teachers · Reports · Settings
                        </p>
                      </div>
                    </div>
                  </button>
                )}

                {authorizedTeacher && (
                  <button
                    type="button"
                    onClick={() => handleQuickDemoLogin(authorizedTeacher)}
                    className="w-full flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-left cursor-pointer transition-colors"
                  >
                    <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div>
                      <p className="text-xs font-semibold text-slate-900">
                        Teacher — Authorized ({authorizedTeacher.name})
                      </p>
                      <p className="text-[11px] text-slate-500">
                        View students/batches · Screenshots · Record &amp; view payments
                      </p>
                    </div>
                  </button>
                )}

                {restrictedTeacher && (
                  <button
                    type="button"
                    onClick={() => handleQuickDemoLogin(restrictedTeacher)}
                    className="w-full flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-left cursor-pointer transition-colors"
                  >
                    <UserCheck className="w-4 h-4 text-slate-500 shrink-0" />
                    <div>
                      <p className="text-xs font-semibold text-slate-900">
                        Teacher — Restricted ({restrictedTeacher.name})
                      </p>
                      <p className="text-[11px] text-slate-500">
                        View students/batches · Upload &amp; analyse screenshots only
                      </p>
                    </div>
                  </button>
                )}
              </div>
            </>
          )}

          <p className="text-[11px] text-slate-400 text-center flex items-center justify-center gap-1.5">
            <GraduationCap className="w-3.5 h-3.5" />
            Role-based access enforced by backend &amp; PostgreSQL RLS
          </p>
        </div>
      </div>
    </div>
  );
}
