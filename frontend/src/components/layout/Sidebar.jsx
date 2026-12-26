import {
  AlertCircle,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  GraduationCap,
  Layers,
  LayoutDashboard,
  PlusCircle,
  Settings,
  X,
} from 'lucide-react';
import { useMemo } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { SIDEBAR_NAV_ITEMS } from '../../config/navigation';
import { useAuth } from '../../hooks/useAuth';
import { useCoachingData } from '../../hooks/useCoachingData';
import { usePermissions } from '../../hooks/usePermissions';
import { computePendingDues } from '../../utils/feeCalculator';
import { AppLogo } from '../common/AppLogo';
import { TeacherAvatar } from '../common/TeacherAvatar';

const ICON_MAP = {
  LayoutDashboard,
  GraduationCap,
  Layers,
  CreditCard,
  PlusCircle,
  AlertCircle,
  BarChart3,
  Settings,
};

const NAV_GROUPS = [
  { id: 'overview', label: 'Overview', paths: ['/dashboard'] },
  { id: 'academics', label: 'Academics', paths: ['/students', '/batches'] },
  { id: 'finance', label: 'Fee Desk', paths: ['/add-payment', '/payments', '/pending-fees'] },
  { id: 'workspace', label: 'Analytics & Setup', paths: ['/reports', '/settings'] },
];

