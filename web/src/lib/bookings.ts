import { api } from "./api";
import type {
  Booking,
  BookingList,
  BookingStatusHistory,
  CreateBookingInput,
  PaymentSession,
  PaymentStatus,
} from "../types/booking";

export function createBooking(input: CreateBookingInput): Promise<Booking> {
  return api.request<Booking>(`/room-types/${input.roomTypeID}/bookings`, {
    method: "POST",
    headers: { "Idempotency-Key": input.idempotencyKey },
    body: JSON.stringify({
      check_in: input.checkIn,
      check_out: input.checkOut,
      rooms_count: input.roomsCount,
      guest_count: input.guestCount,
    }),
  });
}

export function initiatePayment(bookingID: number): Promise<PaymentSession> {
  return api.request<PaymentSession>(`/me/bookings/${bookingID}/payment-session`, {
    method: "POST",
  });
}

export function getPaymentStatus(bookingID: number): Promise<PaymentStatus> {
  return api.request<PaymentStatus>(`/me/bookings/${bookingID}/payment`);
}

export function listBookings(page: number, pageSize = 10): Promise<BookingList> {
  const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
  return api.request<BookingList>(`/me/bookings?${params}`);
}

export function getBooking(bookingID: number): Promise<Booking> {
  return api.request<Booking>(`/me/bookings/${bookingID}`);
}

export function getBookingHistory(bookingID: number): Promise<BookingStatusHistory[]> {
  return api.request<BookingStatusHistory[]>(`/me/bookings/${bookingID}/history`);
}

export function cancelBooking(bookingID: number): Promise<Booking> {
  return api.request<Booking>(`/me/bookings/${bookingID}/cancel`, { method: "POST" });
}
