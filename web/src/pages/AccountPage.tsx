import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { BookingCard } from "../components/BookingCard";
import { ProfilePanel } from "../components/ProfilePanel";
import { listBookings } from "../lib/bookings";
import { dateInputValue } from "../lib/searchCriteria";
import type { Booking } from "../types/booking";
import styles from "./AccountPage.module.css";

type BookingGroup = "current" | "past" | "cancelled";

function groupBooking(booking: Booking): BookingGroup {
  if (booking.status === "cancelled") return "cancelled";
  if (booking.status === "completed" || booking.check_out < dateInputValue(new Date())) return "past";
  return "current";
}

const groupCopy: Record<BookingGroup, { title: string; empty: string }> = {
  current: { title: "Ahead", empty: "No upcoming stays on this page." },
  past: { title: "Past journeys", empty: "No past stays on this page." },
  cancelled: { title: "Cancelled", empty: "No cancelled stays on this page." },
};

export function AccountPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const parsedPage = Number(params.get("page") || 1);
  const page = Number.isSafeInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const bookings = useQuery({ queryKey: ["me", "bookings", page], queryFn: () => listBookings(page, 10) });
  const grouped: Record<BookingGroup, Booking[]> = { current: [], past: [], cancelled: [] };
  for (const booking of bookings.data?.bookings ?? []) grouped[groupBooking(booking)].push(booking);

  function changePage(next: number) {
    setParams(next === 1 ? {} : { page: String(next) });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <main className={styles.page}>
      <header className={styles.heading}>
        <div><p>My journey</p><h1>Everything ahead, and everywhere you've been.</h1></div>
        <div className={styles.traveler}>
          <span className={styles.avatar}>{user?.full_name.charAt(0).toUpperCase()}</span>
          <div><strong>{user?.full_name}</strong><span>{user?.email}</span></div>
        </div>
      </header>

      <ProfilePanel />

      {bookings.isPending ? (
        <section className={styles.state} role="status">Gathering your journeys…</section>
      ) : bookings.isError ? (
        <section className={styles.state} role="alert"><h2>We couldn't load your stays.</h2><button type="button" onClick={() => void bookings.refetch()}>Try again</button></section>
      ) : bookings.data.bookings.length === 0 ? (
        <section className={styles.state}>
          <div className={styles.emptyMark}>旅</div><h2>No journeys here yet.</h2><p>When you reserve a stay, it will be kept here.</p><Link to="/">Discover hotels</Link>
        </section>
      ) : (
        <>
          {(["current", "past", "cancelled"] as const).map((group) => (
            <section className={styles.bookingGroup} key={group}>
              <div className={styles.groupHeading}><h2>{groupCopy[group].title}</h2><span>{grouped[group].length}</span></div>
              {grouped[group].length > 0 ? (
                <div className={styles.bookingGrid}>{grouped[group].map((booking) => <BookingCard booking={booking} key={booking.id} />)}</div>
              ) : <p className={styles.groupEmpty}>{groupCopy[group].empty}</p>}
            </section>
          ))}
          <nav className={styles.pagination} aria-label="Booking pages">
            <button type="button" disabled={page === 1} onClick={() => changePage(page - 1)}>← Previous</button>
            <span>Page {bookings.data.pagination.page}</span>
            <button type="button" disabled={!bookings.data.pagination.has_more} onClick={() => changePage(page + 1)}>Next →</button>
          </nav>
        </>
      )}
    </main>
  );
}
