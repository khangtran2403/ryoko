import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useFieldValidation } from "../lib/formValidation";
import { hotelSearchParams } from "../lib/hotels";
import {
  dateInputValue,
  defaultPageSize,
  defaultSearchDates,
  nextDateInputValue,
} from "../lib/searchCriteria";
import type { HotelSearchCriteria } from "../types/hotels";
import styles from "./HotelSearchForm.module.css";

type SearchInitial = Pick<
  HotelSearchCriteria,
  "city" | "checkIn" | "checkOut" | "roomsCount" | "guestCount"
>;

type SearchField = "city" | "check_in" | "check_out" | "rooms_count" | "guest_count";

interface SearchDraft {
  city: string;
  checkIn: string;
  checkOut: string;
  roomsCount: string;
  guestCount: string;
}

interface HotelSearchFormProps {
  initial?: Partial<SearchInitial>;
  compact?: boolean;
}

const positiveWholeNumber = /^\d+$/;

function isPositiveWholeNumber(value: string) {
  const parsed = Number(value);
  return positiveWholeNumber.test(value) && Number.isSafeInteger(parsed) && parsed > 0;
}

export function HotelSearchForm({ initial, compact = false }: HotelSearchFormProps) {
  const [today] = useState(() => dateInputValue(new Date()));
  const [draft, setDraft] = useState<SearchDraft>(() => {
    const dates = defaultSearchDates();
    return {
      city: initial?.city ?? "Da Nang",
      checkIn: initial?.checkIn ?? dates.checkIn,
      checkOut: initial?.checkOut ?? dates.checkOut,
      roomsCount: String(initial?.roomsCount ?? 1),
      guestCount: String(initial?.guestCount ?? 2),
    };
  });
  const checkOutRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const earliestCheckOut = nextDateInputValue(draft.checkIn) ?? today;

  const rules = useMemo(() => ({
    city: {
      requiredMessage: "Enter a city to begin your search.",
      validate: (value: string) => value.trim() ? null : "Enter a city to begin your search.",
    },
    check_in: {
      requiredMessage: "Choose a check-in date.",
      validate: (value: string) => value && value < today
        ? "Choose today or a future check-in date."
        : null,
    },
    check_out: {
      requiredMessage: "Choose a check-out date.",
      validate: (value: string) => value && draft.checkIn && value <= draft.checkIn
        ? "Check-out must be after check-in."
        : null,
    },
    rooms_count: {
      requiredMessage: "Enter the number of rooms.",
      validate: (value: string) => value && !isPositiveWholeNumber(value)
        ? "Rooms must be a positive whole number."
        : null,
    },
    guest_count: {
      requiredMessage: "Enter the number of guests.",
      validate: (value: string) => value && !isPositiveWholeNumber(value)
        ? "Guests must be a positive whole number."
        : null,
    },
  }), [draft.checkIn, today]);

  const validation = useFieldValidation<SearchField>(rules);

  useEffect(() => {
    if (checkOutRef.current) validation.revalidateControl(checkOutRef.current);
  }, [draft.checkIn, validation.revalidateControl]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validation.validateForm(event.currentTarget)) return;

    const criteria: HotelSearchCriteria = {
      city: draft.city.trim(),
      checkIn: draft.checkIn,
      checkOut: draft.checkOut,
      roomsCount: Number(draft.roomsCount),
      guestCount: Number(draft.guestCount),
      page: 1,
      pageSize: defaultPageSize,
      sort: "price_asc",
    };
    navigate(`/search?${hotelSearchParams(criteria)}`);
  }

  function errorFor(field: SearchField) {
    const error = validation.errors[field];
    return error ? (
      <span id={`${field}-error`} className={styles.fieldError} aria-live="polite">
        <span aria-hidden="true">!</span> {error}
      </span>
    ) : null;
  }

  return (
    <search aria-label="Hotel search">
      <form
        action="/search"
        method="get"
        aria-label="Find a hotel"
        className={`${styles.form} ${compact ? styles.compact : ""}`}
        onSubmit={submit}
        {...validation.formProps}
      >
        <div className={`${styles.field} ${styles.destination}`}>
          <label htmlFor="hotel-search-city">Where</label>
          <input
            id="hotel-search-city"
            value={draft.city}
            onChange={(event) => setDraft({ ...draft, city: event.target.value })}
            placeholder="City"
            autoComplete="address-level2"
            enterKeyHint="next"
            required
            {...validation.fieldProps("city", "city-error")}
          />
          {errorFor("city")}
        </div>

        <div className={styles.field}>
          <label htmlFor="hotel-search-check-in">Check in</label>
          <input
            id="hotel-search-check-in"
            type="date"
            min={today}
            value={draft.checkIn}
            onChange={(event) => setDraft({ ...draft, checkIn: event.target.value })}
            required
            {...validation.fieldProps("check_in", "check_in-error")}
          />
          {errorFor("check_in")}
        </div>

        <div className={styles.field}>
          <label htmlFor="hotel-search-check-out">Check out</label>
          <input
            ref={checkOutRef}
            id="hotel-search-check-out"
            type="date"
            min={earliestCheckOut}
            value={draft.checkOut}
            onChange={(event) => setDraft({ ...draft, checkOut: event.target.value })}
            required
            {...validation.fieldProps("check_out", "check_out-error")}
          />
          {errorFor("check_out")}
        </div>

        <div className={styles.field}>
          <label htmlFor="hotel-search-rooms">Rooms</label>
          <input
            id="hotel-search-rooms"
            type="number"
            min="1"
            step="1"
            inputMode="numeric"
            value={draft.roomsCount}
            onChange={(event) => setDraft({ ...draft, roomsCount: event.target.value })}
            required
            {...validation.fieldProps("rooms_count", "rooms_count-error")}
          />
          {errorFor("rooms_count")}
        </div>

        <div className={styles.field}>
          <label htmlFor="hotel-search-guests">Guests</label>
          <input
            id="hotel-search-guests"
            type="number"
            min="1"
            step="1"
            inputMode="numeric"
            value={draft.guestCount}
            onChange={(event) => setDraft({ ...draft, guestCount: event.target.value })}
            required
            {...validation.fieldProps("guest_count", "guest_count-error")}
          />
          {errorFor("guest_count")}
        </div>

        <button type="submit">Search stays <span aria-hidden="true">→</span></button>
      </form>
    </search>
  );
}
