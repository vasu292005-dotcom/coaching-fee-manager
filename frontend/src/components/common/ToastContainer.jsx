import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useToast } from '../../hooks/useToast';

const TOAST_STYLES = {
  success: {
    container: 'bg-[#111214] text-white border-[#27292e]',
    iconBg: 'bg-emerald-500/20 text-emerald-400',
    subtext: 'text-stone-300',
    icon: CheckCircle2,
  },
  error: {
    container: 'bg-[#111214] text-white border-rose-500/40',
    iconBg: 'bg-rose-500/20 text-rose-400',
    subtext: 'text-stone-300',
    icon: AlertCircle,
  },
  info: {
    container: 'bg-[#111214] text-white border-[#27292e]',
    iconBg: 'bg-stone-500/20 text-stone-300',
    subtext: 'text-stone-300',
    icon: Info,
  },
};

export function ToastContainer() {
  const { toasts, removeToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-5 right-4 z-50 flex flex-col gap-2 w-[calc(100vw-2rem)] max-w-sm">
      {toasts.map((toast) => {
        const cfg = TOAST_STYLES[toast.type] || TOAST_STYLES.info;
        const Icon = cfg.icon;
        return (
          <div
            key={toast.id}
            className={`animate-toast-in flex items-start gap-3 p-3.5 rounded-xl border shadow-[0_14px_34px_-10px_rgba(17,18,20,0.45)] ${cfg.container}`}
          >
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${cfg.iconBg}`}>
              <Icon className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              {toast.title && <p className="text-[13px] font-semibold text-white">{toast.title}</p>}
              {toast.message && (
                <p className={`text-xs mt-0.5 leading-relaxed ${cfg.subtext}`}>{toast.message}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              className="p-1 rounded-md text-stone-400 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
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