export function Sidebar({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile }) {
  const { user } = useAuth();
  const { settings, students, batches, payments } = useCoachingData();
  const permissions = usePermissions();

  const liveCounts = useMemo(() => {
    const pendingDuesCount = computePendingDues(
      students,
      batches,
      payments,
      settings.monthlyDueDay,
    ).length;
    const needsVerificationCount = payments.filter(
      (p) => p.status === 'needs_verification',
    ).length;
    return { pendingDuesCount, needsVerificationCount };
  }, [students, batches, payments, settings.monthlyDueDay]);

  const visibleNavItems = SIDEBAR_NAV_ITEMS.filter(
    (item) => !item.permission || permissions[item.permission],
  );
  const visibleMap = new Map(visibleNavItems.map((item) => [item.path, item]));

  const renderNavItem = (item, isMobileDrawer) => {
    const Icon = ICON_MAP[item.icon] || LayoutDashboard;
    const isPendingFees = item.path === '/pending-fees';
    const isPayments = item.path === '/payments';
    const isAddPayment = item.path === '/add-payment';

    const badgeCount = isPendingFees
      ? liveCounts.pendingDuesCount
      : isPayments
        ? liveCounts.needsVerificationCount
        : 0;

    return (
      <NavLink
        key={item.path}
        to={item.path}
        onClick={isMobileDrawer ? onCloseMobile : undefined}
        title={collapsed && !isMobileDrawer ? item.label : undefined}
        className={({ isActive }) =>
          `group relative flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-[13px] font-medium transition-all duration-150 ${
            collapsed && !isMobileDrawer ? 'justify-center px-2' : ''
          } ${
            isActive
              ? 'bg-white text-[#111214] shadow-[0_1px_2px_rgba(17,18,20,0.06)] ring-1 ring-[#e2e1dc]'
              : 'text-stone-600 hover:bg-[#eaeae5]/70 hover:text-[#111214]'
          }`
        }
      >
        {({ isActive }) => (
          <>
            <div className="flex items-center gap-2.5 min-w-0">
              <Icon
                className={`w-[16px] h-[16px] shrink-0 transition-colors ${
                  isActive
                    ? isPendingFees
                      ? 'text-rose-600'
                      : isAddPayment
                        ? 'text-emerald-700'
                        : 'text-[#111214]'
                    : 'text-stone-500 group-hover:text-[#111214]'
                }`}
              />
              {(!collapsed || isMobileDrawer) && <span className="truncate">{item.label}</span>}
            </div>

            {(!collapsed || isMobileDrawer) && (
              <>
                {isAddPayment && (
                  <span
                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${
                      isActive
                        ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-600/20'
                        : 'bg-[#e9e8e3] text-stone-600'
                    }`}
                  >
                    AI
                  </span>
                )}
                {badgeCount > 0 && (
                  <span
                    className={`text-[11px] font-semibold tabular-nums px-1.5 py-0.5 rounded-md ${
                      isPendingFees
                        ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-600/15'
                        : 'bg-amber-50 text-amber-800 ring-1 ring-amber-600/20'
                    }`}
                  >
                    {badgeCount}
                  </span>
                )}
              </>
            )}
          </>
        )}
      </NavLink>
    );
  };

  const renderSidebarBody = (isMobileDrawer = false) => (
    <div className="flex flex-col h-full bg-[#f3f3f0] text-[#111214] border-r border-[#e6e5e0]">
      {/* Brand / Logo */}
      <div className="h-15 flex items-center justify-between px-3.5 border-b border-[#e6e5e0] shrink-0">
        <Link
          to="/dashboard"
          onClick={isMobileDrawer ? onCloseMobile : undefined}
          aria-label="Go to Dashboard"
          className="flex items-center gap-2.5 min-w-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111214]"
        >
          <AppLogo size="md" />
          {(!collapsed || isMobileDrawer) && (
            <div className="min-w-0">
              <p className="text-[13px] font-semibold font-display text-[#111214] truncate tracking-[-0.015em]">
                {settings.centreName || 'Coaching Fee Manager'}
              </p>
              <p className="text-[11px] text-stone-600 truncate">Class 11th &amp; 12th</p>
            </div>
          )}
        </Link>

        {isMobileDrawer ? (
          <button
            type="button"
            onClick={onCloseMobile}
            className="p-1.5 rounded-lg text-stone-500 hover:text-[#111214] hover:bg-stone-200/70 cursor-pointer transition-colors"
            aria-label="Close navigation menu"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:flex p-1.5 rounded-lg text-stone-500 hover:text-[#111214] hover:bg-stone-200/70 cursor-pointer transition-colors"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav
        className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
        aria-label="Primary navigation"
      >
        {NAV_GROUPS.map((group) => {
          const groupItems = group.paths.map((p) => visibleMap.get(p)).filter(Boolean);
          if (groupItems.length === 0) return null;

          return (
            <div key={group.id} className="space-y-1">
              {(!collapsed || isMobileDrawer) && (
                <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.07em] text-stone-600">
                  {group.label}
                </p>
              )}
              {groupItems.map((item) => renderNavItem(item, isMobileDrawer))}
            </div>
          );
        })}
      </nav>

      {/* Bottom Teacher Profile & Session Card */}
      <div className="p-3 border-t border-[#e6e5e0] space-y-2.5">
        <Link
          to="/settings#profile"
          onClick={isMobileDrawer ? onCloseMobile : undefined}
          title={collapsed && !isMobileDrawer ? `${user?.name || 'Teacher'} — Profile` : undefined}
          className={`flex items-center gap-2.5 rounded-xl px-2 py-1.5 hover:bg-[#eaeae5]/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111214] ${
            collapsed && !isMobileDrawer ? 'justify-center px-1' : ''
          }`}
        >
          <TeacherAvatar src={user?.avatarUrl} name={user?.name} size="sm" />
          {(!collapsed || isMobileDrawer) && (
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#111214] truncate">
                {user?.name || 'Teacher'}
              </p>
              <p className="text-[11px] text-stone-600 truncate">
                {user?.email || 'Manage profile'}
              </p>
            </div>
          )}
        </Link>

        {(!collapsed || isMobileDrawer) && (
          <div className="rounded-xl bg-white/80 border border-[#e2e1dc] px-3 py-2 flex items-center justify-between text-xs">
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.06em] text-stone-500 font-semibold">
                Academic Session
              </p>
              <p className="text-xs font-semibold text-[#111214] mt-0.5 tabular-nums">
                {settings.academicSession || '2026-27'}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 text-[11px] font-medium ring-1 ring-emerald-600/20 shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
              Active
            </span>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Left Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[70px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderSidebarBody(false)}</div>
      </aside>

      {/* Mobile Collapsible Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex animate-fade-in">
          <div
            className="fixed inset-0 bg-[#0b0c0e]/45 backdrop-blur-[2px]"
            onClick={onCloseMobile}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl">
            {renderSidebarBody(true)}
          </div>
        </div>
      )}
    </>
  );
}
