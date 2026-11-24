import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { RouteLoading } from "./RouteLoading";

it("announces a pending route without exposing its decorative mark", () => {
  render(<RouteLoading />);

  expect(screen.getByRole("status")).toHaveTextContent("Preparing your next view…");
  expect(screen.queryByText("旅")).toHaveAttribute("aria-hidden", "true");
});
