export function LoadingState({ rows = 4, variant = 'table', message }) {
  if (message) {
    return (
      <div className="bg-white rounded-2xl border border-[#e6e5e0] p-10 text-center space-y-3">
        <div className="w-8 h-8 border-2 border-[#111214] border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm font-medium text-stone-600">{message}</p>
      </div>
    );
  }

  if (variant === 'cards') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="bg-white rounded-2xl border border-[#e6e5e0] p-5 animate-pulse space-y-3"
          >
            <div className="h-3 w-24 bg-stone-200/75 rounded" />
            <div className="h-7 w-28 bg-stone-200 rounded" />
            <div className="h-3 w-36 bg-stone-100 rounded" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-[#e6e5e0] overflow-hidden">
      <div className="h-10 bg-[#fafaf8] border-b border-[#ecebe6]" />
      <div className="divide-y divide-[#f1f0ec]">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="p-4 flex items-center gap-4 animate-pulse">
            <div className="h-8 w-8 bg-stone-100 rounded-full shrink-0" />
            <div className="h-4 w-36 bg-stone-200/80 rounded" />
            <div className="h-4 w-24 bg-stone-100 rounded hidden sm:block" />
            <div className="h-4 w-20 bg-stone-100 rounded ml-auto" />
          </div>
        ))}
      </div>
    </div>
  );
}
