import { useAuth } from './useAuth';

/**
 * Capability flags for authenticated teachers.
 * Every verified user is an independent teacher managing their own workspace.
 * Data isolation is enforced by FastAPI ownership checks and Supabase RLS.
 */
export function usePermissions() {
  const { user, isAuthenticated } = useAuth();
  const isActiveTeacher = Boolean(isAuthenticated && user && user.isActive !== false);

  return {
    role: 'teacher',
    isTeacher: isActiveTeacher,
    canViewStudents: isActiveTeacher,
    canManageStudents: isActiveTeacher,
    canViewBatches: isActiveTeacher,
    canManageBatches: isActiveTeacher,
    canUploadScreenshots: isActiveTeacher,
    canAnalyzeScreenshots: isActiveTeacher,
    canRecordPayments: isActiveTeacher,
    canViewPayments: isActiveTeacher,
    canManageFeeObligations: isActiveTeacher,
    canViewReports: isActiveTeacher,
    canManageSettings: isActiveTeacher,
  };
}
