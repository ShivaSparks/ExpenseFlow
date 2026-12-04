import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, RotateCcw, AlertCircle, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  message: string;
  tone?: 'lime' | 'neutral' | 'coral';
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastHostProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastHost({ toasts, onDismiss }: ToastHostProps) {
  return (
    <div
      aria-live="polite"
      className="fixed bottom-24 sm:bottom-6 right-4 sm:right-6 z-50 flex flex-col gap-2.5 max-w-[calc(100vw-2rem)] sm:max-w-sm pointer-events-none"
    >
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => {
          const isCoral = toast.tone === 'coral';
          const isLime = toast.tone === 'lime';
          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 380, damping: 28 }}
              className="pointer-events-auto flex items-center gap-3 rounded-2xl bg-[#14141F]/95 border border-[#EDE8DF]/14 px-4 py-3 shadow-[0_20px_50px_rgba(0,0,0,0.85)] backdrop-blur-xl"
            >
              {isCoral ? (
                <AlertCircle className="w-4 h-4 text-[#FF5A5F] shrink-0" />
              ) : (
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 ${isLime ? 'text-[var(--accent)]' : 'text-[#8E92A4]'}`}
                />
              )}
              <span className="text-sm text-[#EDE8DF] flex-1 leading-snug">{toast.message}</span>
              {toast.actionLabel && toast.onAction && (
                <button
                  type="button"
                  onClick={() => {
                    toast.onAction?.();
                    onDismiss(toast.id);
                  }}
                  className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold hover:brightness-110 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {toast.actionLabel}
                </button>
              )}
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label="Dismiss notification"
                className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-[#8E92A4] hover:text-[#EDE8DF] hover:bg-[#EDE8DF]/8 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
