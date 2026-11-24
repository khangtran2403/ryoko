import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { ProgressiveImage } from "./ProgressiveImage";

it("prioritizes a lead image and reveals it after loading", () => {
  const { container } = render(
    <ProgressiveImage
      src="https://images.example/hotel.jpg"
      alt="Riverside Hotel"
      width={1600}
      height={1000}
      priority
    />,
  );
  const image = screen.getByRole("img", { name: "Riverside Hotel" });
  expect(image).toHaveAttribute("loading", "eager");
  expect(image).toHaveAttribute("decoding", "async");
  expect(image).toHaveAttribute("fetchpriority", "high");
  expect(image).toHaveAttribute("width", "1600");
  expect(container.firstElementChild).toHaveAttribute("data-image-state", "loading");

  fireEvent.load(image);
  expect(container.firstElementChild).toHaveAttribute("data-image-state", "loaded");
});

it("replaces a failed image with an accessible fallback", () => {
  const { container } = render(
    <ProgressiveImage
      src="https://images.example/missing.jpg"
      alt="Riverside Hotel"
      width={800}
      height={600}
      fallbackLabel="Riverside Hotel image unavailable"
    />,
  );
  fireEvent.error(screen.getByRole("img", { name: "Riverside Hotel" }));

  expect(container.firstElementChild).toHaveAttribute("data-image-state", "error");
  expect(screen.getByRole("img", { name: "Riverside Hotel image unavailable" })).toBeVisible();
});

it("can load an interaction-revealed image eagerly without raising its fetch priority", () => {
  render(
    <ProgressiveImage
      src="https://images.example/gallery.jpg"
      alt="Riverside Hotel gallery"
      width={1600}
      height={1000}
      eager
    />,
  );

  const image = screen.getByRole("img", { name: "Riverside Hotel gallery" });
  expect(image).toHaveAttribute("loading", "eager");
  expect(image).not.toHaveAttribute("fetchpriority");
});
