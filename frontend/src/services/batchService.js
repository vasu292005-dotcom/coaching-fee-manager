import { apiClient } from './apiClient';
import { deriveClassCodeToken } from '../utils/classLevels';
import {
  mapApiBatchToFrontend,
  mapFrontendBatchToCreateRequest,
  mapFrontendBatchToUpdateRequest,
} from '../types/apiTypes';

/**
 * Batch domain & API service.
 */
export function formatTime12h(hhmm) {
  if (!hhmm || !hhmm.includes(':')) return hhmm || '';
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${mStr} ${period}`;
}

export function buildTimingSummary(daysOfClasses, startTime, endTime) {
  const shortDays = (daysOfClasses || []).map((d) => d.slice(0, 3)).join(', ');
  return `${shortDays || 'TBD'} · ${formatTime12h(startTime)} – ${formatTime12h(endTime)}`;
}

export const batchService = {
  async fetchBatches({ classLevel, search } = {}) {
    const res = await apiClient.get('/api/batches', {
      query: {
        class_level: classLevel,
        search,
      },
    });
    return Array.isArray(res?.items) ? res.items.map(mapApiBatchToFrontend) : [];
  },

  async createBatchApi(formValues) {
    const created = await apiClient.post('/api/batches', mapFrontendBatchToCreateRequest(formValues));
    return mapApiBatchToFrontend(created);
  },

  async updateBatchApi(batchId, updates) {
    const updated = await apiClient.patch(
      `/api/batches/${encodeURIComponent(batchId)}`,
      mapFrontendBatchToUpdateRequest(updates),
    );
    return mapApiBatchToFrontend(updated);
  },

  async deleteBatchApi(batchId) {
    return apiClient.delete(`/api/batches/${encodeURIComponent(batchId)}`);
  },

  isDuplicateBatchCode(batchCode, existingBatches, ignoreId = null) {
    const normalized = String(batchCode || '').trim().toUpperCase();
    if (!normalized) return false;
    return existingBatches.some(
      (b) => b.id !== ignoreId && String(b.batchCode || '').trim().toUpperCase() === normalized,
    );
  },

  suggestNextBatchCode(classLevel, existingBatches) {
    const token = deriveClassCodeToken(classLevel, '11');
    const prefix = `BATCH-${token}`;
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    for (let i = 0; i < letters.length; i += 1) {
      const candidate = `${prefix}${letters[i]}`;
      if (!this.isDuplicateBatchCode(candidate, existingBatches)) {
        return candidate;
      }
    }
    return `${prefix}-${existingBatches.length + 1}`;
  },

  createBatchPayload(formValues, existingBatches = []) {
    const subjects = Array.isArray(formValues.subjects)
      ? formValues.subjects
      : String(formValues.subjects || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

    const daysOfClasses = Array.isArray(formValues.daysOfClasses)
      ? formValues.daysOfClasses
      : [];

    const batchCode =
      formValues.batchCode?.trim().toUpperCase() ||
      this.suggestNextBatchCode(formValues.classLevel, existingBatches);

    return {
      id: `batch-${Date.now()}`,
      batchCode,
      name: formValues.name.trim(),
      classLevel: formValues.classLevel,
      stream: formValues.stream?.trim() || 'Science',
      subjects,
      leadTeacherId: formValues.leadTeacherId,
      teacherIds: Array.from(
        new Set([formValues.leadTeacherId, ...(formValues.teacherIds || [])].filter(Boolean)),
      ),
      daysOfClasses,
      startTime: formValues.startTime || '16:00',
      endTime: formValues.endTime || '18:00',
      monthlyFee: Number(formValues.monthlyFee) || 4500,
      feePattern: formValues.feePattern || 'monthly',
      capacity: Number(formValues.capacity) || 30,
      room: formValues.room?.trim() || 'Hall A (201)',
      timingSummary: buildTimingSummary(daysOfClasses, formValues.startTime, formValues.endTime),
      status: 'active',
    };
  },
};
