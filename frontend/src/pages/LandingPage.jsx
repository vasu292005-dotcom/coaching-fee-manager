import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Lock,
  ScanLine,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';
import { AppLogo } from '../components/common/AppLogo';
import { env } from '../config/env';
import { useAuth } from '../hooks/useAuth';

const FEATURES = [
  {
    icon: Users,
    title: 'Student Management',
    description:
      'Maintain clean enrollment profiles with class levels, batch assignments, guardian contact numbers, and individual payment histories.',
  },
  {
    icon: CalendarClock,
    title: 'Class 11th & 12th Batch Scheduling',
    description:
      'Organize Class 11th, Class 12th, and custom class-level batches with weekly class days, start/end timings, fee plans, and seat capacities.',
  },
  {
    icon: CreditCard,
    title: 'Monthly & Multi-Cycle Fee Tracking',
    description:
      'Support monthly, quarterly, half-yearly, and annual billing cycles with full, partial, and multi-month fee allocations.',
  },
  {
    icon: CheckCircle2,
    title: 'Pending Fee Management',
    description:
      'Track unpaid, partially paid, and overdue installments derived directly from recorded allocations so balances always stay accurate.',
  },
  {
    icon: ScanLine,
    title: 'Payment Receipt Verification',
    description:
      'Upload WhatsApp UPI payment screenshots for AI-assisted extraction, duplicate reference and image detection, student matching, and manual review before recording.',
  },
  {
    icon: BarChart3,
    title: 'Financial Reports & Exports',
    description:
      'Review daily, weekly, monthly, batch-wise, class-wise, student-wise, and pending fee summaries with one-click CSV export.',
  },
];

const INSTITUTE_BENEFITS = [
  'Eliminates scattered WhatsApp chat receipts and manual spreadsheet reconciliation.',
  'Never auto-confirms payments from a screenshot alone — teachers verify bank settlement before marking reconciled.',
  'Each verified teacher email gets a separate, private workspace isolated from other educators.',
  'Collects only essential academic and guardian details, with zero advertising trackers.',
];

