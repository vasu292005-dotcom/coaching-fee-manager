import { AuthProvider } from './context/AuthContext';
import { CoachingDataProvider } from './context/CoachingDataContext';
import { ToastProvider } from './context/ToastContext';
import { AppRoutes } from './routes/AppRoutes';

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <CoachingDataProvider>
          <AppRoutes />
        </CoachingDataProvider>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
