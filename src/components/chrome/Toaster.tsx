import { Check, Info, X, AlertTriangle } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useToastStore } from '../../store/useToast';
import { cn } from '../../lib/utils';

export function Toaster() {
  const toasts = useToastStore(useShallow((state) => state.toasts));
  const dismiss = useToastStore((state) => state.dismiss);

  return (
    <div className="toaster" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => {
        const Icon = toast.tone === 'success' ? Check : toast.tone === 'error' ? AlertTriangle : Info;
        return (
          <div key={toast.id} className={cn('toast', `toast--${toast.tone}`)} role="status">
            <span className="toast__icon" aria-hidden="true">
              <Icon size={14} strokeWidth={2.6} />
            </span>
            <span className="toast__message">{toast.message}</span>
            <button type="button" className="toast__close" aria-label="Dismiss notification" onClick={() => dismiss(toast.id)}>
              <X size={13} aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
