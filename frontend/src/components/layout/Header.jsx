import { Bell, CheckCircle2, LogOut, Menu, ShieldCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { env } from '../../config/env';
import { SIDEBAR_NAV_ITEMS } from '../../config/navigation';
import { useAuth } from '../../hooks/useAuth';
import { Badge } from '../common/Badge';
import { SearchBar } from '../common/SearchBar';

export function Header({ onOpenMobileMenu, searchQuery, onSearchChange }) {
  const { user, logout } = useAuth();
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
    <header className="sticky top-0 z-30 h-15 bg-white/85 backdrop-blur-md border-b border-slate-200/85 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
      {/* Left: Mobile Toggle + Breadcrumb Context */}
      <div className="flex items-center gap-3 min-w-0 shrink-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer transition-colors"
          aria-label="Toggle sidebar menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 min-w-0">
          <span className="font-medium text-slate-400 truncate max-w-[160px]">
            {env.appName}
          </span>
          <span className="text-slate-300">/</span>
          <span className="font-semibold text-slate-900 truncate">
            {currentNav?.label || 'Workspace'}
          </span>
        </div>

        <span className="sm:hidden text-sm font-semibold font-display text-slate-900 truncate">
          {currentNav?.label || env.appName}
        </span>
      </div>

      {/* Center: Global Search Bar */}
      <div className="flex-1 max-w-md mx-2">
        <SearchBar
          value={searchQuery}
          onChange={onSearchChange}
          placeholder="Search students, batches, UTR..."
        />
      </div>

      {/* Right: Notifications & Logged-in Teacher Profile */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <div className="relative" ref={bellRef}>
          <button
            type="button"
            onClick={() => setNotificationsOpen((prev) => !prev)}
            aria-label="Notifications"
            className="relative w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer transition-colors"
          >
            <Bell className="w-[18px] h-[18px]" />
            <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-indigo-600 ring-2 ring-white" />
          </button>

          {notificationsOpen && (
            <div className="animate-modal-in absolute right-0 mt-2 w-80 bg-white rounded-xl border border-slate-200/90 shadow-xl p-4 z-40">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                <p className="text-xs font-semibold text-slate-900">Workspace Status</p>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                  <ShieldCheck className="w-3 h-3" />
                  Protected
                </span>
              </div>
              <div className="divide-y divide-slate-100 text-xs mt-1">
                <div className="py-2.5 flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-slate-900">Teacher workspace isolated</p>
                    <p className="text-slate-500 mt-0.5 leading-relaxed">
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
        <div className="flex items-center gap-2.5 pl-2.5 sm:pl-3.5 border-l border-slate-200/80">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-slate-800 to-slate-950 text-white text-xs font-semibold flex items-center justify-center shrink-0 ring-2 ring-slate-100">
            {initials}
          </div>
          <div className="hidden md:block text-left leading-tight">
            <p className="text-xs font-semibold text-slate-900 truncate max-w-[140px]">
              {user?.name || 'Teacher'}
            </p>
            <div className="mt-0.5">
              <Badge variant="teacher" showDot={false} className="text-[10px] py-0 px-1.5">
                Teacher
              </Badge>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
