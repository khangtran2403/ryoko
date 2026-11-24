import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { formatMoney } from "../lib/format";
import { getHotelDetails, getRoomType } from "../lib/hotels";
import type { Booking } from "../types/booking";
import styles from "../pages/AccountPage.module.css";

interface BookingCardProps {
  booking: Booking;
}

export function bookingStatusLabel(status: Booking["status"]): string {
  return status.replace("_", " ");
}

export function BookingCard({ booking }: BookingCardProps) {
  const room = useQuery({
    queryKey: ["room-type", booking.room_type_id],
    queryFn: () => getRoomType(booking.room_type_id),
  });
  const hotel = useQuery({
    queryKey: ["hotel", room.data?.hotel_id],
    queryFn: () => getHotelDetails(room.data!.hotel_id),
    enabled: room.data !== undefined,
  });

  return (
    <article className={styles.bookingCard}>
      <div className={styles.bookingTopline}>
        <span className={`${styles.status} ${styles[booking.status]}`}>
          {bookingStatusLabel(booking.status)}
        </span>
        <span>Booking #{booking.id}</span>
      </div>
      <div className={styles.bookingBody}>
        <div>
          <p>{hotel.data?.city || "Your destination"}</p>
          <h3>{hotel.data?.name || (hotel.isError ? "Hotel unavailable" : "Loading stay…")}</h3>
          <span>{room.data?.name || "Room reservation"}</span>
        </div>
        <div className={styles.bookingDates}>
          <span>Check in</span><strong>{booking.check_in}</strong>
          <span>Check out</span><strong>{booking.check_out}</strong>
        </div>
      </div>
      <div className={styles.bookingFooter}>
        <span>{booking.number_of_nights} nights · {booking.guest_count} guests · {booking.rooms_count} rooms</span>
        <strong>{formatMoney(Number(booking.total_price), booking.currency)}</strong>
        <Link to={`/bookings/${booking.id}`}>{booking.status === "pending_payment" ? "Continue booking" : "View details"} →</Link>
      </div>
    </article>
  );
}
