import { Component } from 'react';
import { CookieConsentBanner } from './components/compliance/CookieConsentBanner';
import { LegalFooter } from './components/compliance/LegalFooter';
import { AuthProvider } from './context/AuthContext';
import { CoachingDataProvider } from './context/CoachingDataContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { useAuth } from './hooks/useAuth';
import { AppRoutes } from './routes/AppRoutes';
import { errorTracker } from './services/errorTracker';

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Unexpected rendering error.' };
  }

  componentDidCatch(error, info) {
    errorTracker.captureError(error, {
      source: 'AppErrorBoundary',
      componentStack: info?.componentStack?.slice(0, 200),
    });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#f7f7f5] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-2xl border border-[#e6e5e0] p-6 shadow-sm space-y-3 text-center">
            <h1 className="text-base font-bold text-[#111214]">Something went wrong</h1>
            <p className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg p-3">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-4 py-2 rounded-lg bg-[#111214] text-white text-xs font-medium hover:bg-[#24262b] cursor-pointer"
            >
              Try Again
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function TeacherScopedWorkspace({ children }) {
  const { user } = useAuth();
  return <CoachingDataProvider key={user?.id || 'guest'}>{children}</CoachingDataProvider>;
}

/**
 * Main application entrypoint:
 * - Mounts Auth, CoachingData, and Toast providers
 * - Exposes global Privacy Policy, Terms of Service, Cookie Policy, and Data Deletion footer
 * - Renders accessible, dark-pattern-free CookieConsentBanner across all routes
 */
export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <TeacherScopedWorkspace>
            <AppErrorBoundary>
              <div className="min-h-screen flex flex-col bg-[#f7f7f5]">
                <a
                  href="#main-content"
                  className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#111214] focus:text-white focus:text-xs focus:font-semibold focus:shadow-lg"
                >
                  Skip to main content
                </a>

                <div className="flex-1 flex flex-col">
                  <AppRoutes />
                </div>

                <LegalFooter className="pb-20 lg:pb-4" />
                <CookieConsentBanner />
              </div>
            </AppErrorBoundary>
          </TeacherScopedWorkspace>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
