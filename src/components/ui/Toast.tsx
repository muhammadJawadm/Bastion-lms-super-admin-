import { useCallback, useRef, useState } from "react";
import { FaCheckCircle, FaExclamationTriangle, FaInfoCircle, FaTimes } from "react-icons/fa";
import { ToastContext, type ToastVariant } from "../../lib/useToast";

interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
}

const AUTO_DISMISS_MS = 4000;

const VARIANT_STYLES: Record<ToastVariant, { box: string; icon: React.ElementType; iconColor: string }> = {
  success: { box: "border-green-200 bg-green-50 text-green-800", icon: FaCheckCircle, iconColor: "text-green-500" },
  error: { box: "border-red-200 bg-red-50 text-red-800", icon: FaExclamationTriangle, iconColor: "text-red-500" },
  info: { box: "border-blue-200 bg-blue-50 text-blue-800", icon: FaInfoCircle, iconColor: "text-blue-500" },
};

// Mounted once, above the router, so a toast fired right before navigating
// away (e.g. after deleting a company) still shows up on the next page.
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const show = useCallback((message: string, variant: ToastVariant = "success") => {
    const id = nextId.current++;
    setToasts((prev) => [...prev, { id, message, variant }]);
    setTimeout(() => dismiss(id), AUTO_DISMISS_MS);
  }, [dismiss]);

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 p-4 sm:items-end">
        {toasts.map((t) => {
          const { box, icon: Icon, iconColor } = VARIANT_STYLES[t.variant];
          return (
            <div
              key={t.id}
              role="status"
              className={`pointer-events-auto flex w-full max-w-sm items-start gap-2.5 rounded-xl border px-4 py-3 shadow-lg ${box}`}
            >
              <Icon size={15} className={`mt-0.5 shrink-0 ${iconColor}`} />
              <p className="flex-1 text-sm">{t.message}</p>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                aria-label="Dismiss"
                className="shrink-0 text-current opacity-50 transition-opacity hover:opacity-100"
              >
                <FaTimes size={11} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
