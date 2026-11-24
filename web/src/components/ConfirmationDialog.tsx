import { useEffect, useId, useRef, type ReactNode } from "react";
import styles from "./ConfirmationDialog.module.css";

type ConfirmationDialogProps = {
  open: boolean;
  eyebrow?: string;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  pending?: boolean;
  destructive?: boolean;
  children?: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmationDialog({
  open,
  eyebrow = "Please confirm",
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  pending = false,
  destructive = false,
  children,
  onConfirm,
  onCancel,
}: ConfirmationDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const safeActionRef = useRef<HTMLButtonElement>(null);
  const titleID = useId();
  const descriptionID = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
      safeActionRef.current?.focus();
    } else if (!open && dialog.open) {
      dialog.returnValue = "controlled";
      if (typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
    }
  }, [open]);

  function handleClose() {
    const dialog = dialogRef.current;
    const returnValue = dialog?.returnValue ?? "";
    if (dialog) dialog.returnValue = "";
    if (returnValue !== "controlled" && returnValue !== "confirmed") onCancel();
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleID}
      aria-describedby={descriptionID}
      onCancel={(event) => {
        if (pending) event.preventDefault();
      }}
      onClose={handleClose}
    >
      <p className={styles.eyebrow}>{eyebrow}</p>
      <h2 id={titleID}>{title}</h2>
      <p id={descriptionID} className={styles.description}>{description}</p>
      {children}
      <div className={styles.actions}>
        <button
          className={destructive ? styles.destructive : styles.primary}
          type="button"
          disabled={pending}
          onClick={() => {
            const dialog = dialogRef.current;
            if (dialog) dialog.returnValue = "confirmed";
            onConfirm();
          }}
        >
          {pending ? "Working…" : confirmLabel}
        </button>
        <form method="dialog">
          <button ref={safeActionRef} type="submit" value="cancel" disabled={pending} autoFocus>{cancelLabel}</button>
        </form>
      </div>
    </dialog>
  );
}
