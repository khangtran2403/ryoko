import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";
import { RoomSelectionCard } from "./RoomSelectionCard";

it("shows a transparent multi-room estimate and a disambiguated checkout link", () => {
  render(
    <MemoryRouter>
      <ul>
        <RoomSelectionCard
          room={{ id: 7, hotel_id: 3, name: "River Suite", description: "Waterfront calm.", price_per_night: 175, capacity: 4, total_rooms: 5, created_at: "2029-01-01T00:00:00Z", rooms_available: 2 }}
          currency="USD"
          criteria={{ city: "Da Nang", checkIn: "2030-01-10", checkOut: "2030-01-13", roomsCount: 2, guestCount: 4, page: 1, pageSize: 9, sort: "price_asc" }}
          checkoutHref="/checkout?room_type_id=7"
        />
      </ul>
    </MemoryRouter>,
  );

  expect(screen.getByRole("article")).toHaveTextContent("Only 2 rooms available for these dates");
  expect(screen.getByText("Nightly rate", { selector: "dt" })).toBeInTheDocument();
  expect(screen.getByText("$175.00")).toBeVisible();
  expect(screen.getByText("$1,050.00")).toBeVisible();
  expect(screen.getByText("Nightly rate × 3 nights × 2 rooms")).toBeVisible();
  expect(screen.getByRole("link", { name: "Reserve this room — River Suite, estimated total $1,050.00" })).toHaveAttribute("href", "/checkout?room_type_id=7");
});
