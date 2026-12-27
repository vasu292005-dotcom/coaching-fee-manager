import { useCallback, useEffect, useState } from 'react';
import { CoachingDataContext } from './contextInstances';
import { env } from '../config/env';
import { MOCK_ACTIVITY } from '../data/mockActivity';
import { MOCK_BATCHES } from '../data/mockBatches';
import { MOCK_PAYMENTS } from '../data/mockPayments';
import { MOCK_SCHEDULES } from '../data/mockSchedules';
import { MOCK_SCREENSHOTS } from '../data/mockScreenshots';
import { MOCK_STUDENTS } from '../data/mockStudents';
import { DEFAULT_CENTRE_SETTINGS, SAMPLE_OWNER_TEACHER_ID } from '../data/mockUsers';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { batchService } from '../services/batchService';
import { feeService } from '../services/feeService';
import { reportService } from '../services/reportService';
import { scheduleService } from '../services/scheduleService';
import { studentService } from '../services/studentService';
import { mapApiPaymentToFrontend } from '../types/apiTypes';

const STORAGE_PREFIX = 'cfm_teacher_workspace_v8';

function buildEmptyTeacherData(teacher = null) {
  const teacherName = teacher?.name ? `${teacher.name}'s Classes` : 'Coaching Fee Manager';
  return {
    batches: [],
    schedules: [],
    students: [],
    payments: [],
    screenshots: [],
    activities: [],
    settings: {
      ...DEFAULT_CENTRE_SETTINGS,
      centreName: teacherName,
      email: teacher?.email || '',
    },
  };
}

function getDefaultDataForTeacher(teacher = null) {
  if (!env.useMockData || env.isProduction) {
    return buildEmptyTeacherData(teacher);
  }
  if (teacher?.id === SAMPLE_OWNER_TEACHER_ID) {
    return {
      batches: MOCK_BATCHES,
      schedules: MOCK_SCHEDULES,
      students: MOCK_STUDENTS,
      payments: MOCK_PAYMENTS,
      screenshots: MOCK_SCREENSHOTS,
      activities: MOCK_ACTIVITY,
      settings: {
        ...DEFAULT_CENTRE_SETTINGS,
        centreName: `${teacher.name}'s Classes`,
        email: teacher.email || '',
      },
    };
  }
  return buildEmptyTeacherData(teacher);
}

function loadTeacherWorkspace(teacher) {
  const defaults = getDefaultDataForTeacher(teacher);
  if (!teacher?.id) return defaults;
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}_${teacher.id}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.students) && Array.isArray(parsed.batches)) {
        return { ...defaults, ...parsed };
      }
    }
  } catch {
    // Fallback to defaults
  }
  return defaults;
}

