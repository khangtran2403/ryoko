import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import type { HotelImage } from "../types/hotels";
import { HotelGallery } from "./HotelGallery";

const images: HotelImage[] = [
  { id: 2, hotel_id: 3, image_url: "https://images.example/garden.jpg", is_primary: false, created_at: "2029-01-01T00:00:00Z" },
  { id: 1, hotel_id: 3, image_url: "https://images.example/river.jpg", is_primary: true, created_at: "2029-01-01T00:00:00Z" },
  { id: 3, hotel_id: 3, image_url: "https://images.example/lobby.jpg", is_primary: false, created_at: "2029-01-01T00:00:00Z" },
];

it("prioritizes the primary thumbnail and opens the selected photo in a named dialog", async () => {
  const user = userEvent.setup();
  render(<HotelGallery hotelName="Riverside Hotel" images={images} />);

  const primaryButton = screen.getByRole("button", { name: "View all photos: photo 1 of 3 for Riverside Hotel" });
  const primaryImage = primaryButton.querySelector("img");
  expect(primaryImage).toHaveAttribute("src", images[1].image_url);
  expect(primaryImage).toHaveAttribute("loading", "eager");
  expect(primaryImage).toHaveAttribute("fetchpriority", "high");

  const secondButton = screen.getByRole("button", { name: "View photo 2 of 3 for Riverside Hotel" });
  expect(secondButton.querySelector("img")).toHaveAttribute("loading", "lazy");
  expect(secondButton.querySelector("img")).not.toHaveAttribute("fetchpriority");

  await user.click(secondButton);

  const dialog = screen.getByRole("dialog", { name: "Riverside Hotel photos" });
  expect(dialog).toHaveAttribute("open");
  expect(within(dialog).getByRole("img", { name: "Riverside Hotel, photo 2 of 3" })).toHaveAttribute("loading", "eager");
  expect(within(dialog).getByText("Photo 2 of 3")).toHaveAttribute("aria-live", "polite");
});

it("supports button and arrow-key navigation and closes from its visible control", async () => {
  const user = userEvent.setup();
  render(<HotelGallery hotelName="Riverside Hotel" images={images} />);

  await user.click(screen.getByRole("button", { name: "View all photos: photo 1 of 3 for Riverside Hotel" }));
  const dialog = screen.getByRole("dialog", { name: "Riverside Hotel photos" });

  await user.click(within(dialog).getByRole("button", { name: "Next photo" }));
  expect(within(dialog).getByRole("img", { name: "Riverside Hotel, photo 2 of 3" })).toBeInTheDocument();

  fireEvent.keyDown(dialog, { key: "ArrowLeft" });
  expect(within(dialog).getByRole("img", { name: "Riverside Hotel, photo 1 of 3" })).toBeInTheDocument();

  await user.click(within(dialog).getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("dialog", { name: "Riverside Hotel photos" })).not.toBeInTheDocument();
});

it("shows an accessible non-interactive fallback when a hotel has no photos", () => {
  render(<HotelGallery hotelName="Riverside Hotel" images={[]} />);

  expect(screen.getByRole("region", { name: "Riverside Hotel photos" })).toBeInTheDocument();
  expect(screen.getByRole("img", { name: "Riverside Hotel image unavailable" })).toBeVisible();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
