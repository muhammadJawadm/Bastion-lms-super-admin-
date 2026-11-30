import { createContext, useContext } from "react";

export type ToastVariant = "success" | "error" | "info";

export interface ToastContextValue {
  // Fire-and-forget feedback banner (e.g. "Course deleted successfully."),
  // auto-dismissed after a few seconds. Not for anything the admin must
  // acknowledge — those stay as inline Alerts or confirm dialogs.
  show: (message: string, variant?: ToastVariant) => void;
}

export const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast() must be used inside <ToastProvider>");
  return ctx;
}
