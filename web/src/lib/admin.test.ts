import { afterEach, expect, it, vi } from "vitest";
import { cancelAdminBooking, getAdminBooking, getAdminBookingHistory, listAdminBookings, listAdminPaymentsForBooking } from "./admin";

afterEach(() => vi.unstubAllGlobals());

it("uses the admin booking and payment routes", async () => {
  const fetchMock = vi.fn<typeof fetch>(async (request) => {
    const url = String(request);
    if (url.includes("/history")) return new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
    if (url.includes("/payments?")) return new Response(JSON.stringify({ payments: [], pagination: { page: 1, page_size: 10, has_more: false } }), { status: 200, headers: { "Content-Type": "application/json" } });
    return new Response(JSON.stringify({ booking_id: 91 }), { status: 200, headers: { "Content-Type": "application/json" } });
  });
  vi.stubGlobal("fetch", fetchMock);

  await listAdminBookings({ page: 2, hotelID: 3, status: "confirmed", checkInFrom: "2030-01-01", checkInTo: "2030-01-31" });
  await getAdminBooking(91);
  await getAdminBookingHistory(91);
  await listAdminPaymentsForBooking(91);
  await cancelAdminBooking(91, "Hotel maintenance");

  const urls = fetchMock.mock.calls.map(([request]) => String(request));
  expect(urls[0]).toContain("/admin/bookings?page=2&page_size=20&hotel_id=3&status=confirmed&check_in_from=2030-01-01&check_in_to=2030-01-31");
  expect(urls[1]).toMatch(/\/admin\/bookings\/91$/);
  expect(urls[2]).toMatch(/\/admin\/bookings\/91\/history$/);
  expect(urls[3]).toContain("/admin/payments?booking_id=91");
  expect(JSON.parse(String(fetchMock.mock.calls[4][1]?.body))).toEqual({ reason: "Hotel maintenance" });
});
