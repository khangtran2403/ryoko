import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { AdminBookingsPage } from "./AdminBookingsPage";

afterEach(() => vi.unstubAllGlobals());

it("renders filtered admin booking context and currency", async () => {
  const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({ bookings: [{ booking_id: 91, user_id: 7, customer_name: "Lan Nguyen", customer_email: "lan@example.com", room_type_id: 5, room_type_name: "River Suite", hotel_id: 3, hotel_name: "Riverside Hotel", check_in: "2030-01-10", check_out: "2030-01-13", number_of_nights: 3, rooms_count: 1, guest_count: 2, price_per_night: "1750000.00", total_price: "5250000.00", currency: "VND", status: "confirmed", created_at: "2029-01-01T00:00:00Z", updated_at: "2029-01-01T00:00:00Z" }], pagination: { page: 1, page_size: 20, has_more: false } }), { status: 200, headers: { "Content-Type": "application/json" } }));
  vi.stubGlobal("fetch", fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/admin?status=confirmed"]}><AdminBookingsPage /></MemoryRouter></QueryClientProvider>);

  expect(await screen.findByText("Lan Nguyen")).toBeInTheDocument();
  expect(screen.getByText("Riverside Hotel")).toBeInTheDocument();
  expect(screen.getByText("5.250.000 ₫")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Open →" })).toHaveAttribute("href", "/admin/bookings/91");
  expect(String(fetchMock.mock.calls[0][0])).toContain("status=confirmed");
});
