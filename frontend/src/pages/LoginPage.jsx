import { useEffect, useState } from 'react';
import { ArrowLeft, GraduationCap, KeyRound, Mail, RefreshCw } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AppLogo } from '../components/common/AppLogo';
import { Button } from '../components/common/Button';
import { CheckmarkDraw } from '../components/common/CheckmarkDraw';
import { DepthCarousel } from '../components/common/DepthCarousel';
import { TextDecode } from '../components/common/TextDecode';
import { ThemeToggle } from '../components/common/ThemeToggle';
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
  const [acceptedPolicies, setAcceptedPolicies] = useState(false);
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
    if (!acceptedPolicies) {
      setError('Please accept the Privacy Policy and Terms of Service before requesting an OTP.');
      return;
    }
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
      navigate('/dashboard', { replace: true });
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

        <Link
          to="/login"
          className="relative z-10 inline-flex items-center gap-3 w-fit rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        >
          <AppLogo size="lg" className="ring-white/20" />
          <div>
            <p className="text-sm font-semibold font-display text-white tracking-[-0.01em]">
              {env.appName}
            </p>
            <p className="text-xs text-stone-400">Class 11th &amp; 12th Coaching Ledger</p>
          </div>
        </Link>

        <div className="relative z-10 space-y-6 my-8">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-emerald-400">
              <TextDecode text="Fee Ledger · Built for Educators" durationMs={420} />
            </p>
            <h1 className="mt-3 text-3xl xl:text-[34px] font-bold font-display text-white tracking-[-0.03em] leading-[1.14]">
              Every student installment, batch, and UPI receipt in one calm ledger.
            </h1>
          </div>

          {/* 3D Depth Carousel Showcase */}
          <DepthCarousel
            variant="dark"
            ariaLabel="Coaching Fee Manager highlights"
            items={[
              {
                id: 'slide-ledger',
                title: 'December Collection',
                metric: '₹1,42,500',
                badge: '94% settled',
                rows: [
                  { name: 'Aarav Kulkarni', sub: 'Batch 12A · MWF', amt: '₹4,500', tag: 'Reconciled' },
                  { name: 'Ananya Verma', sub: 'Batch 11A · Quarterly', amt: '₹13,500', tag: 'UPI Matched' },
                  { name: 'Kabir Mehta', sub: 'Batch 12B · TTS', amt: '₹4,500', tag: 'Pending' },
                ],
              },
              {
                id: 'slide-ai',
                title: 'WhatsApp Receipt AI',
                metric: '96% match',
                badge: 'UTR Checked',
                rows: [
                  { name: 'Student Match', sub: 'Fuzzy + Class + Batch', amt: 'Verified', tag: 'Matched' },
                  { name: 'Multi-Month', sub: 'Nov + Dec Allocation', amt: '₹9,000', tag: 'Allocated' },
                  { name: 'Duplicate UTR', sub: 'Auto-Guard Active', amt: '0 conflicts', tag: 'Protected' },
                ],
              },
              {
                id: 'slide-reports',
                title: 'Teacher Isolation',
                metric: 'RLS Scoped',
                badge: 'Private Ledger',
                rows: [
                  { name: 'Batches & Schedules', sub: 'Independent fee rules', amt: 'Class 11–12', tag: 'Isolated' },
                  { name: 'Storage Bucket', sub: 'Signed URL screenshots', amt: '5 MB max', tag: 'Encrypted' },
                  { name: 'Reports & CSV', sub: '7 live financial views', amt: '1-click', tag: 'Ready' },
                ],
              },
            ]}
            renderItem={(slide) => (
              <div className="rounded-2xl bg-[#16191e] border border-white/10 p-5 shadow-2xl space-y-4">
                <div className="flex items-center justify-between text-xs border-b border-white/[0.08] pb-3">
                  <div>
                    <p className="text-stone-400 text-[11px]">{slide.title}</p>
                    <p className="text-lg font-bold font-display text-white tabular-nums mt-0.5">
                      {slide.metric}
                    </p>
                  </div>
                  <span className="px-2 py-1 rounded-md bg-emerald-500/15 text-emerald-300 text-[11px] font-medium ring-1 ring-emerald-500/25">
                    {slide.badge}
                  </span>
                </div>

                <div className="space-y-2 text-xs">
                  {slide.rows.map((row) => (
                    <div
                      key={row.name}
                      className="flex items-center justify-between py-1.5 px-2.5 rounded-lg bg-white/[0.03] border border-white/[0.05]"
                    >
                      <div className="min-w-0 pr-2">
                        <p className="font-medium text-stone-100 truncate">{row.name}</p>
                        <p className="text-[11px] text-stone-500 truncate">{row.sub}</p>
                      </div>
                      <div className="text-right shrink-0">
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
            )}
          />
        </div>

        <div className="relative z-10 flex items-center justify-between text-[11px] font-mono text-stone-500 pt-5 border-t border-white/[0.08]">
          <span>PASSWORDLESS EMAIL OTP</span>
          <span>RLS ISOLATED WORKSPACE</span>
        </div>
      </aside>

      {/* Right Editorial Auth Column */}
      <main className="lg:col-span-7 relative flex flex-col justify-center py-10 px-4 sm:px-8">
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6">
          <ThemeToggle />
        </div>
        <div className="max-w-[420px] w-full mx-auto">
          <div className="lg:hidden text-center mb-7">
            <Link
              to="/login"
              className="inline-block rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111214]"
              aria-label={env.appName}
            >
              <AppLogo size="xl" className="mx-auto shadow-sm" />
              <h1 className="mt-3 text-xl font-bold font-display text-[#111214] tracking-[-0.02em]">
                {env.appName}
              </h1>
            </Link>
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
                <CheckmarkDraw size={18} className="text-emerald-700 mt-0.5" />
                <span className="leading-relaxed">{infoMessage}</span>
              </div>
            )}

            {step === 'email' ? (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div>
                  <label htmlFor="login-email" className="block text-xs font-medium text-stone-700 mb-1.5">
                    Teacher Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-stone-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                    <input
                      id="login-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full h-10 pl-10 pr-3.5 text-sm rounded-xl border border-[#e2e1dc] bg-[#fafaf8] focus:bg-white text-[#111214] placeholder:text-stone-500 transition-all focus:outline-none focus:ring-3 focus:ring-[#111214]/10 focus:border-[#111214]"
                      placeholder="teacher@example.com"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="login-full-name" className="block text-xs font-medium text-stone-700 mb-1.5">
                    Full Name{' '}
                    <span className="text-stone-600 font-normal">
                      (optional for returning teachers)
                    </span>
                  </label>
                  <input
                    id="login-full-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full h-10 px-3.5 text-sm rounded-xl border border-[#e2e1dc] bg-[#fafaf8] focus:bg-white text-[#111214] placeholder:text-stone-500 transition-all focus:outline-none focus:ring-3 focus:ring-[#111214]/10 focus:border-[#111214]"
                    placeholder="e.g., Dr. Meera Iyer"
                  />
                </div>

                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#fafaf8] border border-[#e6e5e0] text-xs text-stone-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acceptedPolicies}
                    onChange={(e) => setAcceptedPolicies(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-stone-400 text-[#111214] focus:ring-2 focus:ring-[#111214] shrink-0"
                  />
                  <span className="leading-relaxed">
                    I agree to the{' '}
                    <Link
                      to="/privacy-policy"
                      className="font-semibold text-[#111214] underline underline-offset-2"
                    >
                      Privacy Policy
                    </Link>{' '}
                    and{' '}
                    <Link
                      to="/terms-of-service"
                      className="font-semibold text-[#111214] underline underline-offset-2"
                    >
                      Terms of Service
                    </Link>
                    , and consent to using my email strictly for passwordless OTP authentication.
                  </span>
                </label>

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

            <p className="text-[11px] text-stone-600 text-center flex items-center justify-center gap-1.5 pt-3 border-t border-[#f1f0ec]">
              <GraduationCap className="w-3.5 h-3.5 text-stone-600" aria-hidden="true" />
              Passwordless Email OTP · Isolated per-teacher workspace
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
