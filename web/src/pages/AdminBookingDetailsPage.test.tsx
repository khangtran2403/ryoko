import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { AdminBookingDetailsPage } from "./AdminBookingDetailsPage";

function jsonResponse(body: unknown, status = 200) { return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }); }
afterEach(() => vi.unstubAllGlobals());

it("shows payment state and cancels with an audit reason", async () => {
  const detail = { booking_id: 91, user_id: 7, customer_name: "Lan Nguyen", customer_email: "lan@example.com", room_type_id: 5, room_type_name: "River Suite", hotel_id: 3, hotel_name: "Riverside Hotel", check_in: "2030-01-10", check_out: "2030-01-13", number_of_nights: 3, rooms_count: 1, guest_count: 2, price_per_night: "100.00", total_price: "300.00", currency: "USD", status: "confirmed", created_at: "2029-01-01T00:00:00Z", updated_at: "2029-01-01T00:00:00Z" };
  const payment = { id: 12, booking_id: 91, booking_status: "confirmed", customer_id: 7, customer_name: "Lan Nguyen", customer_email: "lan@example.com", hotel_id: 3, hotel_name: "Riverside Hotel", provider: "stripe", provider_payment_id: "pi_123", amount_minor: 30000, currency: "USD", status: "succeeded", failure_code: null, failure_message: null, paid_at: "2029-01-01T00:00:00Z", refunded_at: null, refund_attempts: 0, refund_available_at: null, refund_locked_at: null, created_at: "2029-01-01T00:00:00Z", updated_at: "2029-01-01T00:00:00Z" };
  const fetchMock = vi.fn<typeof fetch>(async (request, init) => {
    const url = String(request);
    if (url.endsWith("/cancel") && init?.method === "POST") return jsonResponse({ id: 91, status: "cancelled", updated_at: "2029-01-02T00:00:00Z" });
    if (url.endsWith("/history")) return jsonResponse([{ id: 1, booking_id: 91, from_status: null, to_status: "confirmed", changed_by_user_id: 1, reason: null, created_at: "2029-01-01T00:00:00Z" }]);
    if (url.includes("/admin/payments?")) return jsonResponse({ payments: [payment], pagination: { page: 1, page_size: 10, has_more: false } });
    if (url.endsWith("/admin/bookings/91")) return jsonResponse(detail);
    return new Response("Not found", { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const actions = userEvent.setup();

  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/admin/bookings/91"]}><Routes><Route path="/admin/bookings/:bookingID" element={<AdminBookingDetailsPage />} /></Routes></MemoryRouter></QueryClientProvider>);

  expect(await screen.findByRole("heading", { name: "Riverside Hotel" })).toBeInTheDocument();
  expect((await screen.findAllByText("$300.00")).length).toBe(2);
  expect(screen.getByText("succeeded")).toBeInTheDocument();
  await actions.click(screen.getByRole("button", { name: "Cancel as administrator" }));
  await actions.type(screen.getByLabelText("Cancellation reason"), "Hotel maintenance");
  await actions.click(screen.getByRole("button", { name: "Confirm cancellation" }));

  expect(await screen.findByText("cancelled")).toBeInTheDocument();
  const cancelCall = fetchMock.mock.calls.find(([request]) => String(request).endsWith("/cancel"));
  expect(JSON.parse(String(cancelCall?.[1]?.body))).toEqual({ reason: "Hotel maintenance" });
});
