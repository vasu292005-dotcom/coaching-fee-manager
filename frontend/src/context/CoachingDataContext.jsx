import { useCallback, useEffect, useState } from 'react';
import { CoachingDataContext } from './contextInstances';
import { env } from '../config/env';
import { MOCK_ACTIVITY } from '../data/mockActivity';
import { MOCK_BATCHES } from '../data/mockBatches';
import { MOCK_PAYMENTS } from '../data/mockPayments';
import { MOCK_SCHEDULES } from '../data/mockSchedules';
import { MOCK_SCREENSHOTS } from '../data/mockScreenshots';
import { MOCK_STUDENTS } from '../data/mockStudents';
import { DEFAULT_CENTRE_SETTINGS, MOCK_USERS } from '../data/mockUsers';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { batchService } from '../services/batchService';
import { feeService } from '../services/feeService';
import { reportService } from '../services/reportService';
import { scheduleService } from '../services/scheduleService';
import { studentService } from '../services/studentService';

const DATA_STORAGE_KEY = 'cfm_coaching_data_v7';

function getDefaultData() {
  return {
    users: MOCK_USERS,
    batches: MOCK_BATCHES,
    schedules: MOCK_SCHEDULES,
    students: MOCK_STUDENTS,
    payments: MOCK_PAYMENTS,
    screenshots: MOCK_SCREENSHOTS,
    activities: MOCK_ACTIVITY,
    settings: DEFAULT_CENTRE_SETTINGS,
  };
}

