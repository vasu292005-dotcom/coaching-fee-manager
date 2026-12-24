import { ArrowLeft, Compass } from 'lucide-react';
import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
      <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-200/70 text-indigo-600 flex items-center justify-center mb-4">
        <Compass className="w-6 h-6" />
      </div>
      <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">Error 404</p>
      <h1 className="mt-2 text-2xl font-bold font-display text-slate-900">Page not found</h1>
      <p className="mt-1.5 text-sm text-slate-500 max-w-sm leading-relaxed">
        The workspace route you requested does not exist or has been moved.
      </p>
      <Link
        to="/dashboard"
        className="mt-6 inline-flex items-center justify-center gap-2 h-9 px-4 text-sm font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 shadow-xs transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Dashboard
      </Link>
    </div>
  );
}
