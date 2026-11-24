import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useFieldValidation } from "../lib/formValidation";
import {
  dateInputValue,
  defaultPageSize,
  defaultSearchDates,
  nextDateInputValue,
} from "../lib/searchCriteria";
import type { HotelSearchCriteria } from "../types/hotels";
import styles from "./HotelAvailabilityForm.module.css";

type AvailabilityField = "check_in" | "check_out" | "rooms_count" | "guest_count";

interface AvailabilityDraft {
  checkIn: string;
  checkOut: string;
  roomsCount: string;
  guestCount: string;
}

interface HotelAvailabilityFormProps {
  action: string;
  city: string;
  initial: HotelSearchCriteria | null;
  onSubmitCriteria: (criteria: HotelSearchCriteria) => void;
}

const positiveWholeNumber = /^\d+$/;

function isPositiveWholeNumber(value: string) {
  const parsed = Number(value);
  return positiveWholeNumber.test(value) && Number.isSafeInteger(parsed) && parsed > 0;
}

export function HotelAvailabilityForm({ action, city, initial, onSubmitCriteria }: HotelAvailabilityFormProps) {
  const [today] = useState(() => dateInputValue(new Date()));
  const [fallbackDates] = useState(() => defaultSearchDates());
  const [draft, setDraft] = useState<AvailabilityDraft>(() => ({
    checkIn: initial?.checkIn ?? fallbackDates.checkIn,
    checkOut: initial?.checkOut ?? fallbackDates.checkOut,
    roomsCount: String(initial?.roomsCount ?? 1),
    guestCount: String(initial?.guestCount ?? 2),
  }));
  const checkOutRef = useRef<HTMLInputElement>(null);
  const earliestCheckOut = nextDateInputValue(draft.checkIn) ?? today;

  const rules = useMemo(() => ({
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
  const validation = useFieldValidation<AvailabilityField>(rules);

  useEffect(() => {
    setDraft({
      checkIn: initial?.checkIn ?? fallbackDates.checkIn,
      checkOut: initial?.checkOut ?? fallbackDates.checkOut,
      roomsCount: String(initial?.roomsCount ?? 1),
      guestCount: String(initial?.guestCount ?? 2),
    });
    validation.resetValidation();
  }, [
    fallbackDates.checkIn,
    fallbackDates.checkOut,
    initial?.checkIn,
    initial?.checkOut,
    initial?.guestCount,
    initial?.roomsCount,
    validation.resetValidation,
  ]);

  useEffect(() => {
    if (checkOutRef.current) validation.revalidateControl(checkOutRef.current);
  }, [draft.checkIn, validation.revalidateControl]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validation.validateForm(event.currentTarget)) return;

    onSubmitCriteria({
      city,
      checkIn: draft.checkIn,
      checkOut: draft.checkOut,
      roomsCount: Number(draft.roomsCount),
      guestCount: Number(draft.guestCount),
      page: 1,
      pageSize: initial?.pageSize ?? defaultPageSize,
      sort: initial?.sort ?? "price_asc",
    });
  }

  function errorFor(field: AvailabilityField) {
    const error = validation.errors[field];
    return error ? (
      <span id={`availability-${field}-error`} className={styles.fieldError}>
        <span aria-hidden="true">!</span> {error}
      </span>
    ) : null;
  }

  const announcedError = Object.values(validation.errors)[0] ?? "";

  return (
    <search className={styles.editor} aria-labelledby="availability-editor-heading">
      <div className={styles.heading}>
        <div>
          <p>Plan your stay</p>
          <h2 id="availability-editor-heading">Check your dates.</h2>
        </div>
        <span>{city}</span>
      </div>

      <form
        action={action}
        method="get"
        className={styles.form}
        onSubmit={submit}
        {...validation.formProps}
      >
        <div className={styles.field}>
          <label htmlFor="availability-check-in">Check in</label>
          <input
            id="availability-check-in"
            type="date"
            min={today}
            value={draft.checkIn}
            onChange={(event) => setDraft({ ...draft, checkIn: event.target.value })}
            required
            {...validation.fieldProps("check_in", "availability-check_in-error")}
            aria-invalid={Boolean(validation.errors.check_in)}
          />
          {errorFor("check_in")}
        </div>

        <div className={styles.field}>
          <label htmlFor="availability-check-out">Check out</label>
          <input
            ref={checkOutRef}
            id="availability-check-out"
            type="date"
            min={earliestCheckOut}
            value={draft.checkOut}
            onChange={(event) => setDraft({ ...draft, checkOut: event.target.value })}
            required
            {...validation.fieldProps("check_out", "availability-check_out-error")}
            aria-invalid={Boolean(validation.errors.check_out)}
          />
          {errorFor("check_out")}
        </div>

        <div className={styles.field}>
          <label htmlFor="availability-rooms">Rooms</label>
          <input
            id="availability-rooms"
            type="number"
            min="1"
            step="1"
            inputMode="numeric"
            value={draft.roomsCount}
            onChange={(event) => setDraft({ ...draft, roomsCount: event.target.value })}
            required
            {...validation.fieldProps("rooms_count", "availability-rooms_count-error")}
            aria-invalid={Boolean(validation.errors.rooms_count)}
          />
          {errorFor("rooms_count")}
        </div>

        <div className={styles.field}>
          <label htmlFor="availability-guests">Guests</label>
          <input
            id="availability-guests"
            type="number"
            min="1"
            step="1"
            inputMode="numeric"
            value={draft.guestCount}
            onChange={(event) => setDraft({ ...draft, guestCount: event.target.value })}
            required
            {...validation.fieldProps("guest_count", "availability-guest_count-error")}
            aria-invalid={Boolean(validation.errors.guest_count)}
          />
          {errorFor("guest_count")}
        </div>

        <button type="submit">Check availability <span aria-hidden="true">→</span></button>
        <p className={styles.visuallyHidden} aria-live="polite" aria-atomic="true">{announcedError}</p>
      </form>
    </search>
  );
}
