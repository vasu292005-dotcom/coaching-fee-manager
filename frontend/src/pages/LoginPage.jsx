import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  GraduationCap,
  KeyRound,
  Layers,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Button } from '../components/common/Button';
import { env } from '../config/env';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { DEV_MOCK_OTP_CODE, MAX_OTP_LENGTH, MIN_OTP_LENGTH } from '../services/authService';

const OTP_RESEND_SECONDS = 30;

const PRODUCT_HIGHLIGHTS = [
  {
    icon: Sparkles,
    title: 'WhatsApp AI Receipt Extraction',
    desc: 'Upload parent UPI screenshots to extract UTRs, dates, and student details with human-in-the-loop confirmation.',
  },
  {
    icon: Layers,
    title: 'Multi-Month & Partial Fee Ledgers',
    desc: 'Support monthly, quarterly, half-yearly, and annual billing cycles with atomic allocation tracking.',
  },
  {
    icon: ShieldCheck,
    title: 'Isolated Teacher Workspaces',
    desc: 'Passwordless email OTP authentication paired with strict row-level isolation for every educator.',
  },
];

export function LoginPage() {
  const { isAuthenticated, sendOtp, verifyOtp } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState('email'); // 'email' | 'otp'
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [otp, setOtp] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const timer = setTimeout(() => setResendCooldown((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    setSubmitting(true);
    try {
      const res = await sendOtp({ email, fullName });
      setStep('otp');
      setOtp('');
      setResendCooldown(OTP_RESEND_SECONDS);
      setInfoMessage(
        res.mode === 'mock'
          ? `Local dev mode active: enter OTP ${res.devOtpHint} to verify.`
          : `We sent an email verification code (6–8 digits) to ${res.email}.`,
      );
      addToast({
        type: 'info',
        title: 'OTP Sent',
        message: `Check ${res.email} for your verification OTP code.`,
      });
    } catch (err) {
      setError(err?.message || 'Unable to send email OTP. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || submitting) return;
    setError('');
    setSubmitting(true);
    try {
      const res = await sendOtp({ email, fullName });
      setResendCooldown(OTP_RESEND_SECONDS);
      setInfoMessage(
        res.mode === 'mock'
          ? `New OTP ready in local dev mode: ${DEV_MOCK_OTP_CODE}.`
          : `A new verification OTP was sent to ${res.email}.`,
      );
      addToast({
        type: 'info',
        title: 'OTP Resent',
        message: `Fresh verification code issued for ${res.email}.`,
      });
    } catch (err) {
      setError(err?.message || 'Failed to resend OTP.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const teacher = await verifyOtp({ email, otp, fullName });
      addToast({
        type: 'success',
        title: `Welcome, ${teacher.name}`,
        message: 'Email verified. Signed in to your private Teacher workspace.',
      });
      navigate('/dashboard');
    } catch (err) {
      setError(err?.message || 'Invalid or expired OTP code.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-slate-50">
      {/* Left Brand Showcase Panel */}
      <aside className="hidden lg:flex lg:col-span-5 flex-col justify-between bg-[#0b1120] text-slate-200 p-10 xl:p-12 border-r border-slate-800/80 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'radial-gradient(#94a3b8 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-600 text-white font-bold font-display text-sm flex items-center justify-center shadow-[0_4px_16px_rgba(79,70,229,0.45)] ring-1 ring-white/20">
            CF
          </div>
          <div>
            <p className="text-sm font-semibold font-display text-white">{env.appName}</p>
            <p className="text-xs text-slate-400">Class 11th &amp; 12th Fee Operations</p>
          </div>
        </div>

        <div className="relative z-10 space-y-8 my-12">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-500/15 text-indigo-300 text-[11px] font-medium ring-1 ring-indigo-500/30">
              Teacher-First SaaS Workspace
            </span>
            <h1 className="mt-4 text-3xl xl:text-4xl font-bold font-display text-white tracking-[-0.025em] leading-[1.15]">
              Clear fee visibility across every batch and month.
            </h1>
            <p className="mt-3 text-sm text-slate-400 leading-relaxed max-w-md">
              Built for coaching educators to track monthly installments, reconcile UPI screenshots,
              and stay on top of pending dues without spreadsheets.
            </p>
          </div>

          <div className="space-y-4">
            {PRODUCT_HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.07]"
                >
                  <div className="w-8 h-8 rounded-lg bg-indigo-500/15 text-indigo-300 flex items-center justify-center shrink-0 mt-0.5">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-white">{item.title}</p>
                    <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-slate-500 pt-6 border-t border-slate-800/80">
          <span>Passwordless Email OTP</span>
          <span>Supabase RLS Protected</span>
        </div>
      </aside>

      {/* Right Auth Column */}
      <main className="lg:col-span-7 flex flex-col justify-center py-10 px-4 sm:px-8">
        <div className="max-w-md w-full mx-auto">
          {/* Mobile Brand Header */}
          <div className="lg:hidden text-center mb-7">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-600 text-white font-bold font-display text-base flex items-center justify-center mx-auto shadow-md">
              CF
            </div>
            <h1 className="mt-3.5 text-xl font-bold font-display text-slate-900">{env.appName}</h1>
            <p className="text-xs text-slate-500 mt-1">
              Teacher Portal · Class 11th &amp; 12th Coaching
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_8px_30px_-8px_rgba(15,23,42,0.08)] p-6 sm:p-8 space-y-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold font-display text-slate-900 tracking-[-0.015em]">
                  {step === 'email'
                    ? 'Sign in or Register'
                    : 'Enter Verification OTP'}
                </h2>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  {step === 'email'
                    ? 'Enter your email address to receive a one-time verification code.'
                    : `Enter the 6–8 digit code sent to ${email.trim().toLowerCase()}.`}
                </p>
              </div>
              <span className="shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600 ring-1 ring-slate-200">
                {step === 'email' ? 'Step 1 of 2' : 'Step 2 of 2'}
              </span>
            </div>

            {error && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                {error}
              </div>
            )}

            {infoMessage && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{infoMessage}</span>
              </div>
            )}

            {step === 'email' ? (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Teacher Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full h-10 pl-10 pr-3.5 text-sm rounded-lg border border-slate-200/90 bg-white text-slate-900 placeholder:text-slate-400 transition-all focus:outline-none focus:ring-3 focus:ring-indigo-500/15 focus:border-indigo-500"
                      placeholder="teacher@example.com"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Full Name{' '}
                    <span className="text-slate-400 font-normal">
                      (optional for returning teachers)
                    </span>
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full h-10 px-3.5 text-sm rounded-lg border border-slate-200/90 bg-white text-slate-900 placeholder:text-slate-400 transition-all focus:outline-none focus:ring-3 focus:ring-indigo-500/15 focus:border-indigo-500"
                    placeholder="e.g., Dr. Meera Iyer"
                  />
                </div>

                <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                  {submitting ? 'Sending OTP...' : 'Continue with Email OTP'}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Email Verification Code (6–8 digits)
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={MAX_OTP_LENGTH}
                      required
                      value={otp}
                      onChange={(e) =>
                        setOtp(e.target.value.replace(/\D/g, '').slice(0, MAX_OTP_LENGTH))
                      }
                      className="w-full h-12 pl-10 pr-3 text-center text-lg font-mono tracking-[0.35em] rounded-lg border border-slate-200/90 bg-slate-50/70 focus:bg-white transition-all focus:outline-none focus:ring-3 focus:ring-indigo-500/15 focus:border-indigo-500"
                      placeholder="••••••••"
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  variant="success"
                  size="lg"
                  className="w-full"
                  disabled={submitting || otp.length < MIN_OTP_LENGTH || otp.length > MAX_OTP_LENGTH}
                >
                  {submitting ? 'Verifying OTP...' : 'Verify OTP & Sign In'}
                </Button>

                <div className="flex items-center justify-between pt-1 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setStep('email');
                      setOtp('');
                      setError('');
                      setInfoMessage('');
                    }}
                    className="inline-flex items-center gap-1.5 text-slate-600 hover:text-slate-900 font-medium cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Change email
                  </button>

                  <button
                    type="button"
                    disabled={resendCooldown > 0 || submitting}
                    onClick={handleResendOtp}
                    className={`inline-flex items-center gap-1.5 font-medium ${
                      resendCooldown > 0 || submitting
                        ? 'text-slate-400 cursor-not-allowed'
                        : 'text-indigo-600 hover:text-indigo-700 cursor-pointer'
                    }`}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
                  </button>
                </div>
              </form>
            )}

            <p className="text-[11px] text-slate-400 text-center flex items-center justify-center gap-1.5 pt-3 border-t border-slate-100">
              <GraduationCap className="w-3.5 h-3.5 text-slate-400" />
              Passwordless Email OTP · Isolated per-teacher workspace
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
