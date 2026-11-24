import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useToast } from "../components/ToastProvider";
import { deactivateRoomType, listAdminRoomTypes } from "../lib/adminRoomTypes";
import { ApiError } from "../lib/api";
import { formatMoney } from "../lib/format";
import { getHotelDetails } from "../lib/hotels";
import styles from "./AdminRoomTypesPage.module.css";

export function AdminRoomTypesPage() {
  const hotelID = Number(useParams().hotelID);
  const validID = Number.isSafeInteger(hotelID) && hotelID > 0;
  const [confirmID, setConfirmID] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const hotel = useQuery({ queryKey: ["hotel", hotelID], queryFn: () => getHotelDetails(hotelID), enabled: validID });
  const roomTypes = useQuery({ queryKey: ["admin", "hotels", hotelID, "room-types"], queryFn: () => listAdminRoomTypes(hotelID), enabled: validID });
  const deactivation = useMutation({
    mutationFn: deactivateRoomType,
    onSuccess: async () => {
      setConfirmID(null);
      setActionError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "hotels", hotelID, "room-types"] }),
        queryClient.invalidateQueries({ queryKey: ["hotel", hotelID] }),
      ]);
      notify({ title: "Room type deactivated", message: "It is no longer available for new bookings.", tone: "success" });
    },
    onError: (cause) => setActionError(cause instanceof ApiError ? cause.message : "We couldn't deactivate this room type."),
  });

  if (!validID) return <main className={styles.state}><h1>Invalid hotel number.</h1><Link to="/admin/hotels">Return to hotels</Link></main>;
  if (hotel.isPending || roomTypes.isPending) return <main className={styles.state} role="status">Opening room catalog…</main>;
  if (hotel.isError || roomTypes.isError) return <main className={styles.state}><h1>Room catalog unavailable.</h1><Link to="/admin/hotels">Return to hotels</Link></main>;

  return <main className={styles.page}>
    <Link className={styles.back} to="/admin/hotels">← All hotels</Link>
    <header className={styles.heading}><div><p>{hotel.data.city} · Property #{hotelID}</p><h1>{hotel.data.name}</h1><span>Room types and sellable inventory.</span></div><Link className={styles.create} to={`/admin/hotels/${hotelID}/room-types/new`}>Add room type</Link></header>
    {actionError && <div className={styles.error} role="alert">{actionError}</div>}
    {roomTypes.data.length === 0 ? <section className={styles.empty}><strong>No room types yet.</strong><span>Add the first room category guests can book.</span></section> : <div className={styles.grid}>
      {roomTypes.data.map((room) => <article className={styles.card} key={room.id}>
        <div className={styles.cardHeading}><div><span>Room type #{room.id}</span><h2>{room.name}</h2></div><strong>{formatMoney(Number(room.price_per_night), room.currency)}<small>per night</small></strong></div>
        <p>{room.description || "No description has been added."}</p>
        <dl><div><dt>Guest capacity</dt><dd>{room.capacity}</dd></div><div><dt>Total rooms</dt><dd>{room.total_rooms}</dd></div><div><dt>Currency</dt><dd>{room.currency}</dd></div></dl>
        {confirmID === room.id ? <div className={styles.confirm}><strong>Deactivate {room.name}?</strong><span>It will no longer appear in search or accept new bookings.</span><div><button type="button" disabled={deactivation.isPending} onClick={() => deactivation.mutate(room.id)}>{deactivation.isPending ? "Deactivating…" : "Confirm"}</button><button type="button" disabled={deactivation.isPending} onClick={() => setConfirmID(null)}>Keep room type</button></div></div> : <div className={styles.actions}><Link to={`/admin/hotels/${hotelID}/room-types/${room.id}/inventory`}>Manage inventory</Link><Link to={`/admin/hotels/${hotelID}/room-types/${room.id}/edit`}>Edit room type</Link><button type="button" onClick={() => { setConfirmID(room.id); setActionError(null); }}>Deactivate</button></div>}
      </article>)}
    </div>}
  </main>;
}
