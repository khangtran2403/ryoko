import type { Currency } from "./hotels";

export interface Booking {
  id: number;
  user_id: number;
  room_type_id: number;
  check_in: string;
  check_out: string;
  number_of_nights: number;
  rooms_count: number;
  guest_count: number;
  price_per_night: string;
  total_price: string;
  currency: Currency;
  status: "pending_payment" | "confirmed" | "cancelled" | "completed";
  created_at: string;
  updated_at: string;
}

export interface CreateBookingInput {
  roomTypeID: number;
  checkIn: string;
  checkOut: string;
  roomsCount: number;
  guestCount: number;
  idempotencyKey: string;
}

export interface PaymentSession {
  payment_id: number;
  provider_payment_id: string;
  checkout_url?: string;
  client_secret?: string;
  amount_minor: number;
  currency: Currency;
}

export interface PaymentStatus {
  payment_id: number;
  booking_id: number;
  amount_minor: number;
  currency: Currency;
  status: "pending" | "succeeded" | "expired" | "refund_pending" | "refunded";
  paid_at: string | null;
  refunded_at: string | null;
  retryable: boolean;
  failure_code: "payment_failed" | null;
}

export interface BookingStatusHistory {
  id: number;
  booking_id: number;
  from_status: Booking["status"] | null;
  to_status: Booking["status"];
  changed_by_user_id: number | null;
  reason: string | null;
  created_at: string;
}

export interface BookingList {
  bookings: Booking[];
  pagination: {
    page: number;
    page_size: number;
    has_more: boolean;
  };
}
