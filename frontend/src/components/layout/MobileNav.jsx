import { AlertCircle, CreditCard, GraduationCap, LayoutDashboard, PlusCircle } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { usePermissions } from '../../hooks/usePermissions';

export function MobileNav() {
  const { canViewPayments } = usePermissions();

  const items = [
    { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/students', label: 'Students', icon: GraduationCap },
    { path: '/add-payment', label: 'Add Fee', icon: PlusCircle },
    canViewPayments
      ? { path: '/payments', label: 'Payments', icon: CreditCard }
      : { path: '/batches', label: 'Batches', icon: AlertCircle },
  ];

  return (
    <nav
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200/90 px-2 py-1.5 grid grid-cols-4 gap-1 shadow-[0_-4px_20px_rgba(15,23,42,0.06)]"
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
                  ? 'text-indigo-700 bg-indigo-50/90 font-semibold'
                  : 'text-slate-500 hover:text-slate-900'
              }`
            }
          >
            <Icon className="w-4 h-4 mb-0.5" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
