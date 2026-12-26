import { Camera, Move, RotateCcw, Trash2, Upload, ZoomIn } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';
import { TeacherAvatar } from '../common/TeacherAvatar';

const ACCEPTED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const MAX_INPUT_BYTES = 5 * 1024 * 1024;
const CROP_SIZE = 280;
const OUTPUT_SIZE = 320;

export function ProfilePictureEditor() {
  const { user, uploadAvatar, removeAvatar } = useAuth();
  const { addToast } = useToast();

  const fileInputRef = useRef(null);
  const canvasRef = useRef(null);
  const imageObjRef = useRef(null);
  const dragRef = useRef(null);

  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [sourceUrl, setSourceUrl] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [removeModalOpen, setRemoveModalOpen] = useState(false);
  const [removing, setRemoving] = useState(false);

  const cleanupSourceUrl = useCallback((url) => {
    if (url && url.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
  }, []);

  useEffect(() => {
    return () => cleanupSourceUrl(sourceUrl);
  }, [sourceUrl, cleanupSourceUrl]);

  const drawCropCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const img = imageObjRef.current;
    if (!canvas || !img) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, CROP_SIZE, CROP_SIZE);
    ctx.fillStyle = '#111214';
    ctx.fillRect(0, 0, CROP_SIZE, CROP_SIZE);

    const baseScale = Math.max(CROP_SIZE / img.naturalWidth, CROP_SIZE / img.naturalHeight);
    const scale = baseScale * zoom;
    const drawW = img.naturalWidth * scale;
    const drawH = img.naturalHeight * scale;

    const maxX = Math.max(0, (drawW - CROP_SIZE) / 2);
    const maxY = Math.max(0, (drawH - CROP_SIZE) / 2);
    const clampedX = Math.max(-maxX, Math.min(maxX, offset.x));
    const clampedY = Math.max(-maxY, Math.min(maxY, offset.y));

    const x = (CROP_SIZE - drawW) / 2 + clampedX;
    const y = (CROP_SIZE - drawH) / 2 + clampedY;

    ctx.drawImage(img, x, y, drawW, drawH);
  }, [zoom, offset]);

  useEffect(() => {
    if (cropModalOpen) {
      drawCropCanvas();
    }
  }, [cropModalOpen, drawCropCanvas]);

  const handleFileSelected = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError('');
    if (!ACCEPTED_TYPES.includes(file.type.toLowerCase())) {
      setError('Select a JPEG, PNG, or WEBP image file.');
      return;
    }
    if (file.size === 0) {
      setError('The selected image file is empty.');
      return;
    }
    if (file.size > MAX_INPUT_BYTES) {
      setError('Please choose an image smaller than 5 MB.');
      return;
    }

    const nextUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      cleanupSourceUrl(sourceUrl);
      imageObjRef.current = img;
      setSourceUrl(nextUrl);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setCropModalOpen(true);
    };
    img.onerror = () => {
      URL.revokeObjectURL(nextUrl);
      setError('Unable to read the selected image. Try another JPEG, PNG, or WEBP file.');
    };
    img.src = nextUrl;
  };

  const handlePointerDown = (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: offset.x,
      originY: offset.y,
    };
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current || !imageObjRef.current) return;
    const img = imageObjRef.current;
    const baseScale = Math.max(CROP_SIZE / img.naturalWidth, CROP_SIZE / img.naturalHeight);
    const scale = baseScale * zoom;
    const maxX = Math.max(0, (img.naturalWidth * scale - CROP_SIZE) / 2);
    const maxY = Math.max(0, (img.naturalHeight * scale - CROP_SIZE) / 2);

    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset({
      x: Math.max(-maxX, Math.min(maxX, dragRef.current.originX + dx)),
      y: Math.max(-maxY, Math.min(maxY, dragRef.current.originY + dy)),
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const exportCroppedFile = () =>
    new Promise((resolve, reject) => {
      const img = imageObjRef.current;
      if (!img) {
        reject(new Error('No image loaded to crop.'));
        return;
      }

      const outCanvas = document.createElement('canvas');
      outCanvas.width = OUTPUT_SIZE;
      outCanvas.height = OUTPUT_SIZE;
      const ctx = outCanvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable in this browser.'));
        return;
      }

      const baseScale = Math.max(CROP_SIZE / img.naturalWidth, CROP_SIZE / img.naturalHeight);
      const scale = baseScale * zoom;
      const ratio = OUTPUT_SIZE / CROP_SIZE;

      const drawW = img.naturalWidth * scale;
      const drawH = img.naturalHeight * scale;
      const maxX = Math.max(0, (drawW - CROP_SIZE) / 2);
      const maxY = Math.max(0, (drawH - CROP_SIZE) / 2);
      const clampedX = Math.max(-maxX, Math.min(maxX, offset.x));
      const clampedY = Math.max(-maxY, Math.min(maxY, offset.y));

      const x = ((CROP_SIZE - drawW) / 2 + clampedX) * ratio;
      const y = ((CROP_SIZE - drawH) / 2 + clampedY) * ratio;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
      ctx.drawImage(img, x, y, drawW * ratio, drawH * ratio);

      outCanvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Failed to optimize cropped profile picture.'));
            return;
          }
          const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
          resolve(new File([blob], `avatar.${ext}`, { type: blob.type || 'image/jpeg' }));
        },
        'image/webp',
        0.86,
      );
    });

  const handleSaveCropped = async () => {
    setUploading(true);
    setUploadProgress(25);
    setError('');
    try {
      const optimizedFile = await exportCroppedFile();
      setUploadProgress(65);
      await uploadAvatar(optimizedFile);
      setUploadProgress(100);
      setCropModalOpen(false);
      cleanupSourceUrl(sourceUrl);
      setSourceUrl(null);
      addToast({
        type: 'success',
        title: 'Profile picture updated',
        message: 'Your new avatar is now visible across your workspace.',
      });
    } catch (err) {
      const msg = err?.message || 'Unable to upload profile picture.';
      setError(msg);
      addToast({
        type: 'error',
        title: 'Avatar upload failed',
        message: msg,
      });
    } finally {
      setUploading(false);
      setTimeout(() => setUploadProgress(0), 500);
    }
  };

  const handleRemoveConfirmed = async () => {
    setRemoving(true);
    try {
      await removeAvatar();
      setRemoveModalOpen(false);
      addToast({
        type: 'info',
        title: 'Profile picture removed',
        message: 'Switched back to your default initials avatar.',
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Could not remove picture',
        message: err?.message || 'Please try again.',
      });
    } finally {
      setRemoving(false);
    }
  };

  const hasCustomAvatar = Boolean(user?.avatarUrl);

  return (
    <div className="pb-5 mb-5 border-b border-[#ecebe6] flex flex-col sm:flex-row sm:items-center gap-4">
      <div className="relative w-fit">
        <TeacherAvatar
          src={user?.avatarUrl}
          name={user?.name}
          size="xl"
          className="ring-2 ring-[#e2e1dc] shadow-xs"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          aria-label="Choose profile picture"
          title="Choose profile picture"
          className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-[#111214] text-white flex items-center justify-center ring-2 ring-white hover:bg-[#24262b] cursor-pointer transition-colors"
        >
          <Camera className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 min-w-0 space-y-2">
        <div>
          <p className="text-sm font-semibold text-[#111214]">Profile Picture</p>
          <p className="text-xs text-stone-600 leading-relaxed">
            Upload a JPEG, PNG, or WEBP photo (max 5 MB). Images are cropped to a 320×320 private
            avatar scoped strictly to your teacher account.
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileSelected}
          className="sr-only"
          aria-label="Upload teacher profile picture"
        />

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            {hasCustomAvatar ? 'Replace Picture' : 'Upload Picture'}
          </Button>
          {hasCustomAvatar && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setRemoveModalOpen(true)}
              className="text-rose-700 hover:bg-rose-50 hover:text-rose-800"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Remove
            </Button>
          )}
        </div>

        {error && (
          <p role="alert" className="text-[11px] font-medium text-rose-700">
            {error}
          </p>
        )}
      </div>

      {/* Interactive Crop & Zoom Modal */}
      <Modal
        isOpen={cropModalOpen}
        onClose={() => {
          if (uploading) return;
          setCropModalOpen(false);
          cleanupSourceUrl(sourceUrl);
          setSourceUrl(null);
        }}
        title="Crop Profile Picture"
        subtitle="Drag to reposition and use the slider to zoom in or out before saving."
        maxWidth="max-w-sm"
      >
        <div className="space-y-4">
          <div className="flex justify-center">
            <div className="relative rounded-2xl overflow-hidden border border-[#e2e1dc] shadow-inner select-none touch-none">
              <canvas
                ref={canvasRef}
                width={CROP_SIZE}
                height={CROP_SIZE}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="block cursor-grab active:cursor-grabbing"
                style={{ width: CROP_SIZE, height: CROP_SIZE }}
                aria-label="Profile picture crop canvas"
              />
              {/* Circular guide overlay */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full ring-2 ring-white/85 shadow-[0_0_0_9999px_rgba(17,18,20,0.45)]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-stone-600">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
                Zoom ({zoom.toFixed(1)}×)
              </span>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setOffset({ x: 0, y: 0 });
                }}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-600 hover:text-[#111214] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Reset
              </button>
            </div>
            <input
              type="range"
              min="1"
              max="3"
              step="0.05"
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              aria-label="Zoom level"
              className="w-full accent-[#111214] cursor-pointer"
            />
            <p className="text-[11px] text-stone-500 flex items-center gap-1">
              <Move className="w-3 h-3" aria-hidden="true" />
              Drag the image inside the circle to center your face.
            </p>
          </div>

          {uploading && (
            <div className="space-y-1">
              <div className="h-1.5 w-full rounded-full bg-stone-200 overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-all duration-200"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
              <p className="text-[11px] text-stone-600 text-center">Optimizing &amp; uploading...</p>
            </div>
          )}

          {error && (
            <p role="alert" className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              disabled={uploading}
              onClick={() => {
                setCropModalOpen(false);
                cleanupSourceUrl(sourceUrl);
                setSourceUrl(null);
              }}
            >
              Cancel
            </Button>
            <Button type="button" disabled={uploading} onClick={handleSaveCropped}>
              {uploading ? 'Saving...' : 'Save Picture'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Confirm Removal Modal */}
      <Modal
        isOpen={removeModalOpen}
        onClose={() => !removing && setRemoveModalOpen(false)}
        title="Remove Profile Picture?"
        subtitle="Your account will return to the default initials avatar."
        maxWidth="max-w-sm"
      >
        <div className="space-y-4">
          <div className="flex items-center gap-3 p-3 rounded-xl bg-[#fafaf8] border border-[#e6e5e0]">
            <TeacherAvatar src={null} name={user?.name} size="lg" />
            <p className="text-xs text-stone-700 leading-relaxed">
              Your previous photo will be removed from private storage and replaced with your
              initials avatar.
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={removing}
              onClick={() => setRemoveModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={removing}
              onClick={handleRemoveConfirmed}
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              {removing ? 'Removing...' : 'Remove Picture'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
