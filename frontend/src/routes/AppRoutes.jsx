import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '../components/layout/AppLayout';
import { AddPaymentPage } from '../pages/AddPaymentPage';
import { BatchesPage } from '../pages/BatchesPage';
import { DashboardPage } from '../pages/DashboardPage';
import { LoginPage } from '../pages/LoginPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { PaymentsPage } from '../pages/PaymentsPage';
import { PendingFeesPage } from '../pages/PendingFeesPage';
import { ReportsPage } from '../pages/ReportsPage';
import { StaffAndSettingsPage } from '../pages/StaffAndSettingsPage';
import { StudentsPage } from '../pages/StudentsPage';
import { ProtectedRoute } from './ProtectedRoute';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="students" element={<StudentsPage />} />
        <Route path="batches" element={<BatchesPage />} />
        <Route path="add-payment" element={<AddPaymentPage />} />
        <Route
          path="payments"
          element={
            <ProtectedRoute requiredPermission="canViewPayments">
              <PaymentsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="pending-fees"
          element={
            <ProtectedRoute requiredPermission="canViewPayments">
              <PendingFeesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="reports"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <ReportsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="settings"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <StaffAndSettingsPage />
            </ProtectedRoute>
          }
        />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
