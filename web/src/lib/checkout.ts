import { createBooking, initiatePayment } from "./bookings";
import { hotelSearchParams } from "./hotels";
import type { Booking, PaymentSession } from "../types/booking";
import type { HotelSearchCriteria } from "../types/hotels";

interface CheckoutAttempt {
  idempotencyKey: string;
  bookingID?: number;
}

export interface CheckoutSelection {
  hotelID: number;
  roomTypeID: number;
  criteria: HotelSearchCriteria;
}

export interface CheckoutResult {
  booking: Booking | null;
  bookingID: number;
  payment: PaymentSession;
}

function attemptStorageKey(selection: CheckoutSelection): string {
  const { criteria } = selection;
  return [
    "ryoko:checkout",
    selection.roomTypeID,
    criteria.checkIn,
    criteria.checkOut,
    criteria.roomsCount,
    criteria.guestCount,
  ].join(":");
}

function newIdempotencyKey(): string {
  return globalThis.crypto.randomUUID();
}

function readAttempt(storage: Storage, key: string): CheckoutAttempt {
  const stored = storage.getItem(key);
  if (stored) {
    try {
      const parsed = JSON.parse(stored) as CheckoutAttempt;
      if (typeof parsed.idempotencyKey === "string" && parsed.idempotencyKey) {
        return parsed;
      }
    } catch {
      // Replace malformed browser-local state with a fresh safe attempt.
    }
  }
  const attempt = { idempotencyKey: newIdempotencyKey() };
  storage.setItem(key, JSON.stringify(attempt));
  return attempt;
}

export function checkoutURL(selection: CheckoutSelection): string {
  const params = hotelSearchParams(selection.criteria);
  params.set("hotel_id", String(selection.hotelID));
  params.set("room_type_id", String(selection.roomTypeID));
  return `/checkout?${params}`;
}

export async function startCheckout(
  selection: CheckoutSelection,
  storage: Storage = window.sessionStorage,
): Promise<CheckoutResult> {
  const key = attemptStorageKey(selection);
  const attempt = readAttempt(storage, key);
  let booking: Booking | null = null;

  if (!attempt.bookingID) {
    booking = await createBooking({
      roomTypeID: selection.roomTypeID,
      checkIn: selection.criteria.checkIn,
      checkOut: selection.criteria.checkOut,
      roomsCount: selection.criteria.roomsCount,
      guestCount: selection.criteria.guestCount,
      idempotencyKey: attempt.idempotencyKey,
    });
    attempt.bookingID = booking.id;
    storage.setItem(key, JSON.stringify(attempt));
  }

  const bookingID = attempt.bookingID;
  if (!bookingID) throw new Error("Booking ID was not saved");
  const payment = await initiatePayment(bookingID);
  return { booking, bookingID, payment };
}

export function parseCheckoutSelection(params: URLSearchParams): CheckoutSelection | null {
  const hotelID = Number(params.get("hotel_id"));
  const roomTypeID = Number(params.get("room_type_id"));
  const city = params.get("city")?.trim() ?? "";
  const checkIn = params.get("check_in") ?? "";
  const checkOut = params.get("check_out") ?? "";
  const roomsCount = Number(params.get("rooms_count"));
  const guestCount = Number(params.get("guest_count"));
  const page = Number(params.get("page") || 1);
  const pageSize = Number(params.get("page_size") || 9);
  const sort = params.get("sort") || "price_asc";
  const positive = (value: number) => Number.isSafeInteger(value) && value > 0;

  if (
    !positive(hotelID) ||
    !positive(roomTypeID) ||
    !city ||
    !/^\d{4}-\d{2}-\d{2}$/.test(checkIn) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(checkOut) ||
    checkOut <= checkIn ||
    !positive(roomsCount) ||
    !positive(guestCount) ||
    !positive(page) ||
    !positive(pageSize) ||
    (sort !== "price_asc" && sort !== "price_desc")
  ) {
    return null;
  }

  return {
    hotelID,
    roomTypeID,
    criteria: {
      city,
      checkIn,
      checkOut,
      roomsCount,
      guestCount,
      page,
      pageSize,
      sort,
    },
  };
}
