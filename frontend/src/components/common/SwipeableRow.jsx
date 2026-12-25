import { useRef, useState } from 'react';

/**
 * Touch/pointer horizontal swipe row for mobile cards, revealing right-side quick actions.
 */
export function SwipeableRow({ children, actions = [], onPress, className = '' }) {
  const [offsetX, setOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startRef = useRef({ x: 0, y: 0, baseOffset: 0, locked: false });

  const actionWidth = Math.min(184, Math.max(84, actions.length * 74));

  const handleTouchStart = (e) => {
    if (!actions.length || !e.touches?.[0]) return;
    startRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      baseOffset: offsetX,
      locked: false,
    };
    setIsDragging(true);
  };

  const handleTouchMove = (e) => {
    if (!actions.length || !isDragging || !e.touches?.[0]) return;
    const dx = e.touches[0].clientX - startRef.current.x;
    const dy = e.touches[0].clientY - startRef.current.y;

    if (!startRef.current.locked) {
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) {
        setIsDragging(false);
        return;
      }
      if (Math.abs(dx) > 8) {
        startRef.current.locked = true;
      }
    }

    if (startRef.current.locked) {
      const next = Math.min(0, Math.max(-actionWidth, startRef.current.baseOffset + dx));
      setOffsetX(next);
    }
  };

  const handleTouchEnd = () => {
    if (!actions.length) return;
    setIsDragging(false);
    setOffsetX((prev) => (prev < -actionWidth * 0.42 ? -actionWidth : 0));
  };

  const closeSwipe = () => setOffsetX(0);

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {actions.length > 0 && (
        <div
          className="absolute inset-y-0 right-0 flex items-stretch z-0"
          style={{ width: `${actionWidth}px` }}
          aria-hidden={offsetX === 0}
        >
          {actions.map((act) => (
            <button
              key={act.label}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                closeSwipe();
                act.onClick();
              }}
              className={`flex-1 flex flex-col items-center justify-center gap-1 px-2 text-[11px] font-semibold cursor-pointer transition-colors ${
                act.tone === 'success'
                  ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                  : act.tone === 'danger'
                    ? 'bg-rose-700 text-white hover:bg-rose-800'
                    : 'bg-[#111214] text-white hover:bg-[#24262b]'
              }`}
            >
              {act.icon && <act.icon className="w-4 h-4" aria-hidden="true" />}
              <span>{act.label}</span>
            </button>
          ))}
        </div>
      )}

      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClick={() => {
          if (offsetX < -10) {
            closeSwipe();
            return;
          }
          if (onPress) onPress();
        }}
        style={{
          transform: `translateX(${offsetX}px)`,
          transition: isDragging ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="relative z-10 bg-white"
      >
        {children}
      </div>
    </div>
  );
}
