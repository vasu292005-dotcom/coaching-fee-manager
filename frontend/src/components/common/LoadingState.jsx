export function LoadingState({ rows = 4, variant = 'table', message }) {
  if (message) {
    return (
      <div className="bg-white rounded-xl border border-slate-200/85 p-10 text-center space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="w-9 h-9 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm font-medium text-slate-600">{message}</p>
      </div>
    );
  }

  if (variant === 'cards') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="bg-white rounded-xl border border-slate-200/85 p-5 animate-pulse space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
          >
            <div className="flex items-center justify-between">
              <div className="h-3 w-24 bg-slate-200/80 rounded" />
              <div className="h-8 w-8 bg-slate-100 rounded-lg" />
            </div>
            <div className="h-7 w-28 bg-slate-200 rounded" />
            <div className="h-3 w-36 bg-slate-100 rounded pt-1" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200/85 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="h-10 bg-slate-50/80 border-b border-slate-200/80" />
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="p-4 flex items-center gap-4 animate-pulse">
            <div className="h-8 w-8 bg-slate-100 rounded-full shrink-0" />
            <div className="h-4 w-36 bg-slate-200/80 rounded" />
            <div className="h-4 w-24 bg-slate-100 rounded hidden sm:block" />
            <div className="h-4 w-20 bg-slate-100 rounded ml-auto" />
          </div>
        ))}
      </div>
    </div>
  );
}
