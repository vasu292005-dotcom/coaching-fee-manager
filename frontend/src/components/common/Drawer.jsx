import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

export function Drawer({ isOpen, onClose, title, subtitle, widthClass = 'max-w-lg', children }) {
  const titleId = useId();
  const drawerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const prevFocus = document.activeElement;
    const focusTimer = setTimeout(() => {
      drawerRef.current?.focus();
    }, 10);
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKey);
      if (prevFocus && typeof prevFocus.focus === 'function') {
        prevFocus.focus();
      }
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0b0c0e]/40 backdrop-blur-[2px] animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={drawerRef}
        tabIndex={-1}
        className={`w-full ${widthClass} bg-white h-full border-l border-[#e2e1dc] shadow-[-20px_0_50px_-15px_rgba(17,18,20,0.18)] flex flex-col animate-drawer-in focus:outline-none`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="flex items-start justify-between gap-3 px-6 py-4 border-b border-[#ecebe6] bg-[#fafaf8] shrink-0">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="text-base font-semibold font-display text-[#111214] tracking-[-0.015em] truncate"
            >
              {title}
            </h2>
            {subtitle && <p className="text-xs text-stone-500 mt-0.5 truncate">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="p-1.5 rounded-lg text-stone-400 hover:text-[#111214] hover:bg-stone-200/60 cursor-pointer transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}
