import { beforeEach, expect, it, vi } from "vitest";
import { setAccessToken } from "./api";
import { startCheckout, type CheckoutSelection } from "./checkout";

const selection: CheckoutSelection = {
  hotelID: 3,
  roomTypeID: 7,
  criteria: {
    city: "Da Nang",
    checkIn: "2030-01-10",
    checkOut: "2030-01-13",
    roomsCount: 1,
    guestCount: 2,
    page: 1,
    pageSize: 9,
    sort: "price_asc",
  },
};

const booking = {
  id: 88,
  user_id: 5,
  room_type_id: 7,
  check_in: "2030-01-10",
  check_out: "2030-01-13",
  number_of_nights: 3,
  rooms_count: 1,
  guest_count: 2,
  price_per_night: "100.00",
  total_price: "300.00",
  currency: "USD",
  status: "pending_payment",
  created_at: "2030-01-01T00:00:00Z",
  updated_at: "2030-01-01T00:00:00Z",
};

const payment = {
  payment_id: 9,
  provider_payment_id: "pi_test",
  client_secret: "pi_test_secret_value",
  amount_minor: 30000,
  currency: "USD",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(() => {
  sessionStorage.clear();
  setAccessToken(null);
  vi.unstubAllGlobals();
});

it("creates a booking with an idempotency key before starting payment", async () => {
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(jsonResponse(booking, 201))
    .mockResolvedValueOnce(jsonResponse(payment, 201));
  vi.stubGlobal("fetch", fetchMock);

  const result = await startCheckout(selection);

  expect(result).toMatchObject({ bookingID: 88, payment });
  expect(fetchMock).toHaveBeenCalledTimes(2);
  const bookingRequest = fetchMock.mock.calls[0];
  const headers = new Headers(bookingRequest[1]?.headers);
  expect(bookingRequest[0]).toMatch(/\/room-types\/7\/bookings$/);
  expect(headers.get("Idempotency-Key")).toBeTruthy();
  expect(JSON.parse(String(bookingRequest[1]?.body))).toEqual({
    check_in: "2030-01-10",
    check_out: "2030-01-13",
    rooms_count: 1,
    guest_count: 2,
  });
  expect(fetchMock.mock.calls[1][0]).toMatch(/\/me\/bookings\/88\/payment-session$/);
});

it("resumes payment without creating a duplicate booking", async () => {
  const firstFetch = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(jsonResponse(booking, 201))
    .mockResolvedValueOnce(jsonResponse(payment, 201));
  vi.stubGlobal("fetch", firstFetch);
  await startCheckout(selection);

  const retryFetch = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(payment, 201));
  vi.stubGlobal("fetch", retryFetch);
  const retried = await startCheckout(selection);

  expect(retried.booking).toBeNull();
  expect(retried.bookingID).toBe(88);
  expect(retryFetch).toHaveBeenCalledTimes(1);
  expect(retryFetch.mock.calls[0][0]).toMatch(/\/me\/bookings\/88\/payment-session$/);
});
