import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ToastProvider, useToast } from "./ToastProvider";

function Harness() {
  const { notify } = useToast();
  return (
    <>
      <button type="button" onClick={() => notify({ title: "Hotel saved", message: "The listing is ready.", tone: "success" })}>
        Show success
      </button>
      <button type="button" onClick={() => notify({ title: "Connection lost", tone: "error", priority: "assertive" })}>
        Show error
      </button>
    </>
  );
}

describe("ToastProvider", () => {
  afterEach(() => vi.useRealTimers());

  it("shows a dismissible toast and announces standard updates politely", () => {
    const { container } = render(<ToastProvider><Harness /></ToastProvider>);

    fireEvent.click(screen.getByRole("button", { name: "Show success" }));

    expect(screen.getByText("Hotel saved")).toBeVisible();
    expect(screen.getByText("The listing is ready.")).toBeVisible();
    expect(container.querySelector('[aria-live="polite"]')).toHaveTextContent(
      "Hotel saved. The listing is ready.",
    );
    expect(screen.getByRole("button", { name: "Close Hotel saved notification" })).toBeVisible();
  });

  it("uses the centralized assertive region only when requested", () => {
    const { container } = render(<ToastProvider><Harness /></ToastProvider>);

    fireEvent.click(screen.getByRole("button", { name: "Show error" }));

    expect(container.querySelector('[aria-live="assertive"]')).toHaveTextContent("Connection lost");
    expect(container.querySelector('[aria-live="polite"]')).toBeEmptyDOMElement();
  });

  it("auto-dismisses notifications after their timeout", () => {
    vi.useFakeTimers();
    render(<ToastProvider><Harness /></ToastProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Show success" }));

    act(() => vi.advanceTimersByTime(6_000 + 180));

    expect(screen.queryByText("Hotel saved")).not.toBeInTheDocument();
  });
});
