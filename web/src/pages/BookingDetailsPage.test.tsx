import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { BookingDetailsPage } from "./BookingDetailsPage";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("shows a cancellation conflict without replacing authoritative booking data", async () => {
  const booking = { id: 88, user_id: 7, room_type_id: 7, check_in: "2030-01-10", check_out: "2030-01-13", number_of_nights: 3, rooms_count: 1, guest_count: 2, price_per_night: "100.00", total_price: "300.00", currency: "USD", status: "confirmed", created_at: "2029-01-01T00:00:00Z", updated_at: "2029-01-01T00:00:00Z" };
  const fetchMock = vi.fn<typeof fetch>(async (request, init) => {
    const url = String(request);
    if (url.endsWith("/me/bookings/88/cancel") && init?.method === "POST") return new Response("Booking cannot be cancelled", { status: 409 });
    if (url.endsWith("/me/bookings/88/history")) return jsonResponse([{ id: 1, booking_id: 88, from_status: "pending_payment", to_status: "confirmed", changed_by_user_id: 7, reason: "payment succeeded", created_at: "2029-01-01T00:00:00Z" }]);
    if (url.endsWith("/me/bookings/88/payment")) return jsonResponse({ payment_id: 9, booking_id: 88, amount_minor: 30000, currency: "USD", status: "succeeded", paid_at: "2029-01-01T00:00:00Z", refunded_at: null, retryable: false, failure_code: null });
    if (url.endsWith("/me/bookings/88")) return jsonResponse(booking);
    if (url.endsWith("/room-types/7")) return jsonResponse({ id: 7, hotel_id: 3, name: "River Suite", description: null, price_per_night: 100, capacity: 2, total_rooms: 5, is_active: true, created_at: "2026-01-01T00:00:00Z", currency: "USD" });
    if (url.endsWith("/hotels/3")) return jsonResponse({ id: 3, name: "Riverside Hotel", address: "12 River Road", city: "Da Nang", description: null, images: [], amenities: [], room_types: [], review_summary: { average_rating: null, review_count: 0 } });
    return new Response("Not found", { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const actions = userEvent.setup();

  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/bookings/88"]}><Routes><Route path="/bookings/:bookingID" element={<BookingDetailsPage />} /></Routes></MemoryRouter></QueryClientProvider>);

  await screen.findByRole("heading", { name: "Riverside Hotel" });
  await actions.click(screen.getByRole("button", { name: "Cancel booking" }));
  const confirmation = screen.getByRole("dialog", { name: "Cancel this booking?" });
  expect(confirmation).toHaveTextContent("Reserved inventory will be restored");
  await actions.click(within(confirmation).getByRole("button", { name: "Cancel booking" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("can no longer be cancelled");
  expect(screen.getAllByText("confirmed", { selector: "span" }).length).toBeGreaterThan(0);
});

it("lets a guest review a completed booking", async () => {
  const completedBooking = { id: 88, user_id: 7, room_type_id: 7, check_in: "2029-01-10", check_out: "2029-01-13", number_of_nights: 3, rooms_count: 1, guest_count: 2, price_per_night: "100.00", total_price: "300.00", currency: "USD", status: "completed", created_at: "2029-01-01T00:00:00Z", updated_at: "2029-01-14T00:00:00Z" };
  const createdReview = { id: 19, booking_id: 88, rating: 5, comment: "A calm, beautiful stay.", created_at: "2029-01-15T00:00:00Z", updated_at: "2029-01-15T00:00:00Z", edited_at: null, deleted_at: null };
  const fetchMock = vi.fn<typeof fetch>(async (request, init) => {
    const url = String(request);
    if (url.endsWith("/me/bookings/88/review") && init?.method === "POST") return jsonResponse(createdReview, 201);
    if (url.endsWith("/me/bookings/88/review")) return new Response("Review not found", { status: 404 });
    if (url.endsWith("/me/bookings/88/history")) return jsonResponse([]);
    if (url.endsWith("/me/bookings/88/payment")) return jsonResponse({ payment_id: 9, booking_id: 88, amount_minor: 30000, currency: "USD", status: "succeeded", paid_at: "2029-01-01T00:00:00Z", refunded_at: null, retryable: false, failure_code: null });
    if (url.endsWith("/me/bookings/88")) return jsonResponse(completedBooking);
    if (url.endsWith("/room-types/7")) return jsonResponse({ id: 7, hotel_id: 3, name: "River Suite", description: null, price_per_night: 100, capacity: 2, total_rooms: 5, is_active: true, created_at: "2026-01-01T00:00:00Z", currency: "USD" });
    if (url.endsWith("/hotels/3")) return jsonResponse({ id: 3, name: "Riverside Hotel", address: "12 River Road", city: "Da Nang", description: null, images: [], amenities: [], room_types: [], review_summary: { average_rating: "0.00", review_count: 0 } });
    if (url.includes("/hotels/3/reviews")) return jsonResponse({ reviews: [], pagination: { page: 1, page_size: 5, has_more: false } });
    return new Response("Not found", { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const actions = userEvent.setup();

  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/bookings/88"]}><Routes><Route path="/bookings/:bookingID" element={<BookingDetailsPage />} /></Routes></MemoryRouter></QueryClientProvider>);

  await screen.findByRole("heading", { name: "How was your stay?" });
  await actions.type(await screen.findByRole("textbox", { name: /Share a few details/i }), "A calm, beautiful stay.");
  await actions.click(screen.getByRole("button", { name: "Publish review" }));

  expect(await screen.findByText("A calm, beautiful stay.")).toBeInTheDocument();
  const createCall = fetchMock.mock.calls.find(([request, init]) => String(request).endsWith("/me/bookings/88/review") && init?.method === "POST");
  expect(createCall).toBeDefined();
  expect(JSON.parse(String(createCall?.[1]?.body))).toEqual({ rating: 5, comment: "A calm, beautiful stay." });
  expect(screen.getByRole("button", { name: "Edit once" })).toBeInTheDocument();
});
