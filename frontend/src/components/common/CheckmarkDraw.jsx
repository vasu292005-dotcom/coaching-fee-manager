/**
 * Animated SVG stroke-dashoffset checkmark draw for completed receipts & steps.
 */
export function CheckmarkDraw({
  size = 24,
  strokeWidth = 2.6,
  className = 'text-emerald-600',
  withCircle = true,
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 52 52"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {withCircle && (
        <circle
          cx="26"
          cy="26"
          r="23"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          className="animate-checkmark-circle opacity-85"
        />
      )}
      <path
        d="M15 27.5 L22.5 34.5 L37.5 18.5"
        stroke="currentColor"
        strokeWidth={strokeWidth + 0.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="animate-checkmark-tick"
      />
    </svg>
  );
}
