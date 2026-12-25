import { useEffect, useMemo, useState } from 'react';

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

function DigitReel({ targetDigit, staggerIndex, animate }) {
  const numericTarget = Number(targetDigit);
  const [settled, setSettled] = useState(!animate);

  useEffect(() => {
    if (!animate) return undefined;
    const raf = window.requestAnimationFrame(() => {
      setSettled(false);
      window.requestAnimationFrame(() => {
        setSettled(true);
      });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [numericTarget, animate]);

  const activeOffset = settled ? numericTarget : 0;

  return (
    <span
      className="inline-block relative h-[1.15em] overflow-hidden align-bottom leading-[1.15em]"
      aria-hidden="true"
    >
      <span
        className="flex flex-col will-change-transform"
        style={{
          transform: `translateY(-${activeOffset * 10}%)`,
          transitionProperty: 'transform',
          transitionDuration: `${380 + staggerIndex * 45}ms`,
          transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {DIGITS.map((d) => (
          <span key={d} className="block h-[1.15em] leading-[1.15em]">
            {d}
          </span>
        ))}
      </span>
    </span>
  );
}

/**
 * Rolling odometer animation for formatted numbers, INR totals, counts, and percentages.
 */
export function NumberOdometer({ value, className = '', animate = true }) {
  const formatted = String(value ?? '');
  const tokens = useMemo(() => {
    let digitIdx = 0;
    return formatted.split('').map((char, idx) => {
      const isDigit = char >= '0' && char <= '9';
      const stagger = isDigit ? digitIdx++ : 0;
      return { char, isDigit, key: `${idx}-${isDigit ? 'd' : char}`, stagger };
    });
  }, [formatted]);

  return (
    <span className={`inline-flex items-baseline tabular-nums ${className}`} aria-label={formatted}>
      {tokens.map((tok) =>
        tok.isDigit ? (
          <DigitReel
            key={tok.key}
            targetDigit={tok.char}
            staggerIndex={tok.stagger}
            animate={animate}
          />
        ) : (
          <span key={tok.key} aria-hidden="true">
            {tok.char}
          </span>
        ),
      )}
    </span>
  );
}
