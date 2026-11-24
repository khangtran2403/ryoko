import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useToast } from "../components/ToastProvider";
import { useUnsavedChanges } from "../components/UnsavedChangesGuard";
import { createRoomType, updateRoomType } from "../lib/adminRoomTypes";
import { ApiError } from "../lib/api";
import { useFieldValidation, type FieldValidationRules } from "../lib/formValidation";
import { getHotelDetails, getRoomType } from "../lib/hotels";
import type { RoomTypeInput } from "../types/admin";
import styles from "./AdminRoomTypeFormPage.module.css";

interface RoomTypeFormState {
  name: string;
  description: string;
  price_per_night: string;
  capacity: string;
  total_rooms: string;
}

type RoomTypeRequiredField = "name" | "price_per_night" | "capacity" | "total_rooms";

const emptyForm: RoomTypeFormState = {
  name: "",
  description: "",
  price_per_night: "",
  capacity: "1",
  total_rooms: "1",
};

const pricePattern = /^[0-9]{1,8}(?:\.[0-9]{1,2})?$/;
const positiveIntegerPattern = /^[1-9][0-9]*$/;

const roomTypeValidationRules = {
  name: {
    requiredMessage: "Enter a room type name.",
    validate: (value: string) => value.trim() ? null : "Enter a room type name.",
  },
  price_per_night: {
    requiredMessage: "Enter the price per night.",
    validate: (value: string) => {
      if (!value) return null;
      if (!pricePattern.test(value)) return "Use up to 8 digits and no more than 2 decimal places.";
      return /[1-9]/.test(value) ? null : "Enter a price greater than zero.";
    },
  },
  capacity: {
    requiredMessage: "Enter the guest capacity.",
    validate: (value: string) => !value || positiveIntegerPattern.test(value)
      ? null
      : "Enter a whole number of at least 1 guest.",
  },
  total_rooms: {
    requiredMessage: "Enter the total room count.",
    validate: (value: string) => !value || positiveIntegerPattern.test(value)
      ? null
      : "Enter a whole number of at least 1 room.",
  },
} satisfies FieldValidationRules<RoomTypeRequiredField>;

