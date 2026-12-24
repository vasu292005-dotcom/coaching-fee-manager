import { LogOut, Menu } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useCoachingData } from '../../hooks/useCoachingData';
import { Badge } from '../common/Badge';

export function Topbar({ onOpenMobileMenu }) {
  const { user, logout } = useAuth();
  const { settings } = useCoachingData();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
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
        <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200">
          <div className="text-right hidden sm:block">
            <p className="text-xs font-semibold text-slate-900 leading-tight">{user?.name}</p>
          </div>
          <Badge variant="teacher">Teacher</Badge>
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
