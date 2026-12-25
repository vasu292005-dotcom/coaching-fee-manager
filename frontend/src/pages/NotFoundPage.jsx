import { ArrowLeft, Compass, Home, LogIn, Receipt, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AppLogo } from '../components/common/AppLogo';
import { env } from '../config/env';
import { useAuth } from '../hooks/useAuth';

export function NotFoundPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="flex-1 bg-[#f7f7f5] flex flex-col justify-between p-4 sm:p-6">
      <header className="max-w-3xl w-full mx-auto flex items-center justify-between py-2">
        <Link
          to={isAuthenticated ? '/dashboard' : '/login'}
          className="inline-flex items-center gap-2.5 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111214]"
        >
          <AppLogo size="sm" />
          <span className="text-sm font-semibold font-display text-[#111214] tracking-[-0.01em]">
            {env.appName}
          </span>
        </Link>
        <Link
          to={isAuthenticated ? '/dashboard' : '/login'}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 hover:text-[#111214]"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          {isAuthenticated ? 'Dashboard' : 'Sign In'}
        </Link>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 flex flex-col items-center justify-center py-10 text-center max-w-lg w-full mx-auto focus:outline-none"
      >
        <div className="w-12 h-12 rounded-2xl bg-white border border-[#e6e5e0] text-[#111214] flex items-center justify-center mb-4 shadow-xs">
          <Compass className="w-5 h-5" aria-hidden="true" />
        </div>
        <p className="text-[11px] font-mono font-semibold uppercase tracking-[0.12em] text-stone-500">
          Error 404 · Route Not Found
        </p>
        <h1 className="mt-2 text-2xl sm:text-3xl font-bold font-display text-[#111214] tracking-[-0.02em]">
          This page doesn&apos;t exist
        </h1>
        <p className="mt-2 text-sm text-stone-600 max-w-md leading-relaxed">
          The workspace link you opened may have been moved, mistyped, or removed during cleanup.
          Choose one of the verified destinations below.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          {isAuthenticated ? (
            <>
              <Link
                to="/dashboard"
                className="inline-flex items-center justify-center gap-2 h-9 px-4 text-[13px] font-medium rounded-xl bg-[#111214] text-white hover:bg-[#24262b] transition-colors"
              >
                <Home className="w-4 h-4" aria-hidden="true" />
                Back to Dashboard
              </Link>
              <Link
                to="/students"
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-[13px] font-medium rounded-xl bg-white border border-[#e2e1dc] text-[#111214] hover:bg-stone-50 transition-colors"
              >
                <Users className="w-4 h-4 text-stone-600" aria-hidden="true" />
                Students
              </Link>
              <Link
                to="/pending-fees"
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-[13px] font-medium rounded-xl bg-white border border-[#e2e1dc] text-[#111214] hover:bg-stone-50 transition-colors"
              >
                <Receipt className="w-4 h-4 text-stone-600" aria-hidden="true" />
                Pending Fees
              </Link>
            </>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center justify-center gap-2 h-9 px-4 text-[13px] font-medium rounded-xl bg-[#111214] text-white hover:bg-[#24262b] transition-colors"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              Go to Teacher Sign In
            </Link>
          )}
        </div>
      </main>
    </div>
  );
}
