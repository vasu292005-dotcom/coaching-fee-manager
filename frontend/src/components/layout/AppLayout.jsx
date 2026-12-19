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
    <div className="min-h-screen flex bg-white text-slate-900">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col bg-white">
        <Header
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-8 max-w-7xl w-full mx-auto bg-white">
          {apiError && (
            <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                <span>{apiError}</span>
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
            <Outlet context={{ searchQuery }} />
          )}
        </main>
      </div>

      <MobileNav />
      <ToastContainer />
    </div>
  );
}
