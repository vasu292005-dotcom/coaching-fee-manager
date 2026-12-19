import { Loader2 } from 'lucide-react';

export function LoadingState({
  variant = 'spinner',
  message = 'Loading coaching data...',
  rows = 5,
  cards = 4,
}) {
  if (variant === 'cards') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4" aria-busy="true">
        {Array.from({ length: cards }).map((_, idx) => (
          <div
            key={idx}
            className="bg-slate-50 rounded-xl border border-slate-200 p-5 shadow-xs animate-pulse space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="h-3 w-24 bg-slate-200 rounded" />
              <div className="h-9 w-9 bg-slate-200 rounded-xl" />
            </div>
            <div className="h-7 w-28 bg-slate-200 rounded" />
            <div className="h-3 w-36 bg-slate-200 rounded" />
          </div>
        ))}
      </div>
    );
  }

  if (variant === 'table') {
    return (
      <div
        className="bg-slate-50 rounded-xl border border-slate-200 shadow-xs overflow-hidden animate-pulse"
        aria-busy="true"
      >
        <div className="h-11 bg-slate-100 border-b border-slate-200 px-4 flex items-center gap-6">
          <div className="h-3 w-24 bg-slate-200 rounded" />
          <div className="h-3 w-32 bg-slate-200 rounded" />
          <div className="h-3 w-20 bg-slate-200 rounded ml-auto" />
        </div>
        <div className="divide-y divide-slate-200/70 bg-white">
          {Array.from({ length: rows }).map((_, idx) => (
            <div key={idx} className="px-4 py-3.5 flex items-center gap-6">
              <div className="h-4 w-36 bg-slate-200 rounded" />
              <div className="h-4 w-28 bg-slate-100 rounded" />
              <div className="h-4 w-20 bg-slate-200 rounded ml-auto" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex flex-col items-center justify-center py-12 px-4 bg-slate-50 rounded-xl border border-slate-200 shadow-xs"
      aria-busy="true"
    >
      <Loader2 className="w-7 h-7 text-slate-700 animate-spin" />
      <p className="mt-3 text-sm font-medium text-slate-600">{message}</p>
    </div>
  );
}
