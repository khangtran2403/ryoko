import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { HotelDetailsPage } from "./HotelDetailsPage";

function jsonResponse(body: unknown) {
  return new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
}

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}{location.search}</output>;
}

function renderHotelDetails(initialEntry: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/hotels/:hotelID" element={<HotelDetailsPage />} />
        </Routes>
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

it("renders review semantics and paginates through URL links", async () => {
  const hotel = { id: 3, name: "Riverside Hotel", address: "12 River Road", city: "Da Nang", description: "Beside the water.", images: [], amenities: [], room_types: [], review_summary: { average_rating: "4.50", review_count: 2 } };
  const fetchMock = vi.fn<typeof fetch>(async (request) => {
    const url = String(request);
    if (url.includes("/hotels/3/reviews?page=2")) return jsonResponse({ reviews: [{ id: 18, rating: 4, comment: "Quiet and thoughtful.", created_at: "2029-01-02T00:00:00Z", updated_at: "2029-01-02T00:00:00Z", reviewer_name: "Minh", room_type_name: "River Suite" }], pagination: { page: 2, page_size: 5, has_more: false } });
    if (url.includes("/hotels/3/reviews")) return jsonResponse({ reviews: [{ id: 19, rating: 5, comment: "Lovely from arrival to checkout.", created_at: "2029-01-03T00:00:00Z", updated_at: "2029-01-03T00:00:00Z", reviewer_name: "Lan", room_type_name: "Garden Room" }], pagination: { page: 1, page_size: 5, has_more: true } });
    if (url.endsWith("/hotels/3")) return jsonResponse(hotel);
    return new Response("Not found", { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();

  renderHotelDetails("/hotels/3");

  expect(await screen.findByText("Lovely from arrival to checkout.")).toBeInTheDocument();
  expect(screen.getByRole("list", { name: "Guest reviews" })).toBeInTheDocument();
  expect(screen.getByText("5 out of 5 stars")).toBeInTheDocument();
  expect(screen.getByText("Lan")).toBeInTheDocument();
  expect(document.title).toBe("Riverside Hotel in Da Nang | Ryoko");
  expect(document.head.querySelector('link[rel="canonical"]')).toHaveAttribute("href", "http://localhost:3000/hotels/3");
  expect(document.head.querySelector('script[type="application/ld+json"]')?.textContent).toContain('"@type":"Hotel"');

  const older = screen.getByRole("link", { name: "Older →" });
  expect(older).toHaveAttribute("href", expect.stringContaining("review_page=2"));
  await user.click(older);

  expect(await screen.findByText("Quiet and thoughtful.")).toBeInTheDocument();
  expect(screen.getByTestId("location")).toHaveTextContent("review_page=2");
  await waitFor(() => expect(screen.getByRole("heading", { name: "Guest notes, page 2" })).toHaveFocus());
  expect(screen.getByRole("link", { name: "← Newer" })).toHaveAttribute("href", "/hotels/3");
});

it("shows formatted stay dates and available rooms as a list", async () => {
  const hotel = {
    id: 3,
    name: "Riverside Hotel",
    address: "12 River Road",
    city: "Da Nang",
    description: "Beside the water.",
    images: [],
    amenities: [{ id: 1, name: "Breakfast", created_at: "2029-01-01T00:00:00Z" }],
    room_types: [{ id: 7, hotel_id: 3, name: "River Suite", description: "Waterfront calm.", price_per_night: 175, capacity: 2, total_rooms: 4, is_active: true, created_at: "2029-01-01T00:00:00Z", currency: "USD" }],
    review_summary: { average_rating: null, review_count: 0 },
  };
  vi.stubGlobal("fetch", vi.fn<typeof fetch>(async (request) => {
    const url = String(request);
    if (url.includes("/available-room-types")) return jsonResponse([{ id: 7, hotel_id: 3, name: "River Suite", description: "Waterfront calm.", price_per_night: 175, capacity: 2, total_rooms: 4, created_at: "2029-01-01T00:00:00Z", rooms_available: 3 }]);
    if (url.includes("/hotels/3/reviews")) return jsonResponse({ reviews: [], pagination: { page: 1, page_size: 5, has_more: false } });
    if (url.endsWith("/hotels/3")) return jsonResponse(hotel);
    return new Response("Not found", { status: 404 });
  }));

  renderHotelDetails("/hotels/3?city=Da+Nang&check_in=2030-01-10&check_out=2030-01-13&rooms_count=1&guest_count=2&page=1&page_size=9&sort=price_asc");

  expect(await screen.findByRole("heading", { name: "River Suite" })).toBeInTheDocument();
  expect(screen.getByText(/Jan 10, 2030/)).toBeInTheDocument();
  expect(screen.getByText(/Jan 13, 2030/)).toBeInTheDocument();
  expect(screen.getAllByText(/3 nights/).length).toBeGreaterThan(0);
  expect(screen.getByText("1 available room type")).toBeInTheDocument();
  expect(screen.getByRole("list", { name: "Available room types" })).toBeInTheDocument();
  expect(screen.getByRole("list", { name: "Amenities" })).toBeInTheDocument();
  expect(screen.getByText("$525.00")).toBeVisible();
  expect(screen.getByText("Nightly rate × 3 nights × 1 room")).toBeVisible();
  expect(screen.getByRole("link", { name: "Reserve this room — River Suite, estimated total $525.00" })).toHaveAttribute(
    "href",
    expect.stringContaining("hotel_id=3&room_type_id=7"),
  );
});

it("updates availability through URL state and focuses the refreshed room results", async () => {
  const hotel = {
    id: 3,
    name: "Riverside Hotel",
    address: "12 River Road",
    city: "Da Nang",
    description: "Beside the water.",
    images: [],
    amenities: [],
    room_types: [{ id: 7, hotel_id: 3, name: "River Suite", description: "Waterfront calm.", price_per_night: 175, capacity: 4, total_rooms: 4, is_active: true, created_at: "2029-01-01T00:00:00Z", currency: "USD" }],
    review_summary: { average_rating: null, review_count: 0 },
  };
  const fetchMock = vi.fn<typeof fetch>(async (request) => {
    const url = String(request);
    if (url.includes("/available-room-types")) return jsonResponse([{ id: 7, hotel_id: 3, name: "River Suite", description: "Waterfront calm.", price_per_night: 175, capacity: 4, total_rooms: 4, created_at: "2029-01-01T00:00:00Z", rooms_available: 2 }]);
    if (url.includes("/hotels/3/reviews")) return jsonResponse({ reviews: [], pagination: { page: 1, page_size: 5, has_more: false } });
    if (url.endsWith("/hotels/3")) return jsonResponse(hotel);
    return new Response("Not found", { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();

  renderHotelDetails("/hotels/3");
  expect(await screen.findByRole("heading", { name: "Riverside Hotel" })).toBeInTheDocument();
  expect(screen.getByText("Choose dates, rooms, and guests above to see live availability.")).toBeVisible();

  await user.clear(screen.getByLabelText("Check in"));
  await user.type(screen.getByLabelText("Check in"), "2030-02-10");
  await user.clear(screen.getByLabelText("Check out"));
  await user.type(screen.getByLabelText("Check out"), "2030-02-13");
  await user.clear(screen.getByLabelText("Rooms"));
  await user.type(screen.getByLabelText("Rooms"), "2");
  await user.clear(screen.getByLabelText("Guests"));
  await user.type(screen.getByLabelText("Guests"), "4");
  await user.click(screen.getByRole("button", { name: /Check availability/ }));

  await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("check_in=2030-02-10"));
  expect(screen.getByTestId("location")).toHaveTextContent("rooms_count=2");
  expect(screen.getByTestId("location")).toHaveTextContent("guest_count=4");
  expect(await screen.findByRole("heading", { name: "River Suite" })).toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole("heading", { name: "Choose your space." })).toHaveFocus());
  expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("rooms_count=2&guest_count=4"), expect.anything());
});
