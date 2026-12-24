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
import { NavLink } from 'react-router-dom';
import { SIDEBAR_NAV_ITEMS } from '../../config/navigation';
import { useCoachingData } from '../../hooks/useCoachingData';
import { usePermissions } from '../../hooks/usePermissions';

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
  const { settings } = useCoachingData();
  const permissions = usePermissions();

  const visibleNavItems = SIDEBAR_NAV_ITEMS.filter(
    (item) => !item.permission || permissions[item.permission],
  );
  const visibleMap = new Map(visibleNavItems.map((item) => [item.path, item]));

  const renderNavItem = (item, isMobileDrawer) => {
    const Icon = ICON_MAP[item.icon] || LayoutDashboard;
    const isPendingFees = item.path === '/pending-fees';
    const isAddPayment = item.path === '/add-payment';

    return (
      <NavLink
        key={item.path}
        to={item.path}
        onClick={isMobileDrawer ? onCloseMobile : undefined}
        title={collapsed && !isMobileDrawer ? item.label : undefined}
        className={({ isActive }) =>
          `group relative flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-all duration-150 ${
            collapsed && !isMobileDrawer ? 'justify-center px-2' : ''
          } ${
            isActive
              ? 'bg-white/[0.09] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] ring-1 ring-white/10'
              : 'text-slate-400 hover:bg-white/[0.045] hover:text-slate-100'
          }`
        }
      >
        {({ isActive }) => (
          <>
            {isActive && (!collapsed || isMobileDrawer) && (
              <span
                className={`absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full ${
                  isPendingFees
                    ? 'bg-rose-400'
                    : isAddPayment
                      ? 'bg-emerald-400'
                      : 'bg-indigo-400'
                }`}
              />
            )}
            <div className="flex items-center gap-2.5 min-w-0">
              <Icon
                className={`w-4 h-4 shrink-0 transition-colors ${
                  isActive
                    ? isPendingFees
                      ? 'text-rose-400'
                      : isAddPayment
                        ? 'text-emerald-400'
                        : 'text-indigo-300'
                    : 'text-slate-400 group-hover:text-slate-200'
                }`}
              />
              {(!collapsed || isMobileDrawer) && <span className="truncate">{item.label}</span>}
            </div>

            {(!collapsed || isMobileDrawer) && isAddPayment && (
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${
                  isActive
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-emerald-500/10 text-emerald-400/90'
                }`}
              >
                AI
              </span>
            )}
          </>
        )}
      </NavLink>
    );
  };

  const renderSidebarBody = (isMobileDrawer = false) => (
    <div className="flex flex-col h-full bg-[#0b1120] text-slate-200 border-r border-slate-800/80">
      {/* Brand / Logo */}
      <div className="h-15 flex items-center justify-between px-4 border-b border-slate-800/80 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-indigo-600 text-white flex items-center justify-center font-bold font-display text-xs shrink-0 shadow-[0_2px_8px_rgba(79,70,229,0.4)] ring-1 ring-white/15">
            CF
          </div>
          {(!collapsed || isMobileDrawer) && (
            <div className="min-w-0">
              <p className="text-[13px] font-semibold font-display text-white truncate tracking-[-0.01em]">
                {settings.centreName || 'Coaching Fee Manager'}
              </p>
              <p className="text-[11px] text-slate-400 truncate">Class 11th &amp; 12th</p>
            </div>
          )}
        </div>

        {isMobileDrawer ? (
          <button
            type="button"
            onClick={onCloseMobile}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
            aria-label="Close navigation menu"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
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
                <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  {group.label}
                </p>
              )}
              {groupItems.map((item) => renderNavItem(item, isMobileDrawer))}
            </div>
          );
        })}
      </nav>

      {/* Bottom Session Card */}
      {(!collapsed || isMobileDrawer) && (
        <div className="p-3 border-t border-slate-800/80 bg-slate-950/50">
          <div className="rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2.5 flex items-center justify-between text-xs">
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                Academic Session
              </p>
              <p className="text-xs font-medium text-slate-200 mt-0.5 tabular-nums">
                {settings.academicSession || '2026-27'}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 text-[11px] font-medium ring-1 ring-emerald-500/20 shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Live
            </span>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Left Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderSidebarBody(false)}</div>
      </aside>

      {/* Mobile Collapsible Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex animate-fade-in">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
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
