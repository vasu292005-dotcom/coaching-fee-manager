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

export function Sidebar({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile }) {
  const { settings } = useCoachingData();
  const permissions = usePermissions();

  const visibleNavItems = SIDEBAR_NAV_ITEMS.filter(
    (item) => !item.permission || permissions[item.permission],
  );

  const renderSidebarBody = (isMobileDrawer = false) => (
    <div className="flex flex-col h-full bg-slate-900 text-slate-200 border-r border-slate-800">
      {/* Brand / Logo */}
      <div className="h-16 flex items-center justify-between px-4 border-b border-slate-800 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-xs">
            CF
          </div>
          {(!collapsed || isMobileDrawer) && (
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">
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
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Primary navigation">
        {visibleNavItems.map((item) => {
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
                `group flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-slate-800 text-white shadow-xs ring-1 ring-slate-700/80'
                    : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 transition-colors ${
                        isActive
                          ? isPendingFees
                            ? 'text-red-400'
                            : isAddPayment
                              ? 'text-emerald-400'
                              : 'text-white'
                          : 'text-slate-400 group-hover:text-slate-200'
                      }`}
                    />
                    {(!collapsed || isMobileDrawer) && (
                      <span className="truncate">{item.label}</span>
                    )}
                  </div>

                  {(!collapsed || isMobileDrawer) && isActive && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        isPendingFees ? 'bg-red-400' : 'bg-emerald-400'
                      }`}
                    />
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Bottom Session Info */}
      {(!collapsed || isMobileDrawer) && (
        <div className="p-3.5 border-t border-slate-800 bg-slate-950/40">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Session {settings.academicSession}</span>
            <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Active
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
          collapsed ? 'w-[74px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderSidebarBody(false)}</div>
      </aside>

      {/* Mobile Collapsible Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{renderSidebarBody(true)}</div>
        </div>
      )}
    </>
  );
}
