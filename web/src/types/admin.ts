import type { Booking, BookingStatusHistory } from "./booking";
import type { Currency } from "./hotels";

export interface AdminBooking {
  booking_id: number;
  user_id: number;
  customer_name: string;
  customer_email: string;
  room_type_id: number;
  room_type_name: string;
  hotel_id: number;
  hotel_name: string;
  check_in: string;
  check_out: string;
  number_of_nights: number;
  rooms_count: number;
  guest_count: number;
  price_per_night: string;
  total_price: string;
  currency: Currency;
  status: Booking["status"];
  created_at: string;
  updated_at: string;
}

export interface AdminBookingList {
  bookings: AdminBooking[];
  pagination: { page: number; page_size: number; has_more: boolean };
}

export interface AdminBookingFilters {
  hotelID?: number;
  status?: "confirmed" | "completed" | "cancelled";
  checkInFrom?: string;
  checkInTo?: string;
  page: number;
  pageSize?: number;
}

export interface AdminPayment {
  id: number;
  booking_id: number;
  booking_status: Booking["status"];
  customer_id: number;
  customer_name: string;
  customer_email: string;
  hotel_id: number;
  hotel_name: string;
  provider: string;
  provider_payment_id: string | null;
  amount_minor: number;
  currency: Currency;
  status: "pending" | "succeeded" | "expired" | "refund_pending" | "refunded";
  failure_code: string | null;
  failure_message: string | null;
  paid_at: string | null;
  refunded_at: string | null;
  refund_attempts: number;
  refund_available_at: string | null;
  refund_locked_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminPaymentList {
  payments: AdminPayment[];
  pagination: { page: number; page_size: number; has_more: boolean };
}

export interface AdminPaymentFilters {
  status?: AdminPayment["status"];
  provider?: string;
  bookingID?: number;
  page: number;
  pageSize?: number;
}

export interface AdminPaymentOperationsSummary {
  payment_counts: {
    pending: number;
    succeeded: number;
    expired: number;
    refund_pending: number;
    refunded: number;
  };
  refund_queue: {
    ready: number;
    delayed: number;
    leased: number;
    failed: number;
    oldest_pending_at: string | null;
  };
  currency_totals: Array<{
    currency: Currency;
    paid_count: number;
    paid_amount_minor: number;
    refunded_count: number;
    refunded_amount_minor: number;
  }>;
  oldest_pending_payment_at: string | null;
}

export interface AdminRefundAttempt {
  id: number;
  payment_id: number;
  attempt_number: number;
  status: "failed" | "succeeded";
  failure_code: string | null;
  failure_message: string | null;
  started_at: string;
  completed_at: string;
}

export interface AdminRefundAttemptList {
  attempts: AdminRefundAttempt[];
  pagination: { page: number; page_size: number; has_more: boolean };
}

export type AdminEmailStatus = "pending" | "processing" | "sent" | "failed";

export interface AdminEmailOutboxMessage {
  id: number;
  booking_id: number;
  event_type: string;
  recipient_email: string;
  status: AdminEmailStatus;
  attempts: number;
  available_at: string;
  locked_at: string | null;
  sent_at: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminEmailOutboxList {
  emails: AdminEmailOutboxMessage[];
  pagination: { page: number; page_size: number; has_more: boolean };
}

export interface AdminEmailOutboxFilters {
  status?: AdminEmailStatus;
  page: number;
  pageSize?: number;
}

export type AdminBookingHistory = BookingStatusHistory[];

export interface AdminHotel {
  id: number;
  name: string;
  address: string;
  city: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
}

export interface AdminHotelList {
  hotels: AdminHotel[];
  pagination: { page: number; page_size: number; has_more: boolean };
}

export interface HotelInput {
  name: string;
  address: string;
  city: string;
  description: string;
}

export interface RoomTypeInput {
  name: string;
  description: string;
  price_per_night: string;
  capacity: number;
  total_rooms: number;
}

export interface InventoryDay {
  date: string;
  total_rooms: number;
  rooms_booked: number;
  rooms_blocked: number;
  rooms_available: number;
  block_reason: string | null;
}

export interface InventoryResult {
  inventory: InventoryDay[];
}

export interface BlockedInventoryInput {
  date_from: string;
  date_to: string;
  rooms_blocked: number;
  block_reason: string;
}
