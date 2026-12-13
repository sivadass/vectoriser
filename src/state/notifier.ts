// Tiny pub/sub so non-React code (listeners, persistence) can raise toasts and aria-live messages.
export type ToastMode = "info" | "error" | "warning" | "success";
type ToastEvt = { kind: "toast"; mode: ToastMode; message: string };
type LiveEvt = { kind: "live"; message: string };
type Evt = ToastEvt | LiveEvt;
type Handler = (e: Evt) => void;

const handlers = new Set<Handler>();

export function subscribe(h: Handler): () => void {
  handlers.add(h);
  return () => handlers.delete(h);
}
export function toast(mode: ToastMode, message: string) {
  handlers.forEach((h) => h({ kind: "toast", mode, message }));
}
export function announce(message: string) {
  handlers.forEach((h) => h({ kind: "live", message }));
}