export function LandingPage() {
  const { isAuthenticated, authLoading } = useAuth();

  if (!authLoading && isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="min-h-screen bg-[#f7f7f5] text-[#111214] flex flex-col">
      <header className="border-b border-[#e6e5e0] bg-white/90 backdrop-blur-sm sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111214]"
          >
            <AppLogo size="sm" />
            <span className="text-sm font-bold font-display text-[#111214] tracking-[-0.01em]">
              {env.appName}
            </span>
          </Link>

          <nav aria-label="Primary navigation" className="flex items-center gap-3 sm:gap-5">
            <a
              href="#features"
              className="hidden sm:inline text-xs font-medium text-stone-700 hover:text-[#111214] transition-colors"
            >
              Features
            </a>
            <a
              href="#benefits"
              className="hidden sm:inline text-xs font-medium text-stone-700 hover:text-[#111214] transition-colors"
            >
              For Coaching Institutes
            </a>
            <Link
              to="/privacy-policy"
              className="hidden md:inline text-xs font-medium text-stone-700 hover:text-[#111214] transition-colors"
            >
              Privacy
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#111214] text-white text-xs font-semibold hover:bg-[#24262b] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#111214]"
            >
              Sign In
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </nav>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 sm:pt-20 pb-12 sm:pb-16">
          <div className="max-w-3xl space-y-6">
            <p className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-900">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              Built for Class 11th &amp; 12th Coaching Institutes
            </p>

            <h1 className="text-3xl sm:text-5xl font-bold font-display text-[#111214] tracking-[-0.03em] leading-[1.1]">
              Calm, accurate fee management for coaching classes.
            </h1>

            <p className="text-base sm:text-lg text-stone-700 leading-relaxed max-w-2xl">
              Coaching Fee Manager helps educators manage student enrollments, Class 11th and 12th
              batches, monthly and multi-cycle fee ledgers, pending dues, and WhatsApp UPI payment
              receipt verification inside a private, teacher-isolated workspace.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/login"
                className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-xl bg-[#111214] text-white text-sm font-semibold hover:bg-[#24262b] transition-colors shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#111214]"
              >
                Open Teacher Portal
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <a
                href="#features"
                className="inline-flex items-center justify-center h-11 px-5 rounded-xl bg-white border border-[#e2e1dc] text-sm font-medium text-[#111214] hover:bg-stone-50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#111214]"
              >
                Explore Features
              </a>
            </div>
          </div>
        </section>

        <section
          id="features"
          aria-labelledby="features-heading"
          className="border-t border-[#e6e5e0] bg-white py-14 sm:py-18"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-2">
              <h2
                id="features-heading"
                className="text-2xl sm:text-3xl font-bold font-display text-[#111214] tracking-[-0.02em]"
              >
                Everything needed to run a coaching fee ledger
              </h2>
              <p className="text-sm sm:text-base text-stone-600 leading-relaxed">
                Designed around the daily workflows of independent tutors and senior-secondary
                coaching centres handling recurring fee installments.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <article
                    key={feature.title}
                    className="rounded-2xl border border-[#e6e5e0] bg-[#fafaf8] p-6 space-y-3"
                  >
                    <div className="w-10 h-10 rounded-xl bg-white border border-[#e2e1dc] flex items-center justify-center text-[#111214]">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <h3 className="text-base font-semibold font-display text-[#111214]">
                      {feature.title}
                    </h3>
                    <p className="text-sm text-stone-700 leading-relaxed">{feature.description}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section
          id="benefits"
          aria-labelledby="benefits-heading"
          className="border-t border-[#e6e5e0] bg-[#f7f7f5] py-14 sm:py-18"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-4">
              <h2
                id="benefits-heading"
                className="text-2xl sm:text-3xl font-bold font-display text-[#111214] tracking-[-0.02em]"
              >
                Built for accuracy, privacy, and accountability
              </h2>
              <ul className="space-y-3 pt-2">
                {INSTITUTE_BENEFITS.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm text-stone-700 leading-relaxed">
                    <CheckCircle2
                      className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <aside className="lg:col-span-5 rounded-2xl border border-[#e6e5e0] bg-white p-6 space-y-4">
              <div className="flex items-center gap-2.5 text-[#111214]">
                <Lock className="w-5 h-5 text-emerald-700" aria-hidden="true" />
                <h3 className="text-base font-semibold font-display">Privacy &amp; Security</h3>
              </div>
              <p className="text-sm text-stone-700 leading-relaxed">
                All student records, batch details, payment entries, and uploaded receipts are
                protected behind authenticated, per-teacher workspace isolation. Review our public
                policies anytime:
              </p>
              <nav aria-label="Policy overview links" className="grid grid-cols-2 gap-2 pt-1 text-xs">
                <Link
                  to="/privacy-policy"
                  className="px-3 py-2 rounded-lg bg-[#fafaf8] border border-[#e6e5e0] font-medium text-[#111214] hover:bg-stone-100 transition-colors"
                >
                  Privacy Policy
                </Link>
                <Link
                  to="/terms-of-service"
                  className="px-3 py-2 rounded-lg bg-[#fafaf8] border border-[#e6e5e0] font-medium text-[#111214] hover:bg-stone-100 transition-colors"
                >
                  Terms of Service
                </Link>
                <Link
                  to="/cookie-policy"
                  className="px-3 py-2 rounded-lg bg-[#fafaf8] border border-[#e6e5e0] font-medium text-[#111214] hover:bg-stone-100 transition-colors"
                >
                  Cookie Policy
                </Link>
                <Link
                  to="/data-deletion"
                  className="px-3 py-2 rounded-lg bg-[#fafaf8] border border-[#e6e5e0] font-medium text-[#111214] hover:bg-stone-100 transition-colors"
                >
                  Data Deletion
                </Link>
              </nav>
            </aside>
          </div>
        </section>
      </main>
    </div>
  );
}
