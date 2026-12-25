import { useEffect, useState } from 'react';

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789₹%#';

/**
 * Deterministic scramble-to-resolve text decode transition.
 */
export function TextDecode({ text = '', triggerKey, durationMs = 360, className = '' }) {
  const target = String(text ?? '');
  const [output, setOutput] = useState(target);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || !target) {
      const id = window.requestAnimationFrame(() => setOutput(target));
      return () => window.cancelAnimationFrame(id);
    }

    const totalSteps = Math.max(6, Math.round(durationMs / 28));
    let frame = 0;

    const intervalId = window.setInterval(() => {
      frame += 1;
      const progress = Math.min(1, frame / totalSteps);
      const lockedCount = Math.floor(progress * target.length);

      const next = target
        .split('')
        .map((ch, idx) => {
          if (idx < lockedCount || ch === ' ' || ch === '·' || ch === '—' || ch === ':') {
            return ch;
          }
          const glyphIndex = (idx * 7 + frame * 3) % GLYPHS.length;
          return GLYPHS[glyphIndex];
        })
        .join('');

      setOutput(next);
      if (frame >= totalSteps) {
        setOutput(target);
        window.clearInterval(intervalId);
      }
    }, 28);

    return () => window.clearInterval(intervalId);
  }, [target, triggerKey, durationMs]);

  return (
    <span className={className} aria-label={target}>
      {output}
    </span>
  );
}
