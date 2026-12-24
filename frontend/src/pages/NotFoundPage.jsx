import { ArrowLeft, Compass } from 'lucide-react';
import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[#f7f7f5] flex flex-col items-center justify-center p-6 text-center">
      <div className="w-12 h-12 rounded-2xl bg-white border border-[#e6e5e0] text-[#111214] flex items-center justify-center mb-4 shadow-xs">
        <Compass className="w-5 h-5" />
      </div>
      <p className="text-[11px] font-mono font-semibold uppercase tracking-[0.12em] text-stone-500">
        Error 404
      </p>
      <h1 className="mt-2 text-2xl font-bold font-display text-[#111214] tracking-[-0.02em]">
        Page not found
      </h1>
      <p className="mt-1.5 text-sm text-stone-500 max-w-sm leading-relaxed">
        The workspace route you requested does not exist or has been moved.
      </p>
      <Link
        to="/dashboard"
        className="mt-6 inline-flex items-center justify-center gap-2 h-9 px-4 text-[13px] font-medium rounded-xl bg-[#111214] text-white hover:bg-[#24262b] transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Dashboard
      </Link>
    </div>
  );
}
