import { Elements } from "@stripe/react-stripe-js";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { StripePaymentForm } from "../components/StripePaymentForm";
import { ApiError } from "../lib/api";
import { parseCheckoutSelection, startCheckout } from "../lib/checkout";
import { formatCalendarDate, formatMinorMoney, formatMoney, stayLength } from "../lib/format";
import { getAvailableRoomTypes, getHotelDetails, hotelSearchParams } from "../lib/hotels";
import { stripePromise } from "../lib/stripe";
import type { PaymentSession } from "../types/booking";
import styles from "./CheckoutPage.module.css";

export function CheckoutPage() {
  const [params] = useSearchParams();
  const selection = parseCheckoutSelection(params);
  const [payment, setPayment] = useState<PaymentSession | null>(null);
  const [bookingID, setBookingID] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const paymentHeadingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (payment?.client_secret && bookingID) {
      paymentHeadingRef.current?.focus();
    }
  }, [bookingID, payment]);

  const details = useQuery({
    queryKey: ["hotel", selection?.hotelID],
    queryFn: () => getHotelDetails(selection!.hotelID),
    enabled: selection !== null,
  });
  const availability = useQuery({
    queryKey: ["hotel", selection?.hotelID, "availability", selection?.criteria],
    queryFn: () => getAvailableRoomTypes(selection!.hotelID, selection!.criteria),
    enabled: selection !== null,
  });

  if (!selection) {
    return <main className={styles.message}><h1>This checkout link is incomplete.</h1><Link to="/">Start a new search</Link></main>;
  }
  if (details.isPending || availability.isPending) {
    return <main className={styles.message} role="status">Preparing your stay…</main>;
  }
  if (details.isError || availability.isError) {
    return <main className={styles.message}><h1>We couldn't prepare this checkout.</h1><p>Please check availability again.</p><Link to="/">Return to search</Link></main>;
  }

  const hotel = details.data;
  const stayParams = hotelSearchParams(selection.criteria);
  const editStayHref = `/hotels/${hotel.id}?${stayParams}`;
  const room = availability.data.find((candidate) => candidate.id === selection.roomTypeID);
  const roomModel = hotel.room_types.find((candidate) => candidate.id === selection.roomTypeID);
  if (!room || !roomModel) {
    return <main className={styles.message}><h1>This room is no longer available.</h1><p>No booking was created.</p><Link to={editStayHref}>Choose another room</Link></main>;
  }

  const nights = stayLength(selection.criteria.checkIn, selection.criteria.checkOut);
  const nightlyRate = Number(room.price_per_night);
  const estimate = nightlyRate * nights * selection.criteria.roomsCount;
  const formattedNightlyRate = formatMoney(nightlyRate, roomModel.currency);
  const formattedEstimate = formatMoney(estimate, roomModel.currency);

  async function continueToPayment() {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const result = await startCheckout(selection!);
      setBookingID(result.bookingID);
      setPayment(result.payment);
      if (result.payment.checkout_url) {
        window.location.assign(result.payment.checkout_url);
      }
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 409) {
        setError("This room was just booked by someone else. Please choose another available room.");
      } else if (cause instanceof ApiError) {
        setError(cause.message);
      } else {
        setError("We couldn't create your booking. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className={styles.page}>
      <header className={styles.heading}>
        <p>Secure checkout</p>
        <h1>One last step before {selection.criteria.city}.</h1>
      </header>

      <nav className={styles.progress} aria-label="Checkout progress">
        <ol>
          <li className={styles.completeStep}>
            <span aria-hidden="true">✓</span>
            <span>Choose room</span>
          </li>
          <li aria-current={!payment ? "step" : undefined}>
            <span aria-hidden="true">2</span>
            <span>Review stay</span>
          </li>
          <li aria-current={payment ? "step" : undefined}>
            <span aria-hidden="true">3</span>
            <span>Payment</span>
          </li>
        </ol>
      </nav>

      <div className={styles.layout}>
        <section className={styles.summary} aria-labelledby="stay-summary-heading">
          <p className={styles.label}>Your stay</p>
          <h2 id="stay-summary-heading">{hotel.name}</h2>
          <span>{room.name}</span>
          <dl>
            <div>
              <dt>Dates</dt>
              <dd>
                <time dateTime={selection.criteria.checkIn}>{formatCalendarDate(selection.criteria.checkIn)}</time>
                <span aria-hidden="true"> — </span>
                <time dateTime={selection.criteria.checkOut}>{formatCalendarDate(selection.criteria.checkOut)}</time>
              </dd>
            </div>
            <div><dt>Length</dt><dd>{nights} {nights === 1 ? "night" : "nights"}</dd></div>
            <div><dt>Guests</dt><dd>{selection.criteria.guestCount}</dd></div>
            <div><dt>Rooms</dt><dd>{selection.criteria.roomsCount}</dd></div>
            <div><dt>Nightly rate</dt><dd>{formattedNightlyRate}</dd></div>
          </dl>
          <div className={styles.total}>
            <span>Estimated total</span>
            <strong>{formattedEstimate}</strong>
          </div>
          <p className={styles.calculation}>{formattedNightlyRate} × {nights} {nights === 1 ? "night" : "nights"} × {selection.criteria.roomsCount} {selection.criteria.roomsCount === 1 ? "room" : "rooms"}</p>
          <Link className={styles.editLink} to={editStayHref}>Edit stay details</Link>
        </section>

        <section className={styles.action} aria-labelledby="checkout-action-heading">
          {!payment ? (
            <>
              <p className={styles.label}>Confirm reservation</p>
              <h2 id="checkout-action-heading">Reserve now, then pay securely.</h2>
              <p id="reservation-note">No booking is created until you continue. Ryoko rechecks availability and calculates the authoritative price before payment.</p>
              {error && <div className={styles.error} role="alert">{error}</div>}
              <button className={styles.primaryButton} type="button" disabled={submitting} aria-describedby="reservation-note" onClick={() => void continueToPayment()}>
                {submitting ? "Reserving your room…" : `Reserve for estimated ${formattedEstimate}`}
                {!submitting && <span>Continue to secure payment</span>}
              </button>
            </>
          ) : payment.client_secret && bookingID ? (
            <>
              <p className={styles.label}>Payment</p>
              <h2 id="checkout-action-heading" className={styles.paymentHeading} ref={paymentHeadingRef} tabIndex={-1}>Complete secure payment.</h2>
              <div className={styles.authoritativeTotal}>
                <span>Amount due</span>
                <strong>{formatMinorMoney(payment.amount_minor, payment.currency)}</strong>
              </div>
              {stripePromise ? (
                <Elements
                  stripe={stripePromise}
                  options={{
                    clientSecret: payment.client_secret,
                    appearance: {
                      theme: "stripe",
                      variables: {
                        colorPrimary: "#c84f38",
                        colorText: "#29332f",
                        borderRadius: "10px",
                      },
                    },
                  }}
                >
                  <StripePaymentForm bookingID={bookingID} />
                </Elements>
              ) : (
                <div className={styles.error} role="alert">Set VITE_STRIPE_PUBLISHABLE_KEY in web/.env to render Stripe's secure payment form. Your booking has been saved.</div>
              )}
            </>
          ) : (
            <div className={styles.error} role="alert">The payment provider returned an incomplete session. Your booking has been saved.</div>
          )}
        </section>
      </div>
    </main>
  );
}
