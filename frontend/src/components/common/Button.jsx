const VARIANTS = {
  primary:
    'bg-[#111214] text-white hover:bg-[#24262b] active:bg-[#090a0b] border border-[#111214] shadow-[0_1px_2px_rgba(17,18,20,0.14),inset_0_1px_0_rgba(255,255,255,0.1)] focus-visible:ring-[#111214]',
  secondary:
    'bg-white text-[#111214] hover:bg-[#fafaf8] active:bg-[#f2f2ef] border border-[#e2e1dc] hover:border-[#cfcec7] shadow-[0_1px_2px_rgba(17,18,20,0.04)] focus-visible:ring-[#111214]',
  dark:
    'bg-[#111214] text-white hover:bg-[#24262b] active:bg-[#090a0b] border border-[#111214] shadow-[0_1px_2px_rgba(17,18,20,0.14)] focus-visible:ring-[#111214]',
  ghost:
    'bg-transparent text-stone-600 hover:bg-stone-200/55 hover:text-[#111214] active:bg-stone-200/80 border border-transparent focus-visible:ring-stone-400',
  danger:
    'bg-rose-700 text-white hover:bg-rose-800 active:bg-rose-900 border border-rose-700 shadow-[0_1px_2px_rgba(190,18,60,0.18)] focus-visible:ring-rose-600',
  success:
    'bg-emerald-700 text-white hover:bg-emerald-800 active:bg-emerald-900 border border-emerald-700 shadow-[0_1px_2px_rgba(4,120,87,0.2),inset_0_1px_0_rgba(255,255,255,0.12)] focus-visible:ring-emerald-600',
};

const SIZES = {
  xs: 'h-7 px-2.5 text-xs gap-1 rounded-lg',
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-lg',
  md: 'h-9 px-3.5 text-[13px] gap-2 rounded-lg',
  lg: 'h-10 px-4.5 text-sm gap-2 rounded-xl',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  className = '',
  disabled = false,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex items-center justify-center font-medium tracking-[-0.01em] transition-all duration-150 cursor-pointer select-none active:scale-[0.985] disabled:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:opacity-45 disabled:cursor-not-allowed ${VARIANTS[variant] || VARIANTS.primary} ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
