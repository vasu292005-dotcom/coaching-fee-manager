import { Navigate, useLocation } from 'react-router-dom';
import { LoadingState } from '../components/common/LoadingState';
import { useAuth } from '../hooks/useAuth';
import { usePermissions } from '../hooks/usePermissions';

export function ProtectedRoute({ allowedRoles, requiredPermission, children }) {
  const { isAuthenticated, authLoading, user } = useAuth();
  const permissions = usePermissions();
  const location = useLocation();

  if (authLoading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <LoadingState message="Verifying Supabase session..." />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  if (requiredPermission && !permissions[requiredPermission]) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
