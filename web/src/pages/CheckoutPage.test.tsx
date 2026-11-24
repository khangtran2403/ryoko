import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { CheckoutPage } from "./CheckoutPage";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderCheckout() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/checkout?city=Da+Nang&check_in=2030-01-10&check_out=2030-01-13&rooms_count=2&guest_count=3&page=1&page_size=9&sort=price_asc&hotel_id=3&room_type_id=7"]}>
        <Routes>
          <Route path="/checkout" element={<CheckoutPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function hotelDetails() {
  return {
    id: 3,
    name: "Riverside Hotel",
    address: "12 River Road",
    city: "Da Nang",
    description: "Beside the water.",
    images: [],
    amenities: [],
    room_types: [{
      id: 7,
      hotel_id: 3,
      name: "River Suite",
      description: "Waterfront calm.",
      price_per_night: 175,
      capacity: 4,
      total_rooms: 4,
      is_active: true,
      created_at: "2029-01-01T00:00:00Z",
      currency: "USD",
    }],
    review_summary: { average_rating: null, review_count: 0 },
  };
}

function availableRoom() {
  return [{
    id: 7,
    hotel_id: 3,
    name: "River Suite",
    description: "Waterfront calm.",
    price_per_night: 175,
    capacity: 4,
    total_rooms: 4,
    created_at: "2029-01-01T00:00:00Z",
    rooms_available: 3,
  }];
}

afterEach(() => {
  window.sessionStorage.clear();
  vi.unstubAllGlobals();
});

it("reviews the full stay and preserves criteria in the edit link", async () => {
  vi.stubGlobal("fetch", vi.fn<typeof fetch>(async (request) => {
    const url = String(request);
    if (url.includes("available-room-types")) return jsonResponse(availableRoom());
    if (url.endsWith("/hotels/3")) return jsonResponse(hotelDetails());
    return new Response("Not found", { status: 404 });
  }));

  renderCheckout();

  expect(await screen.findByRole("heading", { name: "Riverside Hotel" })).toBeInTheDocument();
  expect(screen.getByRole("navigation", { name: "Checkout progress" })).toBeInTheDocument();
  expect(screen.getByText("Jan 10, 2030")).toBeInTheDocument();
  expect(screen.getByText("Jan 13, 2030")).toBeInTheDocument();
  expect(screen.getByText("$175.00 × 3 nights × 2 rooms")).toBeInTheDocument();
  expect(screen.getByText("$1,050.00")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Reserve for estimated \$1,050\.00/ })).toBeEnabled();

  const editLink = screen.getByRole("link", { name: "Edit stay details" });
  expect(editLink).toHaveAttribute("href", expect.stringContaining("check_in=2030-01-10"));
  expect(editLink).toHaveAttribute("href", expect.stringContaining("rooms_count=2"));
  expect(editLink).not.toHaveAttribute("href", expect.stringContaining("room_type_id"));
  expect(editLink).not.toHaveAttribute("href", expect.stringContaining("hotel_id"));
});

it("announces an availability conflict and allows another attempt", async () => {
  vi.stubGlobal("fetch", vi.fn<typeof fetch>(async (request, init) => {
    const url = String(request);
    if (url.includes("available-room-types")) return jsonResponse(availableRoom());
    if (url.endsWith("/hotels/3")) return jsonResponse(hotelDetails());
    if (url.endsWith("/room-types/7/bookings") && init?.method === "POST") {
      return jsonResponse({ error: "booking conflict" }, 409);
    }
    return new Response("Not found", { status: 404 });
  }));
  const user = userEvent.setup();

  renderCheckout();
  const reserve = await screen.findByRole("button", { name: /Reserve for estimated \$1,050\.00/ });
  await user.click(reserve);

  expect(await screen.findByRole("alert")).toHaveTextContent("This room was just booked by someone else");
  expect(reserve).toBeEnabled();
});
