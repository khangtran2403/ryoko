import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useToast } from "../components/ToastProvider";
import { useUnsavedChanges } from "../components/UnsavedChangesGuard";
import { createHotel, updateHotel } from "../lib/adminHotels";
import { ApiError } from "../lib/api";
import { useFieldValidation, type FieldValidationRules } from "../lib/formValidation";
import { getHotelDetails } from "../lib/hotels";
import type { HotelInput } from "../types/admin";
import styles from "./AdminHotelFormPage.module.css";

const emptyForm: HotelInput = { name: "", address: "", city: "", description: "" };
type HotelRequiredField = "name" | "city" | "address";

const hotelValidationRules = {
  name: {
    requiredMessage: "Enter a hotel name.",
    validate: (value: string) => value.trim() ? null : "Enter a hotel name.",
  },
  city: {
    requiredMessage: "Enter the city where this hotel is located.",
    validate: (value: string) => value.trim() ? null : "Enter the city where this hotel is located.",
  },
  address: {
    requiredMessage: "Enter the hotel's street address.",
    validate: (value: string) => value.trim() ? null : "Enter the hotel's street address.",
  },
} satisfies FieldValidationRules<HotelRequiredField>;

export function AdminHotelFormPage() {
  const rawID = useParams().hotelID;
  const isEditing = rawID !== undefined;
  const hotelID = Number(rawID);
  const validID = !isEditing || (Number.isSafeInteger(hotelID) && hotelID > 0);
  const [form, setForm] = useState<HotelInput>(emptyForm);
  const [initialForm, setInitialForm] = useState<HotelInput>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const validation = useFieldValidation(hotelValidationRules);
  const unsavedChanges = useUnsavedChanges(
    form.name !== initialForm.name
      || form.address !== initialForm.address
      || form.city !== initialForm.city
      || form.description !== initialForm.description,
  );
  const hotel = useQuery({
    queryKey: ["hotel", hotelID],
    queryFn: () => getHotelDetails(hotelID),
    enabled: isEditing && validID,
  });

  useEffect(() => {
    if (!hotel.data) return;
    const loadedForm = {
      name: hotel.data.name,
      address: hotel.data.address,
      city: hotel.data.city,
      description: hotel.data.description ?? "",
    };
    setForm(loadedForm);
    setInitialForm(loadedForm);
  }, [hotel.data]);

  const save = useMutation({
    mutationFn: (input: HotelInput) => isEditing ? updateHotel(hotelID, input) : createHotel(input),
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: ["admin", "hotels"] });
      queryClient.invalidateQueries({ queryKey: ["hotel", saved.id] });
      notify({ title: isEditing ? "Hotel updated" : "Hotel created", message: saved.name, tone: "success" });
      unsavedChanges.allowNavigation();
      navigate("/admin/hotels");
    },
    onError: (cause) => setFormError(
      cause instanceof ApiError
        ? (cause.details.length ? cause.details.join(". ") : cause.message)
        : "We couldn't save this hotel.",
    ),
  });

  function update(field: keyof HotelInput, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    if (!validation.validateForm(event.currentTarget)) return;
    const input = {
      name: form.name.trim(), address: form.address.trim(), city: form.city.trim(),
      description: form.description.trim(),
    };
    save.mutate(input);
  }

  if (!validID) return <main className={styles.state}><h1>Invalid hotel number.</h1><Link to="/admin/hotels">Return to hotels</Link></main>;
  if (isEditing && hotel.isPending) return <main className={styles.state} role="status">Opening hotel details…</main>;
  if (isEditing && hotel.isError) return <main className={styles.state}><h1>Hotel unavailable.</h1><Link to="/admin/hotels">Return to hotels</Link></main>;

  return <main className={styles.page}>
    <Link className={styles.back} to="/admin/hotels">← All hotels</Link>
    <header><p>{isEditing ? `Property #${hotelID}` : "New property"}</p><h1>{isEditing ? "Edit hotel details." : "Add a hotel to Ryoko."}</h1><span>Keep the public listing accurate and useful for travelers.</span></header>
    <form className={styles.form} onSubmit={submit} {...validation.formProps}>
      <div className={styles.twoColumns}>
        <label htmlFor="hotel-name"><span>Hotel name <small aria-hidden="true">required</small></span><input id="hotel-name" required autoFocus={!isEditing} value={form.name} onChange={(event) => update("name", event.target.value)} placeholder="Riverside Hotel" {...validation.fieldProps("name", "hotel-name-error")} />{validation.errors.name && <span id="hotel-name-error" className={styles.fieldError} aria-live="polite"><i aria-hidden="true">!</i>{validation.errors.name}</span>}</label>
        <label htmlFor="hotel-city"><span>City <small aria-hidden="true">required</small></span><input id="hotel-city" required value={form.city} onChange={(event) => update("city", event.target.value)} placeholder="Da Nang" {...validation.fieldProps("city", "hotel-city-error")} />{validation.errors.city && <span id="hotel-city-error" className={styles.fieldError} aria-live="polite"><i aria-hidden="true">!</i>{validation.errors.city}</span>}</label>
      </div>
      <label htmlFor="hotel-address"><span>Street address <small aria-hidden="true">required</small></span><input id="hotel-address" required value={form.address} onChange={(event) => update("address", event.target.value)} placeholder="12 River Road" {...validation.fieldProps("address", "hotel-address-error")} />{validation.errors.address && <span id="hotel-address-error" className={styles.fieldError} aria-live="polite"><i aria-hidden="true">!</i>{validation.errors.address}</span>}</label>
      <label htmlFor="hotel-description"><span>Description <small>optional</small></span><textarea id="hotel-description" name="description" rows={7} value={form.description} onChange={(event) => update("description", event.target.value)} placeholder="What makes this stay special?" /></label>
      {formError && <div className={styles.error} role="alert">{formError}</div>}
      <div className={styles.buttons}><button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : isEditing ? "Save changes" : "Create hotel"}</button><Link to="/admin/hotels">Cancel</Link></div>
    </form>
    {unsavedChanges.guard}
  </main>;
}
