import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { isRouteChunkError, RouteErrorView } from "./RouteErrorPage";

describe("RouteErrorView", () => {
  it("recognizes deployment chunk failures and offers a manual refresh", async () => {
    const reload = vi.fn();
    const user = userEvent.setup();

    render(
      <RouteErrorView
        error={new TypeError("Failed to fetch dynamically imported module: /assets/SearchPage-old.js")}
        onReload={reload}
      />,
    );

    expect(screen.getByRole("heading", { name: "Ryoko has been updated." })).toBeVisible();
    expect(screen.queryByText(/SearchPage-old/)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Refresh page" }));
    expect(reload).toHaveBeenCalledOnce();
  });

  it("uses neutral copy for unexpected route failures", () => {
    render(<RouteErrorView error={new Error("database URL should not be shown")} onReload={vi.fn()} />);

    expect(screen.getByRole("heading", { name: "We couldn't open this page." })).toBeVisible();
    expect(screen.queryByText(/database URL/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Return home" })).toHaveAttribute("href", "/");
  });
});

it("recognizes common browser and bundler chunk errors", () => {
  expect(isRouteChunkError(new Error("ChunkLoadError: Loading chunk 12 failed"))).toBe(true);
  expect(isRouteChunkError(new Error("Unable to preload CSS for /assets/page.css"))).toBe(true);
  expect(isRouteChunkError(new Error("ordinary render failure"))).toBe(false);
});
