import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ApiError } from "../lib/api";
import { listAdminBookings } from "../lib/admin";
import { formatMoney } from "../lib/format";
import type { AdminBookingFilters } from "../types/admin";
import styles from "./AdminBookingsPage.module.css";

function positive(value: string | null): number | undefined {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined;
}

export function AdminBookingsPage() {
  const [params, setParams] = useSearchParams();
  const page = positive(params.get("page")) ?? 1;
  const filters: AdminBookingFilters = {
    page,
    hotelID: positive(params.get("hotel_id")),
    status: (params.get("status") || undefined) as AdminBookingFilters["status"],
    checkInFrom: params.get("check_in_from") || undefined,
    checkInTo: params.get("check_in_to") || undefined,
  };
  const [hotelID, setHotelID] = useState(params.get("hotel_id") ?? "");
  const [status, setStatus] = useState(params.get("status") ?? "");
  const [from, setFrom] = useState(params.get("check_in_from") ?? "");
  const [to, setTo] = useState(params.get("check_in_to") ?? "");
  const bookings = useQuery({ queryKey: ["admin", "bookings", filters], queryFn: () => listAdminBookings(filters) });

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new URLSearchParams();
    if (hotelID) next.set("hotel_id", hotelID);
    if (status) next.set("status", status);
    if (from) next.set("check_in_from", from);
    if (to) next.set("check_in_to", to);
    setParams(next);
  }

  function clearFilters() {
    setHotelID(""); setStatus(""); setFrom(""); setTo(""); setParams({});
  }

  function changePage(nextPage: number) {
    const next = new URLSearchParams(params);
    if (nextPage === 1) next.delete("page"); else next.set("page", String(nextPage));
    setParams(next);
  }

  return (
    <main className={styles.page}>
      <header className={styles.heading}><div><p>Booking operations</p><h1>Reservations at a glance.</h1></div>{bookings.data && <span>{bookings.data.bookings.length} on this page</span>}</header>
      <form className={styles.filters} onSubmit={applyFilters}>
        <label><span>Hotel ID</span><input type="number" min="1" value={hotelID} onChange={(event) => setHotelID(event.target.value)} placeholder="All hotels" /></label>
        <label><span>Status</span><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option><option value="confirmed">Confirmed</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></label>
        <label><span>Check-in from</span><input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
        <label><span>Check-in to</span><input type="date" min={from || undefined} value={to} onChange={(event) => setTo(event.target.value)} /></label>
        <div><button type="submit">Apply filters</button><button type="button" onClick={clearFilters}>Clear</button></div>
      </form>

      {bookings.isPending ? <section className={styles.state} role="status">Loading booking operations…</section> : bookings.isError ? (
        <section className={styles.state} role="alert"><strong>Bookings unavailable.</strong><span>{bookings.error instanceof ApiError ? bookings.error.message : "Try again shortly."}</span><button type="button" onClick={() => void bookings.refetch()}>Retry</button></section>
      ) : bookings.data.bookings.length === 0 ? <section className={styles.state}>No bookings match these filters.</section> : (
        <div className={styles.tableWrap} role="region" aria-label="Booking operations" tabIndex={0}><table><caption className={styles.tableCaption}>Bookings matching the current filters</caption><thead><tr><th scope="col">Booking</th><th scope="col">Guest</th><th scope="col">Stay</th><th scope="col">Check-in</th><th scope="col">Total</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead><tbody>
          {bookings.data.bookings.map((booking) => <tr key={booking.booking_id}>
            <td><strong>#{booking.booking_id}</strong><span>{booking.rooms_count} room{booking.rooms_count === 1 ? "" : "s"}</span></td>
            <td><strong>{booking.customer_name}</strong><span>{booking.customer_email}</span></td>
            <td><strong>{booking.hotel_name}</strong><span>{booking.room_type_name}</span></td>
            <td><strong>{booking.check_in}</strong><span>{booking.number_of_nights} nights</span></td>
            <td><strong>{formatMoney(Number(booking.total_price), booking.currency)}</strong><span>{booking.guest_count} guests</span></td>
            <td><span className={`${styles.status} ${styles[booking.status]}`}>{booking.status.replace("_", " ")}</span></td>
            <td><Link to={`/admin/bookings/${booking.booking_id}`}>Open →</Link></td>
          </tr>)}
        </tbody></table></div>
      )}
      {bookings.data && bookings.data.bookings.length > 0 && <nav className={styles.pagination} aria-label="Admin booking pages"><button type="button" disabled={page === 1} onClick={() => changePage(page - 1)}>← Previous</button><span>Page {page}</span><button type="button" disabled={!bookings.data.pagination.has_more} onClick={() => changePage(page + 1)}>Next →</button></nav>}
    </main>
  );
}
