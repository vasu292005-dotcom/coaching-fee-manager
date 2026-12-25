import { useCallback, useState } from 'react';
import { ToastContext } from './contextInstances';

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    ({ title, message, type = 'success', duration = null, action = null }) => {
      const resolvedDuration = duration !== null ? duration : action ? 6500 : 3800;
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, title, message, type, action }]);
      if (resolvedDuration > 0) {
        setTimeout(() => {
          removeToast(id);
        }, resolvedDuration);
      }
      return id;
    },
    [removeToast],
  );

  return (
    <ToastContext.Provider value={{ toasts, addToast, removeToast }}>
      {children}
    </ToastContext.Provider>
  );
}
