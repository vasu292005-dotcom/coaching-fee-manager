import { apiClient } from './apiClient';
import {
  mapApiStudentToFrontend,
  mapFrontendStudentToCreateRequest,
  mapFrontendStudentToUpdateRequest,
} from '../types/apiTypes';

/**
 * Student domain & API service.
 * Keeps FastAPI calls and typed payload mapping separate from React components.
 */
export const studentService = {
  async fetchStudents({ classLevel, batchId, status, search } = {}) {
    const res = await apiClient.get('/api/students', {
      query: {
        class_level: classLevel,
        batch_id: batchId,
        status,
        search,
      },
    });
    return Array.isArray(res?.items) ? res.items.map(mapApiStudentToFrontend) : [];
  },

  async createStudentApi(formValues) {
    const created = await apiClient.post(
      '/api/students',
      mapFrontendStudentToCreateRequest(formValues),
    );
    return mapApiStudentToFrontend(created);
  },

  async updateStudentApi(studentId, updates) {
    const updated = await apiClient.patch(
      `/api/students/${encodeURIComponent(studentId)}`,
      mapFrontendStudentToUpdateRequest(updates),
    );
    return mapApiStudentToFrontend(updated);
  },
  isDuplicateStudentId(studentId, existingStudents, ignoreId = null) {
    const normalized = String(studentId || '').trim().toUpperCase();
    if (!normalized) return false;
    return existingStudents.some(
      (s) => s.id !== ignoreId && String(s.rollNo || '').trim().toUpperCase() === normalized,
    );
  },

  suggestNextStudentId(classLevel, existingStudents) {
    const prefix = classLevel === '12th' ? 'ASA-12' : 'ASA-11';
    const matching = existingStudents.filter((s) =>
      String(s.rollNo || '').toUpperCase().startsWith(prefix),
    );
    let seq = matching.length + 1;
    let candidate = `${prefix}-${String(seq).padStart(3, '0')}`;
    while (this.isDuplicateStudentId(candidate, existingStudents)) {
      seq += 1;
      candidate = `${prefix}-${String(seq).padStart(3, '0')}`;
    }
    return candidate;
  },

  createStudentPayload(formValues, existingStudents) {
    return {
      id: `stu-${Date.now()}`,
      rollNo:
        formValues.rollNo?.trim().toUpperCase() ||
        this.suggestNextStudentId(formValues.classLevel, existingStudents),
      name: formValues.name.trim(),
      classLevel: formValues.classLevel,
      batchId: formValues.batchId,
      classDays: formValues.classDays?.trim() || 'Mon, Wed, Fri',
      phone: formValues.phone?.trim() || '',
      guardianName: formValues.guardianName.trim(),
      guardianPhone: formValues.guardianPhone.trim(),
      schoolName: formValues.schoolName?.trim() || 'Not Specified',
      monthlyFee: Number(formValues.monthlyFee) || 4500,
      feePattern: formValues.feePattern || 'monthly',
      discount: Number(formValues.discount) || 0,
      joinedDate: formValues.joinedDate || '2026-12-12',
      status: formValues.status || 'active',
    };
  },
};
