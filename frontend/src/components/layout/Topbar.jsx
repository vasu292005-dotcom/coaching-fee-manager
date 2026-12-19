import { ArrowLeftRight, LogOut, Menu } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useCoachingData } from '../../hooks/useCoachingData';
import { useToast } from '../../hooks/useToast';
import { Badge } from '../common/Badge';

export function Topbar({ onOpenMobileMenu }) {
  const { user, logout, switchDemoUser } = useAuth();
  const { users, settings } = useCoachingData();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const handleQuickRoleToggle = () => {
    const target =
      user?.role === 'admin'
        ? users.find((u) => u.role === 'teacher' && u.status === 'active')
        : users.find((u) => u.role === 'admin');

    if (!target) return;
    switchDemoUser(target);
    addToast({
      type: 'info',
      title: `Switched to ${target.name}`,
      message: `Viewing app as ${target.role === 'admin' ? 'Owner / Admin' : 'Teacher'}`,
    });
    navigate('/dashboard');
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
          <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-medium">
            AY {settings.academicSession}
          </span>
          <span className="hidden md:inline">·</span>
          <span className="hidden md:inline truncate">Class 11th &amp; 12th Management</span>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={handleQuickRoleToggle}
          title="Quickly preview Owner vs Teacher view"
          className="hidden sm:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 cursor-pointer"
        >
          <ArrowLeftRight className="w-3.5 h-3.5 text-indigo-600" />
          <span>{user?.role === 'admin' ? 'Preview Teacher' : 'Switch to Owner'}</span>
        </button>

        <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200">
          <div className="text-right hidden sm:block">
            <p className="text-xs font-semibold text-slate-900 leading-tight">{user?.name}</p>
            <p className="text-[11px] text-slate-500 leading-tight">{user?.designation}</p>
          </div>
          <Badge variant={user?.role}>{user?.role === 'admin' ? 'Owner' : 'Teacher'}</Badge>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
            aria-label="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
