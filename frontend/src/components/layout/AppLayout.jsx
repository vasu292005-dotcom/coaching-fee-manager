import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useCoachingData } from '../../hooks/useCoachingData';
import { Button } from '../common/Button';
import { LoadingState } from '../common/LoadingState';
import { ToastContainer } from '../common/ToastContainer';
import { Header } from './Header';
import { MobileNav } from './MobileNav';
import { Sidebar } from './Sidebar';

export function AppLayout() {
  const { isLoading, apiError, refreshData } = useCoachingData();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <Header
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-7 pb-24 lg:pb-10 max-w-[1440px] w-full mx-auto">
          {apiError && (
            <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-rose-50 border border-rose-200/90 text-xs text-rose-800 shadow-xs">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span className="font-medium">{apiError}</span>
              </div>
              <Button size="sm" variant="secondary" onClick={() => refreshData()}>
                <RefreshCw className="w-3.5 h-3.5" />
                Retry Sync
              </Button>
            </div>
          )}

          {isLoading ? (
            <div className="space-y-6">
              <LoadingState variant="cards" />
              <LoadingState variant="table" rows={6} />
            </div>
          ) : (
            <div className="animate-fade-in">
              <Outlet context={{ searchQuery }} />
            </div>
          )}
        </main>
      </div>

      <MobileNav />
      <ToastContainer />
    </div>
  );
}
