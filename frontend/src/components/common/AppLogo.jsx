const SIZE_CLASSES = {
  sm: 'w-7 h-7 rounded-lg',
  md: 'w-8 h-8 rounded-xl',
  lg: 'w-9 h-9 rounded-xl',
  xl: 'w-11 h-11 rounded-2xl',
};

export function AppLogo({ size = 'md', className = '' }) {
  return (
    <div
      className={`${SIZE_CLASSES[size] || SIZE_CLASSES.md} overflow-hidden shrink-0 shadow-xs ring-1 ring-black/10 bg-[#042d9c] ${className}`}
    >
      <img
        src="/logo.jpg"
        alt="Coaching Fee Manager logo"
        className="w-full h-full object-cover scale-[1.06]"
      />
    </div>
  );
}
