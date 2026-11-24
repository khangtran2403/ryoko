import { useCallback, useEffect, useRef } from "react";
import { useBlocker } from "react-router-dom";
import { ConfirmationDialog } from "./ConfirmationDialog";

export function useUnsavedChanges(when: boolean) {
  const whenRef = useRef(when);
  const bypassRef = useRef(false);
  whenRef.current = when;

  const blocker = useBlocker(useCallback(({ currentLocation, nextLocation }) => {
    if (!whenRef.current || bypassRef.current) return false;
    return `${currentLocation.pathname}${currentLocation.search}${currentLocation.hash}`
      !== `${nextLocation.pathname}${nextLocation.search}${nextLocation.hash}`;
  }, []));

  useEffect(() => {
    if (!when) bypassRef.current = false;
  }, [when]);

  useEffect(() => {
    if (!when) return;

    function preventUnload(event: BeforeUnloadEvent) {
      if (bypassRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", preventUnload);
    return () => window.removeEventListener("beforeunload", preventUnload);
  }, [when]);

  const allowNavigation = useCallback(() => {
    bypassRef.current = true;
  }, []);

  const guard = (
    <ConfirmationDialog
      open={blocker.state === "blocked"}
      eyebrow="Unsaved changes"
      title="Leave without saving?"
      description="Your changes have not been saved. If you leave this page now, they will be lost."
      confirmLabel="Discard changes"
      cancelLabel="Keep editing"
      destructive
      onConfirm={() => {
        if (blocker.state !== "blocked") return;
        bypassRef.current = true;
        blocker.proceed();
      }}
      onCancel={() => {
        if (blocker.state === "blocked") blocker.reset();
      }}
    />
  );

  return { allowNavigation, guard };
}
