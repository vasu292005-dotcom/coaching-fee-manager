import { ArrowLeftRight, Bell, GraduationCap, LogOut, Menu } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { env } from '../../config/env';
import { useAuth } from '../../hooks/useAuth';
import { useCoachingData } from '../../hooks/useCoachingData';
import { useToast } from '../../hooks/useToast';
import { Badge } from '../common/Badge';
import { SearchBar } from '../common/SearchBar';

export function Header({ onOpenMobileMenu, searchQuery, onSearchChange }) {
  const { user, logout, switchDemoUser } = useAuth();
  const { users } = useCoachingData();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const initials = String(user?.name || 'U')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleToggleRole = () => {
    const activeAccounts = users.filter((u) => u.status === 'active' && u.isActive !== false);
    const currentIndex = activeAccounts.findIndex((u) => u.id === user?.id);
    const target = activeAccounts[(currentIndex + 1) % activeAccounts.length];
    if (!target) return;
    switchDemoUser(target);
    addToast({
      type: 'info',
      title: `Switched to ${target.name}`,
      message:
        target.role === 'admin'
          ? 'Administrator'
          : target.canRecordPayments
            ? 'Teacher (Payment Recording Enabled)'
            : 'Teacher (Screenshot Upload Only)',
    });
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-3">
      {/* Left: Mobile Sidebar Toggle + Application Logo & Name */}
      <div className="flex items-center gap-3 min-w-0 shrink-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
          aria-label="Toggle sidebar menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
            <GraduationCap className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="hidden sm:block min-w-0">
            <p className="text-sm font-bold text-slate-900 leading-tight truncate">
              {env.appName}
            </p>
            <p className="text-[11px] text-slate-500 leading-tight truncate">
              SaaS Admin Portal
            </p>
          </div>
        </div>
      </div>

      {/* Center: Global Search Bar */}
      <div className="flex-1 max-w-md mx-2">
        <SearchBar
          value={searchQuery}
          onChange={onSearchChange}
          placeholder="Search students, batches, or fees..."
        />
      </div>

      {/* Right: Notifications, Logged-in User Profile & User Role */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {!env.isSupabaseConfigured && (
          <button
            type="button"
            onClick={handleToggleRole}
            title="Cycle Demo Admin / Teacher accounts"
            className="hidden md:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-slate-500" />
            <span>Switch Demo Role</span>
          </button>
        )}

        {/* Notification Bell */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setNotificationsOpen((prev) => !prev)}
            aria-label="Notifications"
            className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-600 ring-2 ring-white" />
          </button>

          {notificationsOpen && (
            <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl border border-slate-200 shadow-lg p-3 z-40">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <p className="text-xs font-semibold text-slate-900">Notifications</p>
                <span className="text-[11px] text-slate-500">Demo alerts</span>
              </div>
              <div className="divide-y divide-slate-100 text-xs mt-1">
                <div className="py-2">
                  <p className="font-medium text-emerald-700">Payment received (₹4,500)</p>
                  <p className="text-slate-500 mt-0.5">WhatsApp UPI screenshot queued.</p>
                </div>
                <div className="py-2">
                  <p className="font-medium text-red-600">Pending fees reminder</p>
                  <p className="text-slate-500 mt-0.5">3 students overdue for Nov 2026.</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* User Profile + Role */}
        <div className="flex items-center gap-2.5 pl-2 sm:pl-3 border-l border-slate-200">
          <div className="w-8 h-8 rounded-full bg-slate-900 text-white text-xs font-semibold flex items-center justify-center shrink-0">
            {initials}
          </div>
          <div className="hidden sm:block text-left">
            <p className="text-xs font-semibold text-slate-900 leading-tight">{user?.name}</p>
            <div className="mt-0.5">
              <Badge variant={user?.role} className="text-[10px] py-0 px-2">
                {user?.role === 'admin' ? 'Administrator' : 'Teacher'}
              </Badge>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
            className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
