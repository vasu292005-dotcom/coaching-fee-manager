import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';

/**
 * 3D Perspective Carousel Depth deck with keyboard, arrow, dot, and touch swipe controls.
 */
export function DepthCarousel({
  items = [],
  renderItem,
  onSelectIndex,
  ariaLabel = 'Interactive card deck',
  variant = 'light',
  className = '',
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const pointerStartX = useRef(null);

  const safeIndex = items.length > 0 ? Math.min(activeIndex, items.length - 1) : 0;

  const goTo = useCallback(
    (nextIndex) => {
      if (items.length === 0) return;
      const wrapped = (nextIndex + items.length) % items.length;
      setActiveIndex(wrapped);
      if (onSelectIndex) onSelectIndex(wrapped, items[wrapped]);
    },
    [items, onSelectIndex],
  );

  if (!items || items.length === 0) return null;

  const isDarkSurface = variant === 'dark';

  return (
    <div
      className={`select-none ${className}`}
      role="region"
      aria-roledescription="carousel"
      aria-label={ariaLabel}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          goTo(safeIndex - 1);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          goTo(safeIndex + 1);
        }
      }}
      onPointerDown={(e) => {
        pointerStartX.current = e.clientX;
      }}
      onPointerUp={(e) => {
        if (pointerStartX.current === null) return;
        const delta = e.clientX - pointerStartX.current;
        pointerStartX.current = null;
        if (Math.abs(delta) > 42) {
          goTo(delta < 0 ? safeIndex + 1 : safeIndex - 1);
        }
      }}
    >
      {/* 3D Perspective Stage */}
      <div className="relative overflow-hidden py-2" style={{ perspective: '1100px' }}>
        <div className="relative flex items-center justify-center min-h-[188px]">
          {items.map((item, idx) => {
            let offset = idx - safeIndex;
            if (items.length > 2) {
              if (offset > items.length / 2) offset -= items.length;
              if (offset < -items.length / 2) offset += items.length;
            }

            const absOffset = Math.abs(offset);
            const isCenter = offset === 0;
            const isVisible = absOffset <= 1;

            const translateX = offset * 58;
            const translateZ = -absOffset * 90;
            const rotateY = offset * -14;
            const scale = isCenter ? 1 : 0.88;

            return (
              <div
                key={item.id || idx}
                aria-hidden={!isCenter}
                onClick={!isCenter ? () => goTo(idx) : undefined}
                style={{
                  transform: `translate3d(${translateX}%, 0, ${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                  opacity: isCenter ? 1 : isVisible ? 0.58 : 0,
                  zIndex: 20 - absOffset,
                  pointerEvents: isVisible ? 'auto' : 'none',
                  transition:
                    'transform 340ms cubic-bezier(0.22, 1, 0.36, 1), opacity 280ms ease',
                }}
                className={`${
                  isCenter ? 'relative w-full max-w-[330px]' : 'absolute w-full max-w-[310px] cursor-pointer'
                }`}
              >
                {renderItem(item, { isActive: isCenter, index: idx })}
              </div>
            );
          })}
        </div>
      </div>

      {/* Controls: Arrows + Dots */}
      {items.length > 1 && (
        <div className="mt-2.5 flex items-center justify-between gap-2 px-1">
          <button
            type="button"
            onClick={() => goTo(safeIndex - 1)}
            aria-label="Previous slide"
            className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
              isDarkSurface
                ? 'bg-white/10 text-stone-200 hover:bg-white/20'
                : 'bg-[#f4f4f1] text-stone-700 hover:bg-stone-200 border border-[#e2e1dc]'
            }`}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-1.5" role="tablist" aria-label="Carousel slides">
            {items.map((item, idx) => (
              <button
                key={item.id || idx}
                type="button"
                role="tab"
                aria-selected={idx === safeIndex}
                aria-label={`Slide ${idx + 1} of ${items.length}`}
                onClick={() => goTo(idx)}
                className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                  idx === safeIndex
                    ? isDarkSurface
                      ? 'w-5 bg-emerald-400'
                      : 'w-5 bg-[#111214]'
                    : isDarkSurface
                      ? 'w-1.5 bg-white/25 hover:bg-white/45'
                      : 'w-1.5 bg-stone-300 hover:bg-stone-400'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => goTo(safeIndex + 1)}
            aria-label="Next slide"
            className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
              isDarkSurface
                ? 'bg-white/10 text-stone-200 hover:bg-white/20'
                : 'bg-[#f4f4f1] text-stone-700 hover:bg-stone-200 border border-[#e2e1dc]'
            }`}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
