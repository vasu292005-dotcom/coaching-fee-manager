import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useCoachingData } from '../../hooks/useCoachingData';
import { Button } from '../common/Button';
import { CommandMenu } from '../common/CommandMenu';
import { LoadingState } from '../common/LoadingState';
import { ToastContainer } from '../common/ToastContainer';
import { Header } from './Header';
import { MobileNav } from './MobileNav';
import { Sidebar } from './Sidebar';

export function AppLayout() {
  const { isLoading, apiError, refreshData } = useCoachingData();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="min-h-screen flex bg-[#f7f7f5] text-[#111214] overflow-x-clip">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <Header
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenCommandMenu={() => setCommandOpen(true)}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 lg:pb-12 max-w-[1400px] w-full mx-auto focus:outline-none"
        >
          {apiError && (
            <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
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

      <CommandMenu
        isOpen={commandOpen}
        onClose={() => setCommandOpen(false)}
        onApplySearch={setSearchQuery}
      />
      <MobileNav onOpenMobileMenu={() => setMobileMenuOpen(true)} />
      <ToastContainer />
    </div>
  );
}
