import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import styles from "./ToastProvider.module.css";

export type ToastTone = "success" | "info" | "error";
export type ToastPriority = "polite" | "assertive";

export interface ToastInput {
  title: string;
  message?: string;
  tone?: ToastTone;
  priority?: ToastPriority;
  duration?: number;
}

interface ToastRecord extends Required<Omit<ToastInput, "message">> {
  id: string;
  message?: string;
  closing: boolean;
}

interface ToastContextValue {
  notify: (input: ToastInput) => string;
  dismiss: (id: string) => void;
}

interface Announcement {
  id: string;
  text: string;
}

const DEFAULT_DURATION = 6_000;
const EXIT_DURATION = 180;
const MAX_VISIBLE_TOASTS = 4;

const fallbackContext: ToastContextValue = {
  notify: () => "",
  dismiss: () => undefined,
};

const ToastContext = createContext<ToastContextValue>(fallbackContext);

function ToastItem({
  toast,
  index,
  dismiss,
}: {
  toast: ToastRecord;
  index: number;
  dismiss: (id: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const supportsPopover = typeof HTMLElement !== "undefined"
    && "popover" in HTMLElement.prototype
    && typeof HTMLElement.prototype.showPopover === "function";

  useEffect(() => {
    const element = ref.current;
    if (!element || !supportsPopover) return;

    try {
      if (!toast.closing) element.showPopover();
      else element.hidePopover();
    } catch {
      // React can unmount a toast between a timer firing and this effect.
    }
  }, [supportsPopover, toast.closing]);

  const position = {
    "--toast-offset": `${index * 92}px`,
  } as CSSProperties;

  return (
    <div
      ref={ref}
      id={toast.id}
      className={`${styles.toast} ${styles[toast.tone]}`}
      popover={supportsPopover ? "manual" : undefined}
      data-fallback={supportsPopover ? undefined : "true"}
      data-closing={toast.closing ? "true" : undefined}
      style={position}
    >
      <span className={styles.marker} aria-hidden="true" />
      <div className={styles.copy}>
        <strong>{toast.title}</strong>
        {toast.message && <p>{toast.message}</p>}
      </div>
      <button
        type="button"
        className={styles.close}
        aria-label={`Close ${toast.title} notification`}
        popoverTarget={toast.id}
        popoverTargetAction="hide"
        onClick={() => dismiss(toast.id)}
      >
        <span aria-hidden="true">×</span>
      </button>
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastRecord[]>([]);
  const [politeAnnouncement, setPoliteAnnouncement] = useState<Announcement | null>(null);
  const [assertiveAnnouncement, setAssertiveAnnouncement] = useState<Announcement | null>(null);
  const sequence = useRef(0);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: string) => {
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);

    setToasts((current) => current.map((toast) => (
      toast.id === id ? { ...toast, closing: true } : toast
    )));

    const removalTimer = setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
      timers.current.delete(id);
    }, EXIT_DURATION);
    timers.current.set(id, removalTimer);
  }, []);

  const notify = useCallback((input: ToastInput) => {
    const id = `ryoko-toast-${++sequence.current}`;
    const toast: ToastRecord = {
      id,
      title: input.title,
      message: input.message,
      tone: input.tone ?? "info",
      priority: input.priority ?? "polite",
      duration: input.duration ?? DEFAULT_DURATION,
      closing: false,
    };
    const announcement = { id, text: [toast.title, toast.message].filter(Boolean).join(". ") };

    setToasts((current) => [...current.filter((item) => !item.closing), toast].slice(-MAX_VISIBLE_TOASTS));
    if (toast.priority === "assertive") setAssertiveAnnouncement(announcement);
    else setPoliteAnnouncement(announcement);

    const timer = setTimeout(() => dismiss(id), toast.duration);
    timers.current.set(id, timer);
    return id;
  }, [dismiss]);

  useEffect(() => () => {
    timers.current.forEach(clearTimeout);
    timers.current.clear();
  }, []);

  const value = useMemo(() => ({ notify, dismiss }), [dismiss, notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className={styles.liveRegion} aria-live="polite" aria-atomic="true">
        {politeAnnouncement && <span key={politeAnnouncement.id}>{politeAnnouncement.text}</span>}
      </div>
      <div className={styles.liveRegion} aria-live="assertive" aria-atomic="true">
        {assertiveAnnouncement && <span key={assertiveAnnouncement.id}>{assertiveAnnouncement.text}</span>}
      </div>
      {toasts.map((toast, index) => (
        <ToastItem key={toast.id} toast={toast} index={index} dismiss={dismiss} />
      ))}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  return useContext(ToastContext);
}
