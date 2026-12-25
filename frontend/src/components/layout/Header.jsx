import { Bell, CheckCircle2, Command, LogOut, Menu, ShieldCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { env } from '../../config/env';
import { SIDEBAR_NAV_ITEMS } from '../../config/navigation';
import { useAuth } from '../../hooks/useAuth';
import { useFeatureFlags } from '../../hooks/useFeatureFlags';
import { toMailtoHref } from '../../utils/validators';
import { AppLogo } from '../common/AppLogo';
import { Badge } from '../common/Badge';
import { SearchBar } from '../common/SearchBar';
import { ThemeToggle } from '../common/ThemeToggle';

export function Header({
  onOpenMobileMenu,
  onOpenCommandMenu,
  searchQuery,
  onSearchChange,
}) {
  const { user, logout } = useAuth();
  const { flags } = useFeatureFlags();
  const navigate = useNavigate();
  const location = useLocation();

  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const bellRef = useRef(null);

  useEffect(() => {
    if (!notificationsOpen) return undefined;
    const handleOutside = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) {
        setNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [notificationsOpen]);

  const currentNav = SIDEBAR_NAV_ITEMS.find((item) => location.pathname.startsWith(item.path));

  const initials = String(user?.name || 'T')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-30 h-15 bg-[#f7f7f5]/90 backdrop-blur-md border-b border-[#e6e5e0] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
      {/* Left: Mobile Toggle + Breadcrumb Context */}
      <div className="flex items-center gap-3 min-w-0 shrink-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 -ml-2 rounded-lg text-stone-600 hover:text-[#111214] hover:bg-stone-200/60 cursor-pointer transition-colors"
          aria-label="Toggle sidebar menu"
        >
          <Menu className="w-5 h-5" />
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
          <span className="sm:hidden text-sm font-semibold font-display text-[#111214] truncate">
            {currentNav?.label || env.appName}
          </span>
        </Link>
      </div>

      {/* Center: Global Filter Bar + Quick Command Trigger */}
      <div className="flex-1 max-w-md mx-2 flex items-center gap-2">
        <SearchBar
          value={searchQuery}
          onChange={onSearchChange}
          placeholder="Filter current view..."
          className="flex-1"
        />
        {onOpenCommandMenu && (
          <button
            type="button"
            onClick={onOpenCommandMenu}
            title="Quick jump (Ctrl+K)"
            aria-label="Open command menu"
            className="hidden md:inline-flex items-center gap-1 h-9 px-2.5 rounded-lg bg-white border border-[#e2e1dc] text-[11px] font-mono text-stone-500 hover:text-[#111214] hover:border-[#cfcec7] cursor-pointer transition-colors shrink-0"
          >
            <Command className="w-3 h-3" />
            <span>K</span>
          </button>
        )}
      </div>

      {/* Right: Staging Tag, Theme Wipe Toggle, Notifications & Logged-in Teacher Profile */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        {env.isStaging && (
          <span
            className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-300"
            title="Staging Preview Environment"
          >
            Staging
          </span>
        )}
        {flags.darkModeWipe && <ThemeToggle />}

        <div className="relative" ref={bellRef}>
          <button
            type="button"
            onClick={() => setNotificationsOpen((prev) => !prev)}
            aria-label="Notifications"
            className="relative w-9 h-9 rounded-lg flex items-center justify-center text-stone-600 hover:text-[#111214] hover:bg-stone-200/60 cursor-pointer transition-colors"
          >
            <Bell className="w-[17px] h-[17px]" />
            <span className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-emerald-600 ring-2 ring-[#f7f7f5]" />
          </button>

          {notificationsOpen && (
            <div className="animate-modal-in absolute right-0 mt-2 w-80 bg-white rounded-2xl border border-[#dfded8] shadow-[0_20px_50px_-12px_rgba(17,18,20,0.2)] p-4 z-40">
              <div className="flex items-center justify-between pb-2.5 border-b border-[#ecebe6]">
                <p className="text-xs font-semibold text-[#111214]">Workspace Security</p>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md ring-1 ring-emerald-600/20">
                  <ShieldCheck className="w-3 h-3" />
                  Protected
                </span>
              </div>
              <div className="divide-y divide-[#f1f0ec] text-xs mt-1">
                <div className="py-2.5 flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-[#111214]">Teacher workspace isolated</p>
                    <p className="text-stone-500 mt-0.5 leading-relaxed">
                      All students, fee allocations, and screenshots are scoped strictly to your
                      verified teacher account.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Teacher Profile + Sign Out */}
        <div className="flex items-center gap-2.5 pl-2.5 sm:pl-3.5 border-l border-[#e2e1dc]">
          <div className="w-8 h-8 rounded-full bg-[#111214] text-white text-xs font-semibold flex items-center justify-center shrink-0">
            {initials}
          </div>
          <div className="hidden md:block text-left leading-tight">
            <p className="text-xs font-semibold text-[#111214] truncate max-w-[140px]">
              {user?.name || 'Teacher'}
            </p>
            <div className="mt-0.5 flex items-center gap-1.5">
              <Badge variant="teacher" showDot={false} className="text-[10px] py-0 px-1.5">
                Teacher
              </Badge>
              {user?.email && (
                <a
                  href={toMailtoHref(user.email)}
                  className="text-[11px] text-stone-600 hover:text-[#111214] underline underline-offset-2 truncate max-w-[140px]"
                  title={`Email ${user.email}`}
                >
                  {user.email}
                </a>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-stone-500 hover:text-rose-700 hover:bg-rose-50 cursor-pointer transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
