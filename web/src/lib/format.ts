import type { Currency } from "../types/hotels";

export function formatMoney(value: number, currency: Currency): string {
  return new Intl.NumberFormat(currency === "VND" ? "vi-VN" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "VND" ? 0 : 2,
  }).format(value);
}

function calendarDateEpoch(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const epoch = Date.UTC(year, month - 1, day);
  const date = new Date(epoch);

  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day
    ? epoch
    : null;
}

export function formatCalendarDate(value: string, locale = "en-US"): string {
  const epoch = calendarDateEpoch(value);
  if (epoch === null) return value;

  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(epoch);
}

export function stayLength(checkIn: string, checkOut: string): number {
  const checkInEpoch = calendarDateEpoch(checkIn);
  const checkOutEpoch = calendarDateEpoch(checkOut);
  if (checkInEpoch === null || checkOutEpoch === null) return 0;
  return Math.round((checkOutEpoch - checkInEpoch) / 86_400_000);
}

export function formatMinorMoney(value: number, currency: Currency): string {
  return formatMoney(currency === "USD" ? value / 100 : value, currency);
}