export function AdminRoomTypeFormPage() {
  const params = useParams();
  const hotelID = Number(params.hotelID);
  const rawRoomTypeID = params.roomTypeID;
  const isEditing = rawRoomTypeID !== undefined;
  const roomTypeID = Number(rawRoomTypeID);
  const validHotelID = Number.isSafeInteger(hotelID) && hotelID > 0;
  const validRoomTypeID = !isEditing || (Number.isSafeInteger(roomTypeID) && roomTypeID > 0);
  const [form, setForm] = useState<RoomTypeFormState>(emptyForm);
  const [initialForm, setInitialForm] = useState<RoomTypeFormState>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const validation = useFieldValidation(roomTypeValidationRules);
  const unsavedChanges = useUnsavedChanges(
    form.name !== initialForm.name
      || form.description !== initialForm.description
      || form.price_per_night !== initialForm.price_per_night
      || form.capacity !== initialForm.capacity
      || form.total_rooms !== initialForm.total_rooms,
  );
  const hotel = useQuery({ queryKey: ["hotel", hotelID], queryFn: () => getHotelDetails(hotelID), enabled: validHotelID });
  const roomType = useQuery({ queryKey: ["room-type", roomTypeID], queryFn: () => getRoomType(roomTypeID), enabled: isEditing && validRoomTypeID });

  useEffect(() => {
    if (!roomType.data) return;
    const loadedForm = {
      name: roomType.data.name,
      description: roomType.data.description ?? "",
      price_per_night: String(roomType.data.price_per_night),
      capacity: String(roomType.data.capacity),
      total_rooms: String(roomType.data.total_rooms),
    };
    setForm(loadedForm);
    setInitialForm(loadedForm);
  }, [roomType.data]);

  const save = useMutation({
    mutationFn: (input: RoomTypeInput) => isEditing ? updateRoomType(roomTypeID, input) : createRoomType(hotelID, input),
    onSuccess: async (saved) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "hotels", hotelID, "room-types"] }),
        queryClient.invalidateQueries({ queryKey: ["hotel", hotelID] }),
      ]);
      queryClient.setQueryData(["room-type", saved.id], saved);
      notify({ title: isEditing ? "Room type updated" : "Room type created", message: saved.name, tone: "success" });
      unsavedChanges.allowNavigation();
      navigate(`/admin/hotels/${hotelID}/room-types`);
    },
    onError: (cause) => setFormError(
      cause instanceof ApiError && cause.status === 409
        ? "Total rooms cannot be lower than inventory already booked or blocked."
        : cause instanceof ApiError
          ? (cause.details.length ? cause.details.join(". ") : cause.message)
          : "We couldn't save this room type.",
    ),
  });

  function update(field: keyof RoomTypeFormState, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    if (!validation.validateForm(event.currentTarget)) return;
    save.mutate({
      name: form.name.trim(),
      description: form.description.trim(),
      price_per_night: form.price_per_night,
      capacity: Number(form.capacity),
      total_rooms: Number(form.total_rooms),
    });
  }

  const invalidAssociation = isEditing && roomType.data && roomType.data.hotel_id !== hotelID;
  if (!validHotelID || !validRoomTypeID) return <main className={styles.state}><h1>Invalid room type address.</h1><Link to="/admin/hotels">Return to hotels</Link></main>;
  if (hotel.isPending || (isEditing && roomType.isPending)) return <main className={styles.state} role="status">Opening room details…</main>;
  if (hotel.isError || (isEditing && roomType.isError) || invalidAssociation) return <main className={styles.state}><h1>Room type unavailable.</h1><Link to={`/admin/hotels/${hotelID}/room-types`}>Return to room types</Link></main>;

  const currency = roomType.data?.currency ?? "VND";
  return <main className={styles.page}>
    <Link className={styles.back} to={`/admin/hotels/${hotelID}/room-types`}>← {hotel.data.name} room types</Link>
    <header><p>{isEditing ? `Room type #${roomTypeID}` : `New room type · ${hotel.data.name}`}</p><h1>{isEditing ? "Edit room details." : "Create a bookable room type."}</h1><span>Capacity and inventory changes affect availability immediately.</span></header>
    <form className={styles.form} onSubmit={submit} {...validation.formProps}>
      <label htmlFor="room-type-name">
        <span>Room type name <small aria-hidden="true">required</small></span>
        <input id="room-type-name" required autoFocus={!isEditing} value={form.name} onChange={(event) => update("name", event.target.value)} placeholder="River Suite" {...validation.fieldProps("name", "room-type-name-error")} />
        {validation.errors.name && <span id="room-type-name-error" className={styles.fieldError} aria-live="polite"><i aria-hidden="true">!</i>{validation.errors.name}</span>}
      </label>
      <label htmlFor="room-type-description">
        <span>Description <small>optional</small></span>
        <textarea id="room-type-description" name="description" rows={5} value={form.description} onChange={(event) => update("description", event.target.value)} placeholder="Describe the room, view, and notable features." />
      </label>
      <div className={styles.threeColumns}>
        <label htmlFor="room-type-price">
          <span>Price per night <small aria-hidden="true">required</small></span>
          <small id="room-type-price-hint" className={styles.hint}>Up to 8 digits, with up to 2 decimal places.</small>
          <div className={styles.price}><input id="room-type-price" required inputMode="decimal" pattern="[0-9]{1,8}([.][0-9]{1,2})?" value={form.price_per_night} onChange={(event) => update("price_per_night", event.target.value)} placeholder="1750000.00" {...validation.fieldProps("price_per_night", "room-type-price-error", "room-type-price-hint")} /><b aria-hidden="true">{currency}</b></div>
          {validation.errors.price_per_night && <span id="room-type-price-error" className={styles.fieldError} aria-live="polite"><i aria-hidden="true">!</i>{validation.errors.price_per_night}</span>}
        </label>
        <label htmlFor="room-type-capacity">
          <span>Guest capacity <small aria-hidden="true">required</small></span>
          <input id="room-type-capacity" required type="number" min="1" step="1" inputMode="numeric" value={form.capacity} onChange={(event) => update("capacity", event.target.value)} {...validation.fieldProps("capacity", "room-type-capacity-error")} />
          {validation.errors.capacity && <span id="room-type-capacity-error" className={styles.fieldError} aria-live="polite"><i aria-hidden="true">!</i>{validation.errors.capacity}</span>}
        </label>
        <label htmlFor="room-type-total">
          <span>Total rooms <small aria-hidden="true">required</small></span>
          <input id="room-type-total" required type="number" min="1" step="1" inputMode="numeric" value={form.total_rooms} onChange={(event) => update("total_rooms", event.target.value)} {...validation.fieldProps("total_rooms", "room-type-total-error")} />
          {validation.errors.total_rooms && <span id="room-type-total-error" className={styles.fieldError} aria-live="polite"><i aria-hidden="true">!</i>{validation.errors.total_rooms}</span>}
        </label>
      </div>
      {isEditing && <p className={styles.note}>Reducing total rooms below existing booked or blocked inventory will be rejected.</p>}
      {formError && <div className={styles.error} role="alert">{formError}</div>}
      <div className={styles.buttons}><button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : isEditing ? "Save changes" : "Create room type"}</button><Link to={`/admin/hotels/${hotelID}/room-types`}>Cancel</Link></div>
    </form>
    {unsavedChanges.guard}
  </main>;
}
