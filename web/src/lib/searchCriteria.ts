import type { HotelSearchCriteria } from "../types/hotels";

export const defaultPageSize = 9;

function positiveInteger(value: string | null, fallback?: number): number | null {
  if (!value && fallback !== undefined) return fallback;
  if (!value || !/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

export function parseSearchCriteria(params: URLSearchParams): HotelSearchCriteria | null {
  const city = params.get("city")?.trim() ?? "";
  const checkIn = params.get("check_in") ?? "";
  const checkOut = params.get("check_out") ?? "";
  const roomsCount = positiveInteger(params.get("rooms_count"));
  const guestCount = positiveInteger(params.get("guest_count"));
  const page = positiveInteger(params.get("page"), 1);
  const pageSize = positiveInteger(params.get("page_size"), defaultPageSize);
  const sort = params.get("sort") || "price_asc";
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;

  if (
    !city ||
    !datePattern.test(checkIn) ||
    !datePattern.test(checkOut) ||
    checkOut <= checkIn ||
    !roomsCount ||
    !guestCount ||
    !page ||
    !pageSize ||
    pageSize > 100 ||
    (sort !== "price_asc" && sort !== "price_desc")
  ) {
    return null;
  }

  return {
    city,
    checkIn,
    checkOut,
    roomsCount,
    guestCount,
    page,
    pageSize,
    sort,
  };
}

export function dateInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function nextDateInputValue(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year
    || date.getMonth() !== month - 1
    || date.getDate() !== day
  ) {
    return null;
  }

  date.setDate(date.getDate() + 1);
  return dateInputValue(date);
}

export function defaultSearchDates(today = new Date()): Pick<HotelSearchCriteria, "checkIn" | "checkOut"> {
  const checkIn = new Date(today);
  checkIn.setDate(checkIn.getDate() + 1);
  const checkOut = new Date(today);
  checkOut.setDate(checkOut.getDate() + 2);
  return { checkIn: dateInputValue(checkIn), checkOut: dateInputValue(checkOut) };
}
