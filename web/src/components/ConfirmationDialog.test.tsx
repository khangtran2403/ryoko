import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { ConfirmationDialog } from "./ConfirmationDialog";

it("uses a named native dialog and keeps the safe action first in focus order", async () => {
  const confirm = vi.fn();
  const cancel = vi.fn();
  const user = userEvent.setup();
  render(<ConfirmationDialog open title="Delete this review?" description="This cannot be undone." confirmLabel="Delete review" destructive onConfirm={confirm} onCancel={cancel} />);

  const dialog = screen.getByRole("dialog", { name: "Delete this review?" });
  expect(dialog).toHaveAttribute("open");
  expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
  await user.click(screen.getByRole("button", { name: "Delete review" }));
  expect(confirm).toHaveBeenCalledOnce();
});

it("prevents platform dismissal while an action is pending", () => {
  const cancel = vi.fn();
  render(<ConfirmationDialog open pending title="Cancel booking?" description="Please wait." confirmLabel="Cancel booking" onConfirm={vi.fn()} onCancel={cancel} />);

  const event = new Event("cancel", { cancelable: true });
  fireEvent(screen.getByRole("dialog"), event);
  expect(event.defaultPrevented).toBe(true);
  expect(cancel).not.toHaveBeenCalled();
});
