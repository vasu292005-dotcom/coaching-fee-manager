import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useToast } from '../../hooks/useToast';

const TOAST_STYLES = {
  success: {
    container: 'bg-white border-emerald-200/90',
    iconBg: 'bg-emerald-50 text-emerald-600',
    icon: CheckCircle2,
  },
  error: {
    container: 'bg-white border-rose-200/90',
    iconBg: 'bg-rose-50 text-rose-600',
    icon: AlertCircle,
  },
  info: {
    container: 'bg-white border-indigo-200/90',
    iconBg: 'bg-indigo-50 text-indigo-600',
    icon: Info,
  },
};

export function ToastContainer() {
  const { toasts, removeToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-5 right-4 z-50 flex flex-col gap-2.5 w-[calc(100vw-2rem)] max-w-sm">
      {toasts.map((toast) => {
        const cfg = TOAST_STYLES[toast.type] || TOAST_STYLES.info;
        const Icon = cfg.icon;
        return (
          <div
            key={toast.id}
            className={`animate-toast-in flex items-start gap-3 p-3.5 rounded-xl border shadow-[0_10px_28px_-6px_rgba(15,23,42,0.14)] ${cfg.container}`}
          >
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${cfg.iconBg}`}>
              <Icon className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              {toast.title && <p className="text-[13px] font-semibold text-slate-900">{toast.title}</p>}
              {toast.message && (
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{toast.message}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer transition-colors"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