export function CoachingDataProvider({ children }) {
  const { user, isAuthenticated, accessToken } = useAuth();
  const { addToast } = useToast();

  const [state, setState] = useState(() => loadTeacherWorkspace(user));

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
        const [batchesRes, studentsRes, paymentsRes, monthlyRes, pendingRes] =
          await Promise.allSettled([
            batchService.fetchBatches(),
            studentService.fetchStudents(),
            feeService.fetchPayments(),
            reportService.fetchMonthlyReport(),
            reportService.fetchPendingReport(),
          ]);

        setState((prev) => ({
          ...prev,
          batches: batchesRes.status === 'fulfilled' && batchesRes.value ? batchesRes.value : prev.batches,
          students:
            studentsRes.status === 'fulfilled' && studentsRes.value ? studentsRes.value : prev.students,
          payments:
            paymentsRes.status === 'fulfilled' && paymentsRes.value ? paymentsRes.value : prev.payments,
        }));

        if (
          (monthlyRes.status === 'fulfilled' && monthlyRes.value) ||
          (pendingRes.status === 'fulfilled' && pendingRes.value)
        ) {
          setBackendReports((prev) => ({
            monthly: monthlyRes.status === 'fulfilled' && monthlyRes.value ? monthlyRes.value : prev.monthly,
            pending: pendingRes.status === 'fulfilled' && pendingRes.value ? pendingRes.value : prev.pending,
          }));
        }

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
    if (!user?.id) return;
    try {
      localStorage.setItem(`${STORAGE_PREFIX}_${user.id}`, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state, user?.id]);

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

  const deleteStudent = useCallback(
    async (studentId) => {
      if (accessToken || env.isSupabaseConfigured || !env.useMockData) {
        try {
          await studentService.deleteStudentApi(studentId);
        } catch (err) {
          if (!env.useMockData || !err?.isNetworkError) throw err;
        }
      }

      setState((prev) => ({
        ...prev,
        students: prev.students.filter((s) => s.id !== studentId),
      }));
      return true;
    },
    [accessToken],
  );

  const restoreStudentSnapshot = useCallback(
    async (snapshot) => {
      if (!snapshot) return null;
      if (accessToken || env.isSupabaseConfigured || !env.useMockData) {
        try {
          const recreated = await studentService.createStudentApi({
            ...snapshot,
            guardianConsent: snapshot.guardianConsent ?? true,
          });
          setState((prev) => ({
            ...prev,
            students: [recreated, ...prev.students.filter((s) => s.id !== recreated.id)],
          }));
          return recreated;
        } catch (err) {
          if (!env.useMockData || !err?.isNetworkError) throw err;
        }
      }

      setState((prev) => {
        if (prev.students.some((s) => s.id === snapshot.id)) return prev;
        return { ...prev, students: [snapshot, ...prev.students] };
      });
      return snapshot;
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

  const restoreBatchSnapshot = useCallback(
    async (snapshot) => {
      if (!snapshot) return null;
      if (accessToken || env.isSupabaseConfigured || !env.useMockData) {
        try {
          const recreated = await batchService.createBatchApi(snapshot);
          setState((prev) => ({
            ...prev,
            batches: [...prev.batches.filter((b) => b.id !== recreated.id), recreated],
          }));
          return recreated;
        } catch (err) {
          if (!env.useMockData || !err?.isNetworkError) throw err;
        }
      }

      setState((prev) => {
        if (prev.batches.some((b) => b.id === snapshot.id)) return prev;
        return { ...prev, batches: [...prev.batches, snapshot] };
      });
      return snapshot;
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

  const recordPayment = useCallback(
    async (formValues, source = 'manual') => {
      const student = state.students.find((s) => s.id === formValues.studentId);
      if (!student) {
        throw new Error('Selected student was not found.');
      }

      const amount = Math.round(Number(formValues.amount) || 0);
      const allocations =
        Array.isArray(formValues.allocations) && formValues.allocations.length > 0
          ? formValues.allocations.map((a) => ({
              monthKey: a.monthKey,
              allocatedAmount: Math.round(Number(a.allocatedAmount) || 0),
            }))
          : [{ monthKey: formValues.monthKey, allocatedAmount: amount }];

      if (accessToken || env.isSupabaseConfigured || !env.useMockData) {
        try {
          const confirmRes = await feeService.confirmPaymentWithBackend({
            accessToken,
            payload: {
              studentId: student.id,
              allocations,
              amount,
              transactionId: formValues.utr || '',
              transactionDate: formValues.paidDate || new Date().toISOString().slice(0, 10),
              senderName: formValues.senderName || student.guardianName || student.name,
              paymentMethod: formValues.mode || 'UPI',
              paymentStatus: source === 'whatsapp_ai' ? 'needs_verification' : 'recorded',
              screenshotPath: formValues.screenshotPath || null,
              notes: formValues.notes?.trim() || 'Manual payment recorded',
            },
          });

          const persisted = confirmRes?.payment
            ? mapApiPaymentToFrontend(confirmRes.payment)
            : null;
          if (persisted) {
            setState((prev) => ({
              ...prev,
              payments: [persisted, ...prev.payments.filter((p) => p.id !== persisted.id)],
            }));
          }
          // Refresh student totals and backend reports silently in background
          refreshData({ silent: true });
          return persisted;
        } catch (err) {
          if (!env.useMockData || !err?.isNetworkError) throw err;
        }
      }

      let createdPayment = null;
      setState((prev) => {
        const stu = prev.students.find((s) => s.id === formValues.studentId);
        if (!stu) return prev;
        createdPayment = feeService.createPaymentPayload(formValues, stu, prev.payments, source);
        return {
          ...prev,
          payments: [createdPayment, ...prev.payments],
        };
      });
      return createdPayment;
    },
    [accessToken, state.students, refreshData],
  );

  const recordAllocatedPayment = useCallback((formValues, source = 'whatsapp_ai', persistedApiPayment = null) => {
    let createdPayment = null;
    setState((prev) => {
      const student = prev.students.find((s) => s.id === formValues.studentId);
      if (!student || !Array.isArray(formValues.allocations) || formValues.allocations.length === 0) {
        return prev;
      }

      if (persistedApiPayment) {
        createdPayment = {
          ...mapApiPaymentToFrontend(persistedApiPayment),
          screenshotUrl: formValues.screenshotUrl || null,
          screenshotFingerprint: formValues.screenshotFingerprint || null,
          uploadId: formValues.uploadId || null,
        };
      } else {
        createdPayment = feeService.createPaymentPayload(
          formValues,
          student,
          prev.payments,
          source,
        );
      }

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
        payments: [createdPayment, ...prev.payments.filter((p) => p.id !== createdPayment.id)],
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
      if (accessToken || env.isSupabaseConfigured || !env.useMockData) {
        try {
          const updated =
            nextStatus === 'reversed'
              ? await feeService.reversePaymentWithBackend(paymentId, note || 'Reversed by teacher')
              : await feeService.updatePaymentStatusWithBackend(paymentId, nextStatus, note);
          setState((prev) => ({
            ...prev,
            payments: prev.payments.map((p) => (p.id === paymentId ? updated : p)),
          }));
          refreshData({ silent: true });
          return updated;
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
      return null;
    },
    [accessToken, refreshData],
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

  const updateSettings = useCallback((patch) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const resetDemoData = useCallback(() => {
    const defaults = getDefaultDataForTeacher(user);
    setState(defaults);
    if (user?.id) {
      try {
        localStorage.setItem(`${STORAGE_PREFIX}_${user.id}`, JSON.stringify(defaults));
      } catch {
        // Ignore storage error
      }
    }
  }, [user]);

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
        deleteStudent,
        restoreStudentSnapshot,
        addBatch,
        updateBatch,
        deleteBatch,
        restoreBatchSnapshot,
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
        updateSettings,
        resetDemoData,
      }}
    >
      {children}
    </CoachingDataContext.Provider>
  );
}
