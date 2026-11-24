import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import { expect, it } from "vitest";
import { HotelSearchForm } from "./HotelSearchForm";

const initial = {
  city: "Da Nang",
  checkIn: "2099-01-10",
  checkOut: "2099-01-12",
  roomsCount: 1,
  guestCount: 2,
};

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}{location.search}</output>;
}

function renderSearchForm() {
  return render(
    <MemoryRouter>
      <HotelSearchForm initial={initial} />
      <LocationProbe />
    </MemoryRouter>,
  );
}

it("navigates with normalized criteria after valid submission", async () => {
  const user = userEvent.setup();
  renderSearchForm();

  const city = screen.getByLabelText("Where");
  await user.clear(city);
  await user.type(city, "  Hoi An  ");
  fireEvent.submit(screen.getByRole("form", { name: "Find a hotel" }));

  expect(screen.getByTestId("location")).toHaveTextContent(
    "/search?city=Hoi+An&check_in=2099-01-10&check_out=2099-01-12&rooms_count=1&guest_count=2&page=1&page_size=9&sort=price_asc",
  );
});

it("keeps cleared numeric controls empty and focuses the first invalid field", async () => {
  const user = userEvent.setup();
  renderSearchForm();

  const city = screen.getByLabelText("Where");
  const rooms = screen.getByLabelText("Rooms");
  await user.clear(city);
  await user.clear(rooms);

  expect(rooms).toHaveValue(null);
  fireEvent.submit(screen.getByRole("form", { name: "Find a hotel" }));

  expect(city).toHaveFocus();
  expect(city).toHaveAttribute("aria-invalid", "true");
  expect(city).toHaveAttribute("aria-describedby", "city-error");
  expect(screen.getByText("Enter a city to begin your search.")).toBeVisible();
  expect(screen.getByText("Enter the number of rooms.")).toBeVisible();
  expect(screen.getByTestId("location")).toHaveTextContent(/^\/$/);
});

it("rejects a past check-in date with an actionable message", async () => {
  renderSearchForm();
  const checkIn = screen.getByLabelText("Check in");

  fireEvent.input(checkIn, { target: { value: "2000-01-01" } });
  fireEvent.blur(checkIn);

  expect(checkIn).toHaveAttribute("aria-invalid", "true");
  expect(screen.getByText("Choose today or a future check-in date.")).toBeVisible();
});

it("revalidates an interacted check-out when check-in moves beyond it", async () => {
  renderSearchForm();
  const checkIn = screen.getByLabelText("Check in");
  const checkOut = screen.getByLabelText("Check out");

  fireEvent.input(checkOut, { target: { value: "2099-01-13" } });
  fireEvent.blur(checkOut);
  fireEvent.input(checkIn, { target: { value: "2099-01-13" } });

  await waitFor(() => {
    expect(checkOut).toHaveAttribute("min", "2099-01-14");
    expect(checkOut).toHaveAttribute("aria-invalid", "true");
  });
  expect(screen.getByText("Check-out must be after check-in.")).toBeVisible();

  fireEvent.input(checkOut, { target: { value: "2099-01-14" } });
  expect(checkOut).not.toHaveAttribute("aria-invalid");
  expect(screen.queryByText("Check-out must be after check-in.")).not.toBeInTheDocument();
});
