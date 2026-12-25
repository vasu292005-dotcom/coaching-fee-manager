import { AlertCircle, CreditCard, GraduationCap, LayoutDashboard, Menu, PlusCircle } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { usePermissions } from '../../hooks/usePermissions';

export function MobileNav({ onOpenMobileMenu }) {
  const { canViewPayments } = usePermissions();

  const items = [
    { path: '/dashboard', label: 'Overview', icon: LayoutDashboard },
    { path: '/students', label: 'Students', icon: GraduationCap },
    { path: '/add-payment', label: 'Add Fee', icon: PlusCircle },
    canViewPayments
      ? { path: '/payments', label: 'Payments', icon: CreditCard }
      : { path: '/batches', label: 'Batches', icon: AlertCircle },
  ];

  return (
    <nav
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#fafaf8]/95 backdrop-blur-md border-t border-[#e6e5e0] px-1.5 py-1.5 grid grid-cols-5 gap-1 shadow-[0_-4px_20px_rgba(17,18,20,0.06)]"
      aria-label="Mobile quick navigation"
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center min-h-[46px] py-1 rounded-xl text-[11px] font-medium transition-all ${
                isActive
                  ? 'text-[#111214] bg-white ring-1 ring-[#e2e1dc] shadow-2xs font-semibold'
                  : 'text-stone-600 hover:text-[#111214]'
              }`
            }
          >
            <Icon className="w-4 h-4 mb-0.5" aria-hidden="true" />
            <span className="truncate max-w-full px-0.5">{item.label}</span>
          </NavLink>
        );
      })}
      <button
        type="button"
        onClick={onOpenMobileMenu}
        aria-label="Open full navigation menu"
        className="flex flex-col items-center justify-center min-h-[46px] py-1 rounded-xl text-[11px] font-medium text-stone-600 hover:text-[#111214] hover:bg-white/70 cursor-pointer transition-all"
      >
        <Menu className="w-4 h-4 mb-0.5" aria-hidden="true" />
        <span>Menu</span>
      </button>
    </nav>
  );
}
