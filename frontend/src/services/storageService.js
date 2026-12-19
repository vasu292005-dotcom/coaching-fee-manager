import { supabase } from '../lib/supabaseClient';
import { apiClient } from './apiClient';

export const SCREENSHOT_BUCKET = 'payment-screenshots';
export const DEFAULT_COACHING_CENTRE_ID = '11111111-1111-4111-8111-111111111111';
export const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_SCREENSHOT_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const ALLOWED_SCREENSHOT_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'];
export const SIGNED_URL_TTL_SECONDS = 300; // 5 minutes

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function generateUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function getValidatedExtension(file) {
  const mime = String(file?.type || '').toLowerCase();
  const rawName = String(file?.name || '').toLowerCase();
  const extFromName = rawName.includes('.') ? rawName.split('.').pop() : '';

  if (mime === 'image/jpeg' || mime === 'image/jpg' || extFromName === 'jpg' || extFromName === 'jpeg') {
    return extFromName === 'jpeg' ? 'jpeg' : 'jpg';
  }
  if (mime === 'image/png' || extFromName === 'png') {
    return 'png';
  }
  if (mime === 'image/webp' || extFromName === 'webp') {
    return 'webp';
  }
  return null;
}

export const storageService = {
  /**
   * Validates image MIME type, extension, and <= 5 MB size before upload.
   */
  validateScreenshotFile(file) {
    if (!file) {
      return { valid: false, error: 'Please select a screenshot image.' };
    }

    const mime = String(file.type || '').toLowerCase();
    const ext = getValidatedExtension(file);
    const mimeOk = !mime || ALLOWED_SCREENSHOT_MIME_TYPES.includes(mime);

    if (!ext || !mimeOk) {
      return {
        valid: false,
        error: 'Unsupported file format. Only JPEG, PNG, and WEBP images are allowed.',
      };
    }

    if (file.size <= 0) {
      return { valid: false, error: 'The selected screenshot file is empty.' };
    }

    if (file.size > MAX_SCREENSHOT_BYTES) {
      return {
        valid: false,
        error: 'File exceeds the 5 MB maximum upload limit.',
      };
    }

    return { valid: true, ext };
  },

  /**
   * Generates a unique, collision-free, PII-free Storage object path:
   * <coaching_centre_uuid>/<upload_uuid>/<file_uuid>.<ext>
   */
  buildScreenshotObjectPath({ coachingCentreId, uploadId, ext }) {
    const safeCentreId = UUID_REGEX.test(coachingCentreId || '')
      ? coachingCentreId
      : DEFAULT_COACHING_CENTRE_ID;
    const safeUploadId = UUID_REGEX.test(uploadId || '') ? uploadId : generateUuid();
    const fileUuid = generateUuid();
    const safeExt = ALLOWED_SCREENSHOT_EXTENSIONS.includes(ext) ? ext : 'png';

    return {
      uploadId: safeUploadId,
      objectPath: `${safeCentreId}/${safeUploadId}/${fileUuid}.${safeExt}`,
    };
  },

  /**
   * Uploads a screenshot to the private 'payment-screenshots' bucket (when Supabase is active)
   * and records the object path (never a public URL) in public.uploads.
   */
  async uploadPaymentScreenshot({ file, user }) {
    const validation = this.validateScreenshotFile(file);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    const coachingCentreId = user?.coachingCentreId || DEFAULT_COACHING_CENTRE_ID;
    const { uploadId, objectPath } = this.buildScreenshotObjectPath({
      coachingCentreId,
      ext: validation.ext,
    });

    if (!supabase) {
      // Local mock phase: return PII-free private object path without public URLs
      return {
        uploadId,
        coachingCentreId,
        screenshotPath: objectPath,
        storageMode: 'mock',
      };
    }

    const { error: uploadError } = await supabase.storage
      .from(SCREENSHOT_BUCKET)
      .upload(objectPath, file, {
        cacheControl: '3600',
        contentType: file.type || `image/${validation.ext === 'jpg' ? 'jpeg' : validation.ext}`,
        upsert: false, // Never allow overwriting existing files
      });

    if (uploadError) {
      throw new Error(uploadError.message || 'Storage upload failed.');
    }

    const { error: dbError } = await supabase.from('uploads').insert({
      id: uploadId,
      coaching_centre_id: coachingCentreId,
      screenshot_path: objectPath,
      processing_status: 'pending',
      uploaded_by: user.id,
    });

    if (dbError) {
      throw new Error(dbError.message || 'Failed to record screenshot metadata in uploads.');
    }

    return {
      uploadId,
      coachingCentreId,
      screenshotPath: objectPath,
      storageMode: 'supabase',
    };
  },

  /**
   * Generates a short-lived signed URL for an authorized user to view a private screenshot.
   * Never uses getPublicUrl().
   */
  async getSignedScreenshotUrl(screenshotPath, expiresInSeconds = SIGNED_URL_TTL_SECONDS) {
    if (!screenshotPath) return null;
    if (screenshotPath.startsWith('data:image/')) {
      // Local mock SVG / DataURL preview
      return screenshotPath;
    }
    if (!supabase) {
      try {
        const res = await apiClient.get('/api/screenshots/signed-url', {
          query: {
            screenshot_path: screenshotPath,
            expires_in: expiresInSeconds,
          },
        });
        return res?.signed_url || null;
      } catch {
        return null;
      }
    }

    const { data, error } = await supabase.storage
      .from(SCREENSHOT_BUCKET)
      .createSignedUrl(screenshotPath, expiresInSeconds);

    if (error || !data?.signedUrl) {
      throw new Error(error?.message || 'Unable to generate signed screenshot URL.');
    }
    return data.signedUrl;
  },

  /**
   * Admin-only deletion of a private screenshot object (enforced by Storage RLS).
   */
  async deletePaymentScreenshot(screenshotPath) {
    if (!screenshotPath || !supabase) return;
    const { error } = await supabase.storage.from(SCREENSHOT_BUCKET).remove([screenshotPath]);
    if (error) {
      throw new Error(error.message || 'Failed to delete screenshot.');
    }
  },
};
