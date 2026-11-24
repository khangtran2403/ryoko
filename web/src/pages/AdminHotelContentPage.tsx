import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { useToast } from "../components/ToastProvider";
import { useUnsavedChanges } from "../components/UnsavedChangesGuard";
import { addHotelImage, attachHotelAmenity, createAmenity, detachHotelAmenity, listAmenities, listHotelAmenities, listHotelImages, removeHotelImage, setPrimaryHotelImage } from "../lib/adminHotelContent";
import { ApiError } from "../lib/api";
import { getHotelDetails } from "../lib/hotels";
import styles from "./AdminHotelContentPage.module.css";

function validImageURL(value: string): boolean {
  try { const url = new URL(value); return url.protocol === "https:" || url.protocol === "http:"; } catch { return false; }
}

export function AdminHotelContentPage() {
  const hotelID = Number(useParams().hotelID);
  const validID = Number.isSafeInteger(hotelID) && hotelID > 0;
  const [imageURL, setImageURL] = useState("");
  const [amenityID, setAmenityID] = useState("");
  const [newAmenity, setNewAmenity] = useState("");
  const [deleteImageID, setDeleteImageID] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const unsavedChanges = useUnsavedChanges(
    imageURL.trim() !== "" || amenityID !== "" || newAmenity.trim() !== "",
  );
  const hotel = useQuery({ queryKey: ["hotel", hotelID], queryFn: () => getHotelDetails(hotelID), enabled: validID });
  const images = useQuery({ queryKey: ["admin", "hotels", hotelID, "images"], queryFn: () => listHotelImages(hotelID), enabled: validID });
  const catalog = useQuery({ queryKey: ["amenities"], queryFn: listAmenities, enabled: validID });
  const attached = useQuery({ queryKey: ["admin", "hotels", hotelID, "amenities"], queryFn: () => listHotelAmenities(hotelID), enabled: validID });
  const attachedIDs = useMemo(() => new Set(attached.data?.map((amenity) => amenity.id) ?? []), [attached.data]);
  const availableAmenities = catalog.data?.filter((amenity) => !attachedIDs.has(amenity.id)) ?? [];
  const refreshImages = () => Promise.all([queryClient.invalidateQueries({ queryKey: ["admin", "hotels", hotelID, "images"] }), queryClient.invalidateQueries({ queryKey: ["hotel", hotelID] })]);
  const refreshAmenities = () => Promise.all([queryClient.invalidateQueries({ queryKey: ["amenities"] }), queryClient.invalidateQueries({ queryKey: ["admin", "hotels", hotelID, "amenities"] }), queryClient.invalidateQueries({ queryKey: ["hotel", hotelID] })]);
  const imageCreate = useMutation({ mutationFn: (url: string) => addHotelImage(hotelID, url), onSuccess: async () => { setImageURL(""); setActionError(null); await refreshImages(); notify({ title: "Image added", tone: "success" }); }, onError: handleError });
  const primary = useMutation({ mutationFn: (imageID: number) => setPrimaryHotelImage(hotelID, imageID), onSuccess: async () => { setActionError(null); await refreshImages(); notify({ title: "Primary image updated", tone: "success" }); }, onError: handleError });
  const imageDelete = useMutation({ mutationFn: (imageID: number) => removeHotelImage(hotelID, imageID), onSuccess: async () => { setDeleteImageID(null); setActionError(null); await refreshImages(); notify({ title: "Image removed", tone: "success" }); }, onError: handleError });
  const attach = useMutation({ mutationFn: (id: number) => attachHotelAmenity(hotelID, id), onSuccess: async () => { setAmenityID(""); setActionError(null); await refreshAmenities(); notify({ title: "Amenity attached", tone: "success" }); }, onError: handleError });
  const detach = useMutation({ mutationFn: (id: number) => detachHotelAmenity(hotelID, id), onSuccess: async () => { setActionError(null); await refreshAmenities(); notify({ title: "Amenity detached", tone: "success" }); }, onError: handleError });
  const createAndAttach = useMutation({ mutationFn: async (name: string) => { const created = await createAmenity(name); await attachHotelAmenity(hotelID, created.id); return created; }, onSuccess: async (created) => { setNewAmenity(""); setActionError(null); await refreshAmenities(); notify({ title: "Amenity created", message: `${created.name} was attached to this hotel.`, tone: "success" }); }, onError: (cause) => setActionError(cause instanceof ApiError && cause.status === 409 ? "That amenity already exists. Select it from the catalog instead." : errorMessage(cause)) });

  function errorMessage(cause: unknown): string { return cause instanceof ApiError ? cause.message : "We couldn't complete that content update."; }
  function handleError(cause: unknown) { setActionError(errorMessage(cause)); }
  function submitImage(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setActionError(null); const value = imageURL.trim(); if (!validImageURL(value)) { setActionError("Enter a complete http or https image URL."); return; } imageCreate.mutate(value); }
  function submitAttach(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const id = Number(amenityID); if (!Number.isSafeInteger(id) || id <= 0) { setActionError("Choose an amenity to attach."); return; } attach.mutate(id); }
  function submitAmenity(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const name = newAmenity.trim(); if (!name) { setActionError("Enter an amenity name."); return; } createAndAttach.mutate(name); }

  if (!validID) return <main className={styles.state}><h1>Invalid hotel number.</h1><Link to="/admin/hotels">Return to hotels</Link></main>;
  if (hotel.isPending || images.isPending || catalog.isPending || attached.isPending) return <main className={styles.state} role="status">Opening hotel content…</main>;
  if (hotel.isError || images.isError || catalog.isError || attached.isError) return <main className={styles.state}><h1>Hotel content unavailable.</h1><Link to="/admin/hotels">Return to hotels</Link></main>;

  return <main className={styles.page}>
    <Link className={styles.back} to="/admin/hotels">← All hotels</Link>
    <header className={styles.heading}><p>{hotel.data.city} · Property #{hotelID}</p><h1>{hotel.data.name} content.</h1><span>Shape the public listing with a clear lead image and accurate amenity details.</span></header>
    {actionError && <div className={styles.error} role="alert">{actionError}</div>}
    <section className={styles.section}><div className={styles.sectionHeading}><div><p>Gallery</p><h2>Hotel images</h2><span>Images are stored as external URL references. Choose one primary image for search results.</span></div><form className={styles.addImage} onSubmit={submitImage}><label><span>Image URL</span><input type="url" value={imageURL} onChange={(event) => setImageURL(event.target.value)} placeholder="https://images.example.com/hotel.jpg" /></label><button type="submit" disabled={imageCreate.isPending}>{imageCreate.isPending ? "Adding…" : "Add image"}</button></form></div>
      {images.data.length === 0 ? <div className={styles.empty}>No hotel images yet.</div> : <div className={styles.gallery}>{images.data.map((image) => <article key={image.id} className={image.is_primary ? styles.primaryImage : undefined}><div className={styles.imageFrame}><img src={image.image_url} alt={`${hotel.data.name} gallery ${image.id}`} />{image.is_primary && <span>Primary</span>}</div><div className={styles.imageMeta}><a href={image.image_url} target="_blank" rel="noreferrer">Open source</a>{deleteImageID === image.id ? <div className={styles.confirm}><span>{image.is_primary ? "This will leave no primary image until another is selected." : "Remove this image?"}</span><button type="button" disabled={imageDelete.isPending} onClick={() => imageDelete.mutate(image.id)}>Confirm</button><button type="button" onClick={() => setDeleteImageID(null)}>Keep</button></div> : <div>{!image.is_primary && <button type="button" disabled={primary.isPending} onClick={() => primary.mutate(image.id)}>Make primary</button>}<button type="button" onClick={() => setDeleteImageID(image.id)}>Remove</button></div>}</div></article>)}</div>}
    </section>
    <section className={styles.section}><div className={styles.sectionHeading}><div><p>Guest experience</p><h2>Amenities</h2><span>Attach reusable catalog entries or create a new amenity for this hotel.</span></div></div>
      <div className={styles.amenityLayout}><div><h3>Attached amenities</h3>{attached.data.length === 0 ? <div className={styles.empty}>No amenities attached.</div> : <ul className={styles.attached}>{attached.data.map((amenity) => <li key={amenity.id}><span>{amenity.name}</span><button type="button" disabled={detach.isPending} onClick={() => detach.mutate(amenity.id)}>Detach</button></li>)}</ul>}</div><div className={styles.amenityForms}><form onSubmit={submitAttach}><label><span>Attach from catalog</span><select value={amenityID} onChange={(event) => setAmenityID(event.target.value)}><option value="">Choose an amenity</option>{availableAmenities.map((amenity) => <option key={amenity.id} value={amenity.id}>{amenity.name}</option>)}</select></label><button type="submit" disabled={attach.isPending || availableAmenities.length === 0}>{attach.isPending ? "Attaching…" : "Attach"}</button></form><form onSubmit={submitAmenity}><label><span>Create and attach</span><input value={newAmenity} onChange={(event) => setNewAmenity(event.target.value)} placeholder="Rooftop pool" /></label><button type="submit" disabled={createAndAttach.isPending}>{createAndAttach.isPending ? "Creating…" : "Create"}</button></form></div></div>
    </section>
    {unsavedChanges.guard}
  </main>;
}
