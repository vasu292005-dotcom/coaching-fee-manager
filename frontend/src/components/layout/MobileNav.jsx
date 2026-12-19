import { AlertCircle, CreditCard, GraduationCap, LayoutDashboard, PlusCircle } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { usePermissions } from '../../hooks/usePermissions';

export function MobileNav() {
  const { canViewPayments } = usePermissions();

  const items = [
    { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/students', label: 'Students', icon: GraduationCap },
    { path: '/add-payment', label: 'Upload', icon: PlusCircle },
    canViewPayments
      ? { path: '/payments', label: 'Payments', icon: CreditCard }
      : { path: '/batches', label: 'Batches', icon: AlertCircle },
  ];

  return (
    <nav
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 px-2 py-1.5 grid grid-cols-4 gap-1"
      aria-label="Mobile quick navigation"
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center py-1 rounded-lg text-[11px] font-medium transition-colors ${
                isActive
                  ? 'text-slate-900 bg-slate-100 font-semibold'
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
