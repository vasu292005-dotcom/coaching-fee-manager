import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, GraduationCap, KeyRound, Mail, RefreshCw } from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Button } from '../components/common/Button';
import { env } from '../config/env';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { DEV_MOCK_OTP_CODE, MAX_OTP_LENGTH, MIN_OTP_LENGTH } from '../services/authService';

const OTP_RESEND_SECONDS = 30;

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
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#f7f7f5]">
      {/* Left Architectural Showcase */}
      <aside className="hidden lg:flex lg:col-span-5 flex-col justify-between bg-[#0e1013] text-stone-200 p-10 xl:p-12 border-r border-stone-800/70 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage: 'radial-gradient(#a8a29e 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-white text-[#111214] font-bold font-display text-xs flex items-center justify-center shadow-sm">
            CF
          </div>
          <div>
            <p className="text-sm font-semibold font-display text-white tracking-[-0.01em]">
              {env.appName}
            </p>
            <p className="text-xs text-stone-400">Class 11th &amp; 12th Coaching Ledger</p>
          </div>
        </div>

        <div className="relative z-10 space-y-7 my-10">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-emerald-400">
              Fee Ledger · Built for Educators
            </p>
            <h1 className="mt-3 text-3xl xl:text-[34px] font-bold font-display text-white tracking-[-0.03em] leading-[1.14]">
              Every student installment, batch, and UPI receipt in one calm ledger.
            </h1>
          </div>

          {/* Handcrafted Product Snapshot Visual (No generic bullet boxes) */}
          <div className="rounded-2xl bg-[#16191e] border border-white/10 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between text-xs border-b border-white/[0.08] pb-3">
              <div>
                <p className="text-stone-400 text-[11px]">December Collection</p>
                <p className="text-lg font-bold font-display text-white tabular-nums mt-0.5">
                  ₹1,42,500
                </p>
              </div>
              <span className="px-2 py-1 rounded-md bg-emerald-500/15 text-emerald-300 text-[11px] font-medium ring-1 ring-emerald-500/25">
                94% settled
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              {[
                { name: 'Aarav Kulkarni', batch: 'Batch 12A · MWF', amt: '₹4,500', tag: 'Reconciled' },
                { name: 'Ananya Verma', batch: 'Batch 11A · Quarterly', amt: '₹13,500', tag: 'UPI Matched' },
                { name: 'Kabir Mehta', batch: 'Batch 12B · TTS', amt: '₹4,500', tag: 'Pending' },
              ].map((row) => (
                <div
                  key={row.name}
                  className="flex items-center justify-between py-1.5 px-2.5 rounded-lg bg-white/[0.03] border border-white/[0.05]"
                >
                  <div>
                    <p className="font-medium text-stone-100">{row.name}</p>
                    <p className="text-[11px] text-stone-500">{row.batch}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono font-semibold text-stone-100 tabular-nums">{row.amt}</p>
                    <p
                      className={`text-[10px] ${
                        row.tag === 'Pending' ? 'text-rose-400' : 'text-emerald-400'
                      }`}
                    >
                      {row.tag}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-[11px] font-mono text-stone-500 pt-5 border-t border-white/[0.08]">
          <span>PASSWORDLESS EMAIL OTP</span>
          <span>RLS ISOLATED WORKSPACE</span>
        </div>
      </aside>

      {/* Right Editorial Auth Column */}
      <main className="lg:col-span-7 flex flex-col justify-center py-10 px-4 sm:px-8">
        <div className="max-w-[420px] w-full mx-auto">
          <div className="lg:hidden text-center mb-7">
            <div className="w-10 h-10 rounded-xl bg-[#111214] text-white font-bold font-display text-sm flex items-center justify-center mx-auto shadow-xs">
              CF
            </div>
            <h1 className="mt-3 text-xl font-bold font-display text-[#111214] tracking-[-0.02em]">
              {env.appName}
            </h1>
            <p className="text-xs text-stone-500 mt-0.5">
              Teacher Portal · Class 11th &amp; 12th Coaching
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-[#e2e1dc] shadow-[0_12px_36px_-12px_rgba(17,18,20,0.08)] p-6 sm:p-8 space-y-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold font-display text-[#111214] tracking-[-0.02em]">
                  {step === 'email' ? 'Sign in or Register' : 'Enter Verification OTP'}
                </h2>
                <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                  {step === 'email'
                    ? 'Enter your email address to receive a one-time verification code.'
                    : `Enter the 6–8 digit code sent to ${email.trim().toLowerCase()}.`}
                </p>
              </div>
              <span className="shrink-0 px-2 py-0.5 rounded-md text-[11px] font-mono bg-[#f4f4f1] text-stone-600 border border-[#e6e5e0]">
                {step === 'email' ? '01 / 02' : '02 / 02'}
              </span>
            </div>

            {error && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">
                {error}
              </div>
            )}

            {infoMessage && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{infoMessage}</span>
              </div>
            )}

            {step === 'email' ? (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">
                    Teacher Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full h-10 pl-10 pr-3.5 text-sm rounded-xl border border-[#e2e1dc] bg-[#fafaf8] focus:bg-white text-[#111214] placeholder:text-stone-400 transition-all focus:outline-none focus:ring-3 focus:ring-[#111214]/8 focus:border-[#111214]"
                      placeholder="teacher@example.com"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">
                    Full Name{' '}
                    <span className="text-stone-400 font-normal">
                      (optional for returning teachers)
                    </span>
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full h-10 px-3.5 text-sm rounded-xl border border-[#e2e1dc] bg-[#fafaf8] focus:bg-white text-[#111214] placeholder:text-stone-400 transition-all focus:outline-none focus:ring-3 focus:ring-[#111214]/8 focus:border-[#111214]"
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
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">
                    Email Verification Code (6–8 digits)
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                      className="w-full h-12 pl-10 pr-3 text-center text-lg font-mono tracking-[0.35em] rounded-xl border border-[#e2e1dc] bg-[#fafaf8] focus:bg-white transition-all focus:outline-none focus:ring-3 focus:ring-[#111214]/8 focus:border-[#111214]"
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
                    className="inline-flex items-center gap-1.5 text-stone-600 hover:text-[#111214] font-medium cursor-pointer"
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
                        ? 'text-stone-400 cursor-not-allowed'
                        : 'text-emerald-700 hover:text-emerald-800 cursor-pointer'
                    }`}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
                  </button>
                </div>
              </form>
            )}

            <p className="text-[11px] text-stone-400 text-center flex items-center justify-center gap-1.5 pt-3 border-t border-[#f1f0ec]">
              <GraduationCap className="w-3.5 h-3.5 text-stone-400" />
              Passwordless Email OTP · Isolated per-teacher workspace
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
