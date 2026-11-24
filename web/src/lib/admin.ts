import type { Booking } from "../types/booking";
import type { AdminBooking, AdminBookingFilters, AdminBookingHistory, AdminBookingList, AdminPaymentList } from "../types/admin";
import { api } from "./api";

export function listAdminBookings(filters: AdminBookingFilters): Promise<AdminBookingList> {
  const params = new URLSearchParams({ page: String(filters.page), page_size: String(filters.pageSize ?? 20) });
  if (filters.hotelID) params.set("hotel_id", String(filters.hotelID));
  if (filters.status) params.set("status", filters.status);
  if (filters.checkInFrom) params.set("check_in_from", filters.checkInFrom);
  if (filters.checkInTo) params.set("check_in_to", filters.checkInTo);
  return api.request<AdminBookingList>(`/admin/bookings?${params}`);
}

export function getAdminBooking(bookingID: number): Promise<AdminBooking> {
  return api.request<AdminBooking>(`/admin/bookings/${bookingID}`);
}

export function getAdminBookingHistory(bookingID: number): Promise<AdminBookingHistory> {
  return api.request<AdminBookingHistory>(`/admin/bookings/${bookingID}/history`);
}

export function cancelAdminBooking(bookingID: number, reason: string): Promise<Booking> {
  return api.request<Booking>(`/admin/bookings/${bookingID}/cancel`, { method: "POST", body: JSON.stringify({ reason }) });
}

export function listAdminPaymentsForBooking(bookingID: number): Promise<AdminPaymentList> {
  const params = new URLSearchParams({ booking_id: String(bookingID), page: "1", page_size: "10" });
  return api.request<AdminPaymentList>(`/admin/payments?${params}`);
}
