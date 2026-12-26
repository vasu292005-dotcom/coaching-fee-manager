import { useState } from 'react';

const SIZE_MAP = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-9 h-9 text-xs',
  lg: 'w-12 h-12 text-sm',
  xl: 'w-20 h-20 text-xl',
};

function getTeacherInitials(name) {
  const clean = String(name || 'Teacher').trim();
  if (!clean) return 'T';
  return clean
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

/**
 * Displays the authenticated teacher's profile picture with graceful fallback
 * to a clean initials avatar whenever no image is set or loading fails.
 */
export function TeacherAvatar({
  src = null,
  name = 'Teacher',
  size = 'sm',
  className = '',
}) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = Boolean(src) && failedSrc !== src;
  const sizeCls = SIZE_MAP[size] || SIZE_MAP.sm;

  return (
    <div
      className={`${sizeCls} rounded-full overflow-hidden shrink-0 inline-flex items-center justify-center bg-[#111214] text-white font-semibold font-display select-none ring-1 ring-black/10 ${className}`}
    >
      {showImage ? (
        <img
          src={src}
          alt={`${name || 'Teacher'} profile picture`}
          onError={() => setFailedSrc(src)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span aria-hidden="true">{getTeacherInitials(name)}</span>
      )}
    </div>
  );
}
