import { Suspense, lazy } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { LoadingState } from '../components/common/LoadingState';
import { AppLayout } from '../components/layout/AppLayout';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { ProtectedRoute } from './ProtectedRoute';

const LandingPage = lazy(() =>
  import('../pages/LandingPage').then((m) => ({ default: m.LandingPage })),
);
const JoinBatchPage = lazy(() =>
  import('../pages/JoinBatchPage').then((m) => ({ default: m.JoinBatchPage })),
);
const LoginPage = lazy(() =>
  import('../pages/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const DashboardPage = lazy(() =>
  import('../pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const StudentsPage = lazy(() =>
  import('../pages/StudentsPage').then((m) => ({ default: m.StudentsPage })),
);
const BatchesPage = lazy(() =>
  import('../pages/BatchesPage').then((m) => ({ default: m.BatchesPage })),
);
const AddPaymentPage = lazy(() =>
  import('../pages/AddPaymentPage').then((m) => ({ default: m.AddPaymentPage })),
);
const PaymentsPage = lazy(() =>
  import('../pages/PaymentsPage').then((m) => ({ default: m.PaymentsPage })),
);
const PendingFeesPage = lazy(() =>
  import('../pages/PendingFeesPage').then((m) => ({ default: m.PendingFeesPage })),
);
const ReportsPage = lazy(() =>
  import('../pages/ReportsPage').then((m) => ({ default: m.ReportsPage })),
);
const StaffAndSettingsPage = lazy(() =>
  import('../pages/StaffAndSettingsPage').then((m) => ({ default: m.StaffAndSettingsPage })),
);
const LegalDocumentPage = lazy(() =>
  import('../pages/LegalDocumentPage').then((m) => ({ default: m.LegalDocumentPage })),
);
const NotFoundPage = lazy(() =>
  import('../pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
);

function RouteSuspenseFallback() {
  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-[1400px] w-full mx-auto">
      <LoadingState variant="cards" />
      <LoadingState variant="table" rows={5} />
    </div>
  );
}

export function AppRoutes() {
  useDocumentMeta();
  const location = useLocation();
  const joinToken = new URLSearchParams(location.search).get('join');

  // Support `/?join=<token>` directly on the root route so Vercel never returns a 404.
  if (joinToken && joinToken.trim()) {
    return (
      <Suspense fallback={<RouteSuspenseFallback />}>
        <JoinBatchPage tokenOverride={joinToken.trim()} />
      </Suspense>
    );
  }

  return (
    <Suspense fallback={<RouteSuspenseFallback />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/join/:token" element={<JoinBatchPage />} />
        <Route path="/privacy-policy" element={<LegalDocumentPage docType="privacy" />} />
        <Route path="/terms-of-service" element={<LegalDocumentPage docType="terms" />} />
        <Route path="/cookie-policy" element={<LegalDocumentPage docType="cookies" />} />
        <Route path="/data-deletion" element={<LegalDocumentPage docType="deletion" />} />

        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="students" element={<StudentsPage />} />
          <Route path="batches" element={<BatchesPage />} />
          <Route path="add-payment" element={<AddPaymentPage />} />
          <Route path="payments" element={<PaymentsPage />} />
          <Route path="pending-fees" element={<PendingFeesPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="settings" element={<StaffAndSettingsPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
