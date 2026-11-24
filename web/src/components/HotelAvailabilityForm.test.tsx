import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { HotelAvailabilityForm } from "./HotelAvailabilityForm";

it("validates the stay before submitting and connects the error to the field", async () => {
  const submit = vi.fn();
  const user = userEvent.setup();
  render(
    <HotelAvailabilityForm
      action="/hotels/3"
      city="Da Nang"
      initial={null}
      onSubmitCriteria={submit}
    />,
  );

  const checkOut = screen.getByLabelText("Check out");
  expect(checkOut).toHaveAttribute("aria-invalid", "false");
  await user.clear(checkOut);
  await user.click(screen.getByRole("button", { name: /Check availability/ }));

  expect(checkOut).toHaveFocus();
  expect(checkOut).toHaveAttribute("aria-invalid", "true");
  expect(checkOut).toHaveAttribute("aria-describedby", "availability-check_out-error");
  expect(document.getElementById("availability-check_out-error")).toBeVisible();
  expect(submit).not.toHaveBeenCalled();
});

it("submits normalized URL criteria for valid dates and positive counts", async () => {
  const submit = vi.fn();
  const user = userEvent.setup();
  render(
    <HotelAvailabilityForm
      action="/hotels/3"
      city="Da Nang"
      initial={{ city: "Da Nang", checkIn: "2030-01-10", checkOut: "2030-01-13", roomsCount: 1, guestCount: 2, page: 2, pageSize: 9, sort: "price_desc" }}
      onSubmitCriteria={submit}
    />,
  );

  await user.clear(screen.getByLabelText("Rooms"));
  await user.type(screen.getByLabelText("Rooms"), "2");
  await user.clear(screen.getByLabelText("Guests"));
  await user.type(screen.getByLabelText("Guests"), "4");
  await user.click(screen.getByRole("button", { name: /Check availability/ }));

  expect(submit).toHaveBeenCalledWith({
    city: "Da Nang",
    checkIn: "2030-01-10",
    checkOut: "2030-01-13",
    roomsCount: 2,
    guestCount: 4,
    page: 1,
    pageSize: 9,
    sort: "price_desc",
  });
});
