import { Link } from "react-router-dom";
import { formatMoney, stayLength } from "../lib/format";
import type { AvailableRoomType, Currency, HotelSearchCriteria } from "../types/hotels";
import styles from "./RoomSelectionCard.module.css";

interface RoomSelectionCardProps {
  room: AvailableRoomType;
  currency: Currency;
  criteria: HotelSearchCriteria;
  checkoutHref: string;
}

export function RoomSelectionCard({ room, currency, criteria, checkoutHref }: RoomSelectionCardProps) {
  const nights = stayLength(criteria.checkIn, criteria.checkOut);
  const nightlyPrice = Number(room.price_per_night);
  const estimatedTotal = nightlyPrice * nights * criteria.roomsCount;
  const limitedAvailability = room.rooms_available <= 3;
  const availabilityLabel = room.rooms_available === 1
    ? "Only 1 room left for these dates"
    : `${limitedAvailability ? "Only " : ""}${room.rooms_available} rooms available for these dates`;

  return (
    <li className={styles.item}>
      <article className={styles.card}>
        <header>
          <div>
            <p>Sleeps {room.capacity} per room</p>
            <h3>{room.name}</h3>
          </div>
          <span className={limitedAvailability ? styles.limited : undefined}>{availabilityLabel}</span>
        </header>

        <div className={styles.content}>
          <p>{room.description || "A comfortable base for your journey."}</p>
          <dl className={styles.breakdown}>
            <div>
              <dt>Nightly rate</dt>
              <dd>{formatMoney(nightlyPrice, currency)}</dd>
            </div>
            <div>
              <dt>Your stay</dt>
              <dd>
                {nights} {nights === 1 ? "night" : "nights"}
                <span aria-hidden="true"> · </span>
                <span className={styles.visuallyHidden}>, </span>
                {criteria.roomsCount} {criteria.roomsCount === 1 ? "room" : "rooms"}
                <span aria-hidden="true"> · </span>
                <span className={styles.visuallyHidden}>, </span>
                {criteria.guestCount} {criteria.guestCount === 1 ? "guest" : "guests"}
              </dd>
            </div>
          </dl>
        </div>

        <footer>
          <div className={styles.total}>
            <span>Estimated stay total</span>
            <strong>{formatMoney(estimatedTotal, currency)}</strong>
            <small>Nightly rate × {nights} {nights === 1 ? "night" : "nights"} × {criteria.roomsCount} {criteria.roomsCount === 1 ? "room" : "rooms"}</small>
          </div>
          <Link to={checkoutHref}>
            Reserve this room
            {" "}<span className={styles.visuallyHidden}>— {room.name}, estimated total {formatMoney(estimatedTotal, currency)}</span>
          </Link>
          <p>The final amount is calculated and confirmed before payment.</p>
        </footer>
      </article>
    </li>
  );
}
