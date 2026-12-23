import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';

export function ToastStack() {
  const { toasts, dismissToast } = useWorkspace();

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex w-[min(92vw,360px)] flex-col gap-2 pointer-events-none"
    >
      <AnimatePresence>
        {toasts.map((toast) => {
          const border =
            toast.tone === 'error'
              ? 'border-[#F16C6C]/40'
              : toast.tone === 'warning'
                ? 'border-[#F5B942]/40'
                : toast.tone === 'success'
                  ? 'border-[#16A36A]/45'
                  : 'border-[#9BAE9F]/25';

          const Icon =
            toast.tone === 'error'
              ? AlertCircle
              : toast.tone === 'warning'
                ? AlertCircle
                : toast.tone === 'success'
                  ? CheckCircle2
                  : Info;

          const iconColor =
            toast.tone === 'error'
              ? 'text-[#F16C6C]'
              : toast.tone === 'warning'
                ? 'text-[#F5B942]'
                : toast.tone === 'success'
                  ? 'text-[#9BE564]'
                  : 'text-[#9BAE9F]';

          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border ${border} bg-[#0D261C]/95 px-4 py-3 text-sm text-[#F4F8F3] shadow-xl backdrop-blur-md`}
            >
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="font-medium leading-snug">{toast.title}</p>
                {toast.message && (
                  <p className="mt-0.5 text-xs leading-relaxed text-[#9BAE9F]">{toast.message}</p>
                )}
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismissToast(toast.id)}
                className="shrink-0 rounded-md p-1 text-[#9BAE9F] transition-colors hover:bg-white/5 hover:text-[#F4F8F3]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
