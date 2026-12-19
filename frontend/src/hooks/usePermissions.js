import { useAuth } from './useAuth';

/**
 * Centralized UI capability flags derived from authenticated user role & permissions.
 * Backend endpoints and Supabase RLS enforce the authoritative checks.
 */
export function usePermissions() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const isTeacher = user?.role === 'teacher';
  const isActiveStaff = Boolean(user) && (isAdmin || isTeacher);

  const canRecordPayments = isAdmin || (isTeacher && Boolean(user?.canRecordPayments));
  const canViewPayments =
    isAdmin || (isTeacher && Boolean(user?.canViewPayments || user?.canRecordPayments));

  return {
    role: user?.role || 'guest',
    isAdmin,
    isTeacher,
    canViewStudents: isActiveStaff,
    canManageStudents: isAdmin,
    canViewBatches: isActiveStaff,
    canManageBatches: isAdmin,
    canUploadScreenshots: isActiveStaff,
    canAnalyzeScreenshots: isActiveStaff,
    canRecordPayments,
    canViewPayments,
    canManageFeeObligations: isAdmin,
    canViewReports: isAdmin,
    canManageSettings: isAdmin,
    canManageTeachers: isAdmin,
  };
}
