import {
  AlertCircle,
  Bell,
  CheckCircle2,
  ChevronDown,
  Clock,
  Command,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { env } from '../../config/env';
import { SIDEBAR_NAV_ITEMS } from '../../config/navigation';
import { useAuth } from '../../hooks/useAuth';
import { useCoachingData } from '../../hooks/useCoachingData';
import { useFeatureFlags } from '../../hooks/useFeatureFlags';
import { formatINR } from '../../utils/currency';
import { computePendingDues } from '../../utils/feeCalculator';
import { AppLogo } from '../common/AppLogo';
import { Badge } from '../common/Badge';
import { SearchBar } from '../common/SearchBar';
import { TeacherAvatar } from '../common/TeacherAvatar';
import { ThemeToggle } from '../common/ThemeToggle';

export function Header({
  onOpenMobileMenu,
  onOpenCommandMenu,
  searchQuery,
  onSearchChange,
}) {
  const { user, logout } = useAuth();
  const { students, batches, payments, settings } = useCoachingData();
  const { flags } = useFeatureFlags();
  const navigate = useNavigate();
  const location = useLocation();

  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const bellRef = useRef(null);
  const accountRef = useRef(null);

  useEffect(() => {
    if (!notificationsOpen && !accountOpen) return undefined;
    const handleOutside = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) {
        setNotificationsOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(e.target)) {
        setAccountOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setNotificationsOpen(false);
        setAccountOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [notificationsOpen, accountOpen]);

  const liveAlerts = useMemo(() => {
    const needsVerification = payments.filter((p) => p.status === 'needs_verification').length;
    const pendingDues = computePendingDues(students, batches, payments, settings.monthlyDueDay);
    const pendingTotal = pendingDues.reduce((sum, d) => sum + Number(d.remaining || 0), 0);
    return {
      needsVerification,
      pendingCount: pendingDues.length,
      pendingTotal,
      hasActionable: needsVerification > 0 || pendingDues.length > 0,
    };
  }, [students, batches, payments, settings.monthlyDueDay]);

  const currentNav = SIDEBAR_NAV_ITEMS.find((item) => location.pathname.startsWith(item.path));

  const handleLogout = async () => {
    setAccountOpen(false);
    await logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-30 h-15 bg-[#f7f7f5]/92 backdrop-blur-md border-b border-[#e6e5e0] px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-3">
      {/* Left: Mobile Toggle + Breadcrumb Context */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 -ml-1 rounded-lg text-stone-600 hover:text-[#111214] hover:bg-stone-200/60 cursor-pointer transition-colors shrink-0"
          aria-label="Toggle sidebar menu"
        >
          <Menu className="w-5 h-5" aria-hidden="true" />
        </button>

        <div className="hidden sm:flex items-center gap-2 text-xs min-w-0">
          <Link
            to="/dashboard"
            className="font-medium text-stone-600 hover:text-[#111214] truncate max-w-[160px] transition-colors"
          >
            {env.appName}
          </Link>
          <span className="text-stone-400" aria-hidden="true">/</span>
          <span className="font-semibold text-[#111214] truncate">
            {currentNav?.label || 'Workspace'}
          </span>
        </div>

        <Link
          to="/dashboard"
          className="lg:hidden inline-flex items-center gap-2 min-w-0 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111214]"
          aria-label="Go to Dashboard"
        >
          <AppLogo size="sm" />
          <span className="sm:hidden text-sm font-semibold font-display text-[#111214] truncate max-w-[120px]">
            {currentNav?.label || env.appName}
          </span>
        </Link>
      </div>

      {/* Center: Global Filter Bar + Quick Command Trigger (hidden on narrow mobile to prevent avatar clipping) */}
      <div className="hidden sm:flex flex-1 max-w-md mx-2 items-center gap-2 min-w-0">
        <SearchBar
          value={searchQuery}
          onChange={onSearchChange}
          placeholder="Filter current view..."
          className="flex-1 min-w-0"
        />
        {onOpenCommandMenu && (
          <button
            type="button"
            onClick={onOpenCommandMenu}
            title="Quick jump (Ctrl+K)"
            aria-label="Open command menu"
            className="hidden md:inline-flex items-center gap-1 h-9 px-2.5 rounded-lg bg-white border border-[#e2e1dc] text-[11px] font-mono text-stone-500 hover:text-[#111214] hover:border-[#cfcec7] cursor-pointer transition-colors shrink-0"
          >
            <Command className="w-3 h-3" aria-hidden="true" />
            <span>K</span>
          </button>
        )}
      </div>

      {/* Right: Staging Tag, Theme Toggle, Live Notifications & Account Dropdown */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        {env.isStaging && (
          <span
            className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-300"
            title="Staging Preview Environment"
          >
            Staging
          </span>
        )}
        {onOpenCommandMenu && (
          <button
            type="button"
            onClick={onOpenCommandMenu}
            aria-label="Quick search"
            className="sm:hidden w-8 h-8 rounded-lg flex items-center justify-center text-stone-600 hover:text-[#111214] hover:bg-stone-200/60 cursor-pointer transition-colors"
          >
            <Command className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
        {flags.darkModeWipe && <ThemeToggle />}

        {/* Notifications Bell (real calculated workspace alerts) */}
        <div className="relative" ref={bellRef}>
          <button
            type="button"
            onClick={() => {
              setNotificationsOpen((prev) => !prev);
              setAccountOpen(false);
            }}
            aria-label="Notifications"
            aria-expanded={notificationsOpen}
            className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center text-stone-600 hover:text-[#111214] hover:bg-stone-200/60 cursor-pointer transition-colors"
          >
            <Bell className="w-[17px] h-[17px]" aria-hidden="true" />
            <span
              className={`absolute top-1.5 right-1.5 sm:top-2 sm:right-2 w-1.5 h-1.5 rounded-full ring-2 ring-[#f7f7f5] ${
                liveAlerts.hasActionable ? 'bg-amber-500' : 'bg-emerald-600'
              }`}
            />
          </button>

          {notificationsOpen && (
            <div
              role="menu"
              aria-label="Workspace notifications"
              className="animate-modal-in absolute right-0 mt-2 w-[min(20rem,calc(100vw-1.5rem))] bg-white rounded-2xl border border-[#dfded8] shadow-[0_20px_50px_-12px_rgba(17,18,20,0.2)] p-4 z-40"
            >
              <div className="flex items-center justify-between pb-2.5 border-b border-[#ecebe6]">
                <p className="text-xs font-semibold text-[#111214]">Workspace Alerts</p>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md ring-1 ring-emerald-600/20">
                  <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                  Protected
                </span>
              </div>

              <div className="divide-y divide-[#f1f0ec] text-xs mt-1">
                {liveAlerts.needsVerification > 0 && (
                  <Link
                    to="/payments"
                    onClick={() => setNotificationsOpen(false)}
                    className="py-2.5 px-1.5 -mx-1.5 rounded-lg flex items-start gap-2.5 hover:bg-stone-50 transition-colors"
                  >
                    <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="font-semibold text-[#111214]">
                        {liveAlerts.needsVerification} payment
                        {liveAlerts.needsVerification > 1 ? 's' : ''} need verification
                      </p>
                      <p className="text-stone-500 mt-0.5">
                        Confirm bank credit before marking receipts reconciled.
                      </p>
                    </div>
                  </Link>
                )}

                {liveAlerts.pendingCount > 0 && (
                  <Link
                    to="/pending-fees"
                    onClick={() => setNotificationsOpen(false)}
                    className="py-2.5 px-1.5 -mx-1.5 rounded-lg flex items-start gap-2.5 hover:bg-stone-50 transition-colors"
                  >
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="font-semibold text-[#111214]">
                        {liveAlerts.pendingCount} pending installment
                        {liveAlerts.pendingCount > 1 ? 's' : ''} ({formatINR(liveAlerts.pendingTotal)})
                      </p>
                      <p className="text-stone-500 mt-0.5">
                        Open Pending Fees to review balances or send reminders.
                      </p>
                    </div>
                  </Link>
                )}

                <div className="py-2.5 flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-medium text-[#111214]">Teacher workspace isolated</p>
                    <p className="text-stone-500 mt-0.5 leading-relaxed">
                      All students, fee allocations, profile avatars, and screenshots stay scoped
                      strictly to your account.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Teacher Account Dropdown */}
        <div className="relative pl-1.5 sm:pl-2.5 border-l border-[#e2e1dc]" ref={accountRef}>
          <button
            type="button"
            onClick={() => {
              setAccountOpen((prev) => !prev);
              setNotificationsOpen(false);
            }}
            aria-label="Open account menu"
            aria-expanded={accountOpen}
            className="flex items-center gap-2 rounded-xl py-1 px-1 sm:pr-2 hover:bg-stone-200/55 cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111214]"
          >
            <TeacherAvatar src={user?.avatarUrl} name={user?.name} size="sm" />
            <div className="hidden md:block text-left leading-tight">
              <p className="text-xs font-semibold text-[#111214] truncate max-w-[130px]">
                {user?.name || 'Teacher'}
              </p>
              <p className="text-[11px] text-stone-500 truncate max-w-[130px]">Teacher</p>
            </div>
            <ChevronDown
              className={`hidden sm:block w-3.5 h-3.5 text-stone-500 transition-transform duration-150 ${
                accountOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {accountOpen && (
            <div
              role="menu"
              aria-label="Teacher account menu"
              className="animate-modal-in absolute right-0 mt-2 w-64 bg-white rounded-2xl border border-[#dfded8] shadow-[0_20px_50px_-12px_rgba(17,18,20,0.2)] overflow-hidden z-40"
            >
              <div className="p-3.5 bg-[#fafaf8] border-b border-[#ecebe6] flex items-center gap-3">
                <TeacherAvatar src={user?.avatarUrl} name={user?.name} size="lg" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#111214] truncate">
                    {user?.name || 'Teacher'}
                  </p>
                  <p className="text-[11px] text-stone-600 truncate">{user?.email || ''}</p>
                  <div className="mt-1">
                    <Badge variant="teacher" showDot={false} className="text-[10px] py-0 px-1.5">
                      Teacher
                    </Badge>
                  </div>
                </div>
              </div>

              <div className="p-1.5 text-xs space-y-0.5">
                <Link
                  to="/settings#profile"
                  role="menuitem"
                  onClick={() => setAccountOpen(false)}
                  className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[#111214] hover:bg-stone-100 transition-colors"
                >
                  <User className="w-4 h-4 text-stone-500" aria-hidden="true" />
                  Profile &amp; Picture
                </Link>
                <Link
                  to="/settings"
                  role="menuitem"
                  onClick={() => setAccountOpen(false)}
                  className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[#111214] hover:bg-stone-100 transition-colors"
                >
                  <Settings className="w-4 h-4 text-stone-500" aria-hidden="true" />
                  Settings &amp; Privacy
                </Link>
                <div className="my-1 border-t border-[#f1f0ec]" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-rose-700 hover:bg-rose-50 cursor-pointer transition-colors font-medium"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
