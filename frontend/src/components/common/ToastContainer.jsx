import { AlertCircle, CheckCircle2, Info, RotateCcw, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { useToast } from '../../hooks/useToast';
import { CollapseItem } from './CollapseItem';

const TOAST_STYLES = {
  success: {
    container: 'bg-[#111214] text-white border-[#27292e]',
    iconBg: 'bg-emerald-500/20 text-emerald-400',
    subtext: 'text-stone-300',
    icon: CheckCircle2,
  },
  error: {
    container: 'bg-[#111214] text-white border-rose-500/45',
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
  const [expanded, setExpanded] = useState(false);
  const [dismissingIds, setDismissingIds] = useState(() => new Set());
  const [busyActionId, setBusyActionId] = useState(null);
  const [dragDeltaMap, setDragDeltaMap] = useState({});
  const dragStartRef = useRef({});

  if (toasts.length === 0) return null;

  const visibleToasts = toasts.slice(-4);

  const handleDismiss = (id) => {
    setDismissingIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    window.setTimeout(() => {
      removeToast(id);
      setDismissingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }, 220);
  };

  const handleActionClick = async (toast) => {
    if (!toast.action?.onClick || busyActionId === toast.id) return;
    setBusyActionId(toast.id);
    try {
      await toast.action.onClick();
    } finally {
      setBusyActionId(null);
      handleDismiss(toast.id);
    }
  };

  return (
    <div
      className="fixed bottom-20 lg:bottom-5 right-4 z-50 w-[calc(100vw-2rem)] max-w-sm flex flex-col items-end"
      onMouseEnter={() => setExpanded(true)}
      onMouseLeave={() => setExpanded(false)}
      onFocus={() => setExpanded(true)}
      onBlur={() => setExpanded(false)}
      aria-live="polite"
    >
      {visibleToasts.length > 1 && (
        <div className="mb-1.5 flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#111214]/90 text-[10px] font-mono text-stone-300 border border-white/10 shadow-sm">
          <span>{visibleToasts.length} stacked</span>
          {!expanded && <span className="text-stone-500">· hover to fan out</span>}
        </div>
      )}

      <div className="w-full flex flex-col">
        {visibleToasts.map((toast, idx) => {
          const cfg = TOAST_STYLES[toast.type] || TOAST_STYLES.info;
          const Icon = cfg.icon;
          const depthFromFront = visibleToasts.length - 1 - idx;
          const isFront = depthFromFront === 0;
          const isCollapsing = dismissingIds.has(toast.id);
          const dragDelta = dragDeltaMap[toast.id] || 0;

          const stackedScale = expanded ? 1 : Math.max(0.9, 1 - depthFromFront * 0.04);
          const stackedMargin =
            idx === 0 ? 'mt-0' : expanded ? 'mt-2' : '-mt-11 sm:-mt-12';

          return (
            <CollapseItem
              key={toast.id}
              collapsed={isCollapsing}
              className={`w-full ${stackedMargin}`}
            >
              <div
                onPointerDown={(e) => {
                  dragStartRef.current[toast.id] = e.clientX;
                }}
                onPointerMove={(e) => {
                  if (dragStartRef.current[toast.id] === undefined) return;
                  const dx = e.clientX - dragStartRef.current[toast.id];
                  if (dx > 0) {
                    setDragDeltaMap((prev) => ({ ...prev, [toast.id]: dx }));
                  }
                }}
                onPointerUp={() => {
                  const dx = dragDeltaMap[toast.id] || 0;
                  delete dragStartRef.current[toast.id];
                  if (dx > 90) {
                    handleDismiss(toast.id);
                  } else {
                    setDragDeltaMap((prev) => ({ ...prev, [toast.id]: 0 }));
                  }
                }}
                style={{
                  transform: `translateX(${dragDelta}px) scale(${stackedScale})`,
                  opacity: isFront || expanded ? Math.max(0.2, 1 - dragDelta / 180) : 0.86 - depthFromFront * 0.12,
                  zIndex: 10 + idx,
                  transition:
                    'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease, margin 220ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
                className={`animate-toast-in origin-bottom flex items-start gap-3 p-3.5 rounded-xl border shadow-[0_14px_34px_-10px_rgba(17,18,20,0.45)] touch-pan-y ${cfg.container}`}
              >
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${cfg.iconBg}`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  {toast.title && (
                    <p className="text-[13px] font-semibold text-white">{toast.title}</p>
                  )}
                  {toast.message && (
                    <p className={`text-xs mt-0.5 leading-relaxed ${cfg.subtext}`}>
                      {toast.message}
                    </p>
                  )}
                  {toast.action && (
                    <button
                      type="button"
                      disabled={busyActionId === toast.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleActionClick(toast);
                      }}
                      className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/12 hover:bg-white/22 text-white text-[11px] font-semibold border border-white/15 cursor-pointer transition-colors disabled:opacity-50"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      {busyActionId === toast.id ? 'Undoing...' : toast.action.label || 'Undo'}
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleDismiss(toast.id)}
                  className="p-1 rounded-md text-stone-400 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
                  aria-label="Dismiss notification"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </CollapseItem>
          );
        })}
      </div>
    </div>
  );
}
