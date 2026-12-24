import { Component } from 'react';
import { AuthProvider } from './context/AuthContext';
import { CoachingDataProvider } from './context/CoachingDataContext';
import { ToastProvider } from './context/ToastContext';
import { useAuth } from './hooks/useAuth';
import { AppRoutes } from './routes/AppRoutes';

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Unexpected rendering error.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3 text-center">
            <h1 className="text-base font-bold text-slate-900">Something went wrong</h1>
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 cursor-pointer"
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

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <TeacherScopedWorkspace>
          <AppErrorBoundary>
            <AppRoutes />
          </AppErrorBoundary>
        </TeacherScopedWorkspace>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
