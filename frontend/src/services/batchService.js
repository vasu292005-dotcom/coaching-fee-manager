import { apiClient, ApiError, getApiBaseUrl } from './apiClient';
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

  async getBatchInvite(batchId) {
    return apiClient.get(`/api/batches/${encodeURIComponent(batchId)}/invite`);
  },

  async regenerateBatchInvite(batchId) {
    return apiClient.post(`/api/batches/${encodeURIComponent(batchId)}/invite/regenerate`, {});
  },

  async updateBatchInvite(batchId, inviteEnabled) {
    return apiClient.patch(`/api/batches/${encodeURIComponent(batchId)}/invite`, {
      invite_enabled: Boolean(inviteEnabled),
    });
  },

  /**
   * Public student-only batch preview (explicitly sends NO Authorization header).
   */
  async fetchPublicBatchInvite(token) {
    const base = getApiBaseUrl();
    const url = `${base}/api/public/batches/${encodeURIComponent(token)}`;
    const response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const msg =
        payload?.error?.message ||
        payload?.detail ||
        'This batch registration link is invalid or has been disabled.';
      throw new ApiError(msg, { status: response.status, code: payload?.error?.code || 'INVITE_ERROR' });
    }
    return payload;
  },

  /**
   * Public student self-registration (explicitly sends NO Authorization header).
   */
  async registerViaBatchInvite(token, formValues) {
    const base = getApiBaseUrl();
    const url = `${base}/api/public/batches/${encodeURIComponent(token)}/register`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        full_name: String(formValues.fullName || '').trim(),
        class_level: String(formValues.classLevel || '').trim() || null,
        parent_name: String(formValues.parentName || '').trim(),
        parent_phone: String(formValues.parentPhone || '').trim(),
        fee_pattern: formValues.feePattern || null,
        joining_date: formValues.joiningDate || null,
        guardian_consent: Boolean(formValues.guardianConsent),
        website: String(formValues.website || ''),
      }),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const firstDetail = Array.isArray(payload?.error?.details)
        ? payload.error.details[0]?.msg
        : Array.isArray(payload?.detail)
          ? payload.detail[0]?.msg
          : null;
      const msg =
        firstDetail ||
        payload?.error?.message ||
        (typeof payload?.detail === 'string' ? payload.detail : null) ||
        'Unable to submit registration. Please check your details and try again.';
      throw new ApiError(msg, { status: response.status, code: payload?.error?.code || 'REGISTER_ERROR' });
    }
    return payload;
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