export function CoachingDataProvider({ children }) {
  const { user, isAuthenticated, accessToken } = useAuth();
  const { addToast } = useToast();

  const [state, setState] = useState(() => {
    try {
      const raw = localStorage.getItem(DATA_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.students) && Array.isArray(parsed.batches)) {
          return { ...getDefaultData(), ...parsed };
        }
      }
    } catch {
      // Fallback to defaults
    }
    return getDefaultData();
  });

  const [isLoading, setIsLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [apiConnected, setApiConnected] = useState(false);
  const [apiError, setApiError] = useState(null);
  const [backendReports, setBackendReports] = useState({ monthly: null, pending: null });

  const refreshData = useCallback(
    async ({ silent = false } = {}) => {
      if (!isAuthenticated || !user) return;
      if (!accessToken && !env.isSupabaseConfigured && env.useMockData) return;

      if (silent) {
        setIsSyncing(true);
      } else {
        setIsLoading(true);
      }
      setApiError(null);

      try {
        const canViewPayments =
          user.role === 'admin' || user.canViewPayments || user.canRecordPayments;

        const [batchesRes, studentsRes, paymentsRes, monthlyRes, pendingRes] =
          await Promise.allSettled([
            batchService.fetchBatches(),
            studentService.fetchStudents(),
            canViewPayments ? feeService.fetchPayments() : Promise.resolve(null),
            user.role === 'admin' ? reportService.fetchMonthlyReport() : Promise.resolve(null),
            user.role === 'admin' ? reportService.fetchPendingReport() : Promise.resolve(null),
          ]);

        const firstRejection = [batchesRes, studentsRes, paymentsRes, monthlyRes, pendingRes].find(
          (r) => r.status === 'rejected',
        );

        if (firstRejection) {
          const err = firstRejection.reason;
          if (!env.useMockData || !err?.isNetworkError) {
            setApiError(err?.message || 'Unable to sync data from the backend API.');
            setApiConnected(false);
            if (!silent && err?.status !== 401 && err?.status !== 403) {
              addToast({
                type: 'error',
                title: 'Backend Sync Error',
                message: err?.message || 'Failed to load data from FastAPI.',
              });
            }
            return;
          }
          setApiConnected(false);
          return;
        }

        setState((prev) => ({
          ...prev,
          batches: batchesRes.value || prev.batches,
          students: studentsRes.value || prev.students,
          payments: paymentsRes.value || prev.payments,
        }));

        if (monthlyRes.value || pendingRes.value) {
          setBackendReports({
            monthly: monthlyRes.value || null,
            pending: pendingRes.value || null,
          });
        }
        setApiConnected(true);
      } finally {
        setIsLoading(false);
        setIsSyncing(false);
      }
    },
    [isAuthenticated, user, accessToken, addToast],
  );

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        refreshData();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [refreshData]);

  useEffect(() => {
    try {
      localStorage.setItem(DATA_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  const addStudent = useCallback(
    async (formValues) => {
      if (accessToken || env.isSupabaseConfigured || !env.useMockData) {
        try {
          const created = await studentService.createStudentApi(formValues);
          setState((prev) => ({ ...prev, students: [created, ...prev.students] }));
          return created;
        } catch (err) {
          if (!env.useMockData || !err?.isNetworkError) throw err;
        }
      }

      let createdLocal = null;
      setState((prev) => {
        createdLocal = studentService.createStudentPayload(formValues, prev.students);
        return { ...prev, students: [createdLocal, ...prev.students] };
      });
      return createdLocal;
    },
    [accessToken],
  );

  const updateStudent = useCallback(
    async (studentId, updates) => {
      if (accessToken || env.isSupabaseConfigured || !env.useMockData) {
        try {
          const updated = await studentService.updateStudentApi(studentId, updates);
          setState((prev) => ({
            ...prev,
            students: prev.students.map((s) => (s.id === studentId ? updated : s)),
          }));
          return updated;
        } catch (err) {
          if (!env.useMockData || !err?.isNetworkError) throw err;
        }
      }

      setState((prev) => ({
        ...prev,
        students: prev.students.map((s) => (s.id === studentId ? { ...s, ...updates } : s)),
      }));
      return null;
    },
    [accessToken],
  );

  const addBatch = useCallback(
    async (formValues) => {
      if (accessToken || env.isSupabaseConfigured || !env.useMockData) {
        try {
          const created = await batchService.createBatchApi(formValues);
          setState((prev) => ({ ...prev, batches: [...prev.batches, created] }));
          return created;
        } catch (err) {
          if (!env.useMockData || !err?.isNetworkError) throw err;
        }
      }

      let createdLocal = null;
      setState((prev) => {
        createdLocal = batchService.createBatchPayload(formValues, prev.batches);
        return { ...prev, batches: [...prev.batches, createdLocal] };
      });
      return createdLocal;
    },
    [accessToken],
  );

  const updateBatch = useCallback(
    async (batchId, updates) => {
      if (accessToken || env.isSupabaseConfigured || !env.useMockData) {
        try {
          const updated = await batchService.updateBatchApi(batchId, updates);
          setState((prev) => ({
            ...prev,
            batches: prev.batches.map((b) => (b.id === batchId ? updated : b)),
          }));
          return updated;
        } catch (err) {
          if (!env.useMockData || !err?.isNetworkError) throw err;
        }
      }

      setState((prev) => ({
        ...prev,
        batches: prev.batches.map((b) => (b.id === batchId ? { ...b, ...updates } : b)),
      }));
      return null;
    },
    [accessToken],
  );

  const deleteBatch = useCallback(
    async (batchId) => {
      if (accessToken || env.isSupabaseConfigured || !env.useMockData) {
        try {
          await batchService.deleteBatchApi(batchId);
          setState((prev) => ({
            ...prev,
            batches: prev.batches.filter((b) => b.id !== batchId),
          }));
          return true;
        } catch (err) {
          if (!env.useMockData || !err?.isNetworkError) throw err;
        }
      }

      let deleted = false;
      setState((prev) => {
        const hasStudents = prev.students.some((s) => s.batchId === batchId);
        if (hasStudents) return prev;
        deleted = true;
        return {
          ...prev,
          batches: prev.batches.filter((b) => b.id !== batchId),
        };
      });
      return deleted;
    },
    [accessToken],
  );

  const assignStudentToBatch = useCallback(
    async (studentId, targetBatchId) => {
      const targetBatch = state.batches.find((b) => b.id === targetBatchId);
      if (!targetBatch) return;

      const patch = {
        batchId: targetBatch.id,
        classLevel: targetBatch.classLevel,
        classDays: (targetBatch.daysOfClasses || []).join(', ') || 'Monday, Wednesday, Friday',
      };

      if (accessToken || env.isSupabaseConfigured || !env.useMockData) {
        try {
          const updated = await studentService.updateStudentApi(studentId, patch);
          setState((prev) => ({
            ...prev,
            students: prev.students.map((s) => (s.id === studentId ? updated : s)),
          }));
          return;
        } catch (err) {
          if (!env.useMockData || !err?.isNetworkError) throw err;
        }
      }

      setState((prev) => ({
        ...prev,
        students: prev.students.map((s) => (s.id === studentId ? { ...s, ...patch } : s)),
      }));
    },
    [accessToken, state.batches],
  );

  const addScheduleSlot = useCallback((formValues) => {
    let conflictError = null;
    setState((prev) => {
      conflictError = scheduleService.findConflict(formValues, prev.schedules);
      if (conflictError) return prev;
      const created = scheduleService.createSlotPayload(formValues);
      return { ...prev, schedules: [...prev.schedules, created] };
    });
    return conflictError;
  }, []);

  const deleteScheduleSlot = useCallback((slotId) => {
    setState((prev) => ({
      ...prev,
      schedules: prev.schedules.filter((s) => s.id !== slotId),
    }));
  }, []);

  const recordPayment = useCallback((formValues, source = 'manual') => {
    let createdPayment = null;
    setState((prev) => {
      const student = prev.students.find((s) => s.id === formValues.studentId);
      if (!student) return prev;
      createdPayment = feeService.createPaymentPayload(formValues, student, prev.payments, source);
      return {
        ...prev,
        payments: [createdPayment, ...prev.payments],
      };
    });
    return createdPayment;
  }, []);

  const recordAllocatedPayment = useCallback((formValues, source = 'whatsapp_ai') => {
    let createdPayment = null;
    setState((prev) => {
      const student = prev.students.find((s) => s.id === formValues.studentId);
      if (!student || !Array.isArray(formValues.allocations) || formValues.allocations.length === 0) {
        return prev;
      }

      createdPayment = feeService.createPaymentPayload(
        formValues,
        student,
        prev.payments,
        source,
      );

      const batchName = prev.batches.find((b) => b.id === student.batchId)?.name || student.batchId;
      const monthSummary = createdPayment.allocations.map((a) => a.monthKey).join(', ');
      const activityItem = {
        id: `act-${Date.now()}`,
        type: createdPayment.status === 'needs_verification' ? 'screenshot_ai' : 'payment_verified',
        title: `Payment recorded for ${student.name}`,
        detail: `${batchName} · ₹${createdPayment.amount.toLocaleString('en-IN')} (${monthSummary})`,
        timestamp: 'Just now',
        actor: createdPayment.recordedBy,
      };

      return {
        ...prev,
        payments: [createdPayment, ...prev.payments],
        activities: [activityItem, ...prev.activities],
      };
    });

    return {
      paymentId: createdPayment?.paymentId || '',
      items: createdPayment ? [createdPayment] : [],
    };
  }, []);

  const updatePaymentStatus = useCallback(
    async (paymentId, nextStatus, note) => {
      if (
        nextStatus === 'reversed' &&
        (accessToken || env.isSupabaseConfigured || !env.useMockData)
      ) {
        try {
          const reversed = await feeService.reversePaymentWithBackend(
            paymentId,
            note || 'Reversed by administrator',
          );
          setState((prev) => ({
            ...prev,
            payments: prev.payments.map((p) => (p.id === paymentId ? reversed : p)),
          }));
          return;
        } catch (err) {
          if (!env.useMockData || !err?.isNetworkError) throw err;
        }
      }

      setState((prev) => ({
        ...prev,
        payments: prev.payments.map((p) =>
          p.id === paymentId
            ? {
                ...p,
                status: nextStatus,
                notes: note || p.notes,
              }
            : p,
        ),
      }));
    },
    [accessToken],
  );

  const addScreenshotItem = useCallback((item) => {
    setState((prev) => ({
      ...prev,
      screenshots: [item, ...prev.screenshots],
    }));
  }, []);

  const updateScreenshotExtraction = useCallback((screenshotId, extractedPatch) => {
    setState((prev) => ({
      ...prev,
      screenshots: prev.screenshots.map((scr) =>
        scr.id === screenshotId
          ? { ...scr, extracted: { ...scr.extracted, ...extractedPatch } }
          : scr,
      ),
    }));
  }, []);

  const verifyScreenshotAndPostPayment = useCallback((screenshotId, reviewedFields) => {
    let postedPayment = null;
    setState((prev) => {
      const target = prev.screenshots.find((s) => s.id === screenshotId);
      if (!target) return prev;
      const student = prev.students.find((s) => s.id === reviewedFields.matchedStudentId);
      if (!student) return prev;

      postedPayment = feeService.createPaymentPayload(
        {
          studentId: student.id,
          monthKey: reviewedFields.targetMonthKey,
          amount: reviewedFields.amount,
          mode: 'UPI',
          utr: reviewedFields.utr,
          paidDate: reviewedFields.paymentDate,
          notes: `AI extracted from ${target.fileName} (${reviewedFields.paymentApp || 'UPI'})`,
        },
        student,
        prev.payments,
        'whatsapp_ai',
      );

      return {
        ...prev,
        payments: [postedPayment, ...prev.payments],
        screenshots: prev.screenshots.map((scr) =>
          scr.id === screenshotId
            ? {
                ...scr,
                status: 'verified',
                extracted: { ...scr.extracted, ...reviewedFields },
              }
            : scr,
        ),
      };
    });
    return postedPayment;
  }, []);

  const rejectScreenshot = useCallback((screenshotId, reason) => {
    setState((prev) => ({
      ...prev,
      screenshots: prev.screenshots.map((scr) =>
        scr.id === screenshotId
          ? { ...scr, status: 'rejected', notes: reason || 'Rejected during manual review' }
          : scr,
      ),
    }));
  }, []);

  const addTeacher = useCallback((teacherForm) => {
    setState((prev) => ({
      ...prev,
      users: [
        ...prev.users,
        {
          id: `usr-tch-${Date.now()}`,
          name: teacherForm.name.trim(),
          email: teacherForm.email.trim().toLowerCase(),
          phone: teacherForm.phone?.trim() || '—',
          role: 'teacher', // Public or invite workflow can never assign admin
          designation: teacherForm.designation?.trim() || 'Subject Faculty',
          subjects: String(teacherForm.subjects || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          assignedBatchIds: teacherForm.assignedBatchIds || [],
          status: 'active',
          isActive: true,
          canRecordPayments: Boolean(teacherForm.canRecordPayments),
          canViewPayments: Boolean(
            teacherForm.canViewPayments || teacherForm.canRecordPayments,
          ),
          inviteStatus: 'invited',
          joinedDate: '2026-12-16',
        },
      ],
    }));
  }, []);

  const updateTeacherPermissions = useCallback((userId, patch) => {
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => {
        if (u.id !== userId || u.role === 'admin') return u;
        const nextRecord =
          patch.canRecordPayments !== undefined ? patch.canRecordPayments : u.canRecordPayments;
        const nextView =
          patch.canViewPayments !== undefined
            ? patch.canViewPayments || nextRecord
            : nextRecord || u.canViewPayments;
        return {
          ...u,
          ...patch,
          canRecordPayments: Boolean(nextRecord),
          canViewPayments: Boolean(nextView),
        };
      }),
    }));
  }, []);

  const toggleUserStatus = useCallback((userId) => {
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => {
        if (u.id !== userId || u.role === 'admin') return u;
        const nextActive = u.status !== 'active';
        return {
          ...u,
          status: nextActive ? 'active' : 'inactive',
          isActive: nextActive,
        };
      }),
    }));
  }, []);

  const updateSettings = useCallback((patch) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const resetDemoData = useCallback(() => {
    const defaults = getDefaultData();
    setState(defaults);
    try {
      localStorage.setItem(DATA_STORAGE_KEY, JSON.stringify(defaults));
    } catch {
      // Ignore storage error
    }
  }, []);

  return (
    <CoachingDataContext.Provider
      value={{
        ...state,
        isLoading,
        isSyncing,
        apiConnected,
        apiError,
        backendReports,
        refreshData,
        addStudent,
        updateStudent,
        addBatch,
        updateBatch,
        deleteBatch,
        assignStudentToBatch,
        addScheduleSlot,
        deleteScheduleSlot,
        recordPayment,
        recordAllocatedPayment,
        updatePaymentStatus,
        addScreenshotItem,
        updateScreenshotExtraction,
        verifyScreenshotAndPostPayment,
        rejectScreenshot,
        addTeacher,
        updateTeacherPermissions,
        toggleUserStatus,
        updateSettings,
        resetDemoData,
      }}
    >
      {children}
    </CoachingDataContext.Provider>
  );
}
