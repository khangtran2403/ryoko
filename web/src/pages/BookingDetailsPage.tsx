import { Elements } from "@stripe/react-stripe-js";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ConfirmationDialog } from "../components/ConfirmationDialog";
import { ReviewForm } from "../components/ReviewForm";
import { StripePaymentForm } from "../components/StripePaymentForm";
import { useToast } from "../components/ToastProvider";
import { bookingStatusLabel } from "../components/BookingCard";
import { ApiError } from "../lib/api";
import { cancelBooking, getBooking, getBookingHistory, getPaymentStatus, initiatePayment } from "../lib/bookings";
import { formatMinorMoney, formatMoney } from "../lib/format";
import { getHotelDetails, getRoomType } from "../lib/hotels";
import { createReview, deleteReview, getReviewForBooking, updateReview } from "../lib/reviews";
import { dateInputValue } from "../lib/searchCriteria";
import { stripePromise } from "../lib/stripe";
import type { PaymentSession } from "../types/booking";
import styles from "./BookingDetailsPage.module.css";

function dateTime(value: string): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export function BookingDetailsPage() {
  const { bookingID } = useParams();
  const id = Number(bookingID);
  const validID = Number.isSafeInteger(id) && id > 0;
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [actionError, setActionError] = useState<string | null>(null);
  const [paymentSession, setPaymentSession] = useState<PaymentSession | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [editingReview, setEditingReview] = useState(false);
  const [confirmation, setConfirmation] = useState<"cancel-booking" | "delete-review" | null>(null);
  const booking = useQuery({ queryKey: ["booking", id], queryFn: () => getBooking(id), enabled: validID });
  const room = useQuery({ queryKey: ["room-type", booking.data?.room_type_id], queryFn: () => getRoomType(booking.data!.room_type_id), enabled: booking.data !== undefined });
  const hotel = useQuery({ queryKey: ["hotel", room.data?.hotel_id], queryFn: () => getHotelDetails(room.data!.hotel_id), enabled: room.data !== undefined });
  const history = useQuery({ queryKey: ["booking", id, "history"], queryFn: () => getBookingHistory(id), enabled: validID });
  const payment = useQuery({ queryKey: ["booking", id, "payment"], queryFn: () => getPaymentStatus(id), enabled: validID, retry: false });
  const ownReview = useQuery({
    queryKey: ["booking", id, "review"],
    queryFn: () => getReviewForBooking(id),
    enabled: validID && booking.data?.status === "completed",
    retry: false,
  });

  function refreshReviewSurfaces() {
    if (hotel.data?.id) {
      void queryClient.invalidateQueries({ queryKey: ["hotel", hotel.data.id] });
      void queryClient.invalidateQueries({ queryKey: ["hotel", hotel.data.id, "reviews"] });
    }
  }

  function reviewFailure(cause: unknown, fallback: string) {
    if (cause instanceof ApiError && cause.status === 409) {
      setReviewError("This review action is no longer available. Refresh to see its latest state.");
    } else {
      setReviewError(cause instanceof ApiError ? cause.message : fallback);
    }
  }

  const reviewCreation = useMutation({
    mutationFn: (input: Parameters<typeof createReview>[1]) => createReview(id, input),
    onSuccess: (created) => {
      queryClient.setQueryData(["booking", id, "review"], created);
      setReviewError(null);
      refreshReviewSurfaces();
      notify({ title: "Review published", message: "Thank you for sharing your stay.", tone: "success" });
    },
    onError: (cause) => reviewFailure(cause, "We couldn't publish your review."),
  });
  const reviewUpdate = useMutation({
    mutationFn: (input: Parameters<typeof updateReview>[1]) => updateReview(ownReview.data!.id, input),
    onSuccess: (updated) => {
      queryClient.setQueryData(["booking", id, "review"], updated);
      setEditingReview(false);
      setReviewError(null);
      refreshReviewSurfaces();
      notify({ title: "Review updated", message: "Your one allowed edit has been saved.", tone: "success" });
    },
    onError: (cause) => reviewFailure(cause, "We couldn't update your review."),
  });
  const reviewDeletion = useMutation({
    mutationFn: () => deleteReview(ownReview.data!.id),
    onSuccess: async () => {
      setConfirmation(null);
      queryClient.setQueryData(["booking", id, "review"], (current: typeof ownReview.data) => current ? { ...current, deleted_at: new Date().toISOString() } : current);
      setEditingReview(false);
      setReviewError(null);
      refreshReviewSurfaces();
      await queryClient.invalidateQueries({ queryKey: ["booking", id, "review"] });
      notify({ title: "Review deleted", message: "This stay cannot be reviewed again.", tone: "success" });
    },
    onError: (cause) => {
      setConfirmation(null);
      reviewFailure(cause, "We couldn't remove your review.");
    },
  });

  const cancellation = useMutation({
    mutationFn: () => cancelBooking(id),
    onSuccess: async (updated) => {
      setConfirmation(null);
      queryClient.setQueryData(["booking", id], updated);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["me", "bookings"] }),
        queryClient.invalidateQueries({ queryKey: ["booking", id, "history"] }),
        queryClient.invalidateQueries({ queryKey: ["booking", id, "payment"] }),
      ]);
      notify({ title: "Booking cancelled", message: "Inventory has been restored and any eligible refund will continue automatically.", tone: "success" });
    },
    onError: (cause) => {
      setConfirmation(null);
      setActionError(
        cause instanceof ApiError && cause.status === 409
          ? "This booking can no longer be cancelled. Refresh to see its latest status."
          : cause instanceof ApiError ? cause.message : "We couldn't cancel this booking.",
      );
    },
  });

  async function resumePayment() {
    setActionError(null);
    try {
      const session = await initiatePayment(id);
      setPaymentSession(session);
      if (session.checkout_url) window.location.assign(session.checkout_url);
    } catch (cause) {
      setActionError(cause instanceof ApiError ? cause.message : "We couldn't resume this payment.");
    }
  }

  if (!validID) return <main className={styles.message}><h1>That booking number is invalid.</h1><Link to="/account">Return to My journey</Link></main>;
  if (booking.isPending) return <main className={styles.message} role="status">Opening your booking…</main>;
  if (booking.isError) return <main className={styles.message}><h1>We couldn't find this booking.</h1><Link to="/account">Return to My journey</Link></main>;

  const model = booking.data;
  return (
    <main className={styles.page}>
      <Link className={styles.back} to="/account">← My journey</Link>
      <header className={styles.heading}>
        <div><p>Booking #{model.id}</p><h1>{hotel.data?.name || "Your reserved stay"}</h1><span>{room.data?.name || `Room type #${model.room_type_id}`}</span></div>
        <span className={`${styles.status} ${styles[model.status]}`}>{bookingStatusLabel(model.status)}</span>
      </header>

      <div className={styles.layout}>
        <section className={styles.details}>
          <h2>Stay details</h2>
          <dl>
            <div><dt>Check in</dt><dd>{model.check_in}</dd></div><div><dt>Check out</dt><dd>{model.check_out}</dd></div>
            <div><dt>Length</dt><dd>{model.number_of_nights} nights</dd></div><div><dt>Guests</dt><dd>{model.guest_count}</dd></div>
            <div><dt>Rooms</dt><dd>{model.rooms_count}</dd></div><div><dt>Price per night</dt><dd>{formatMoney(Number(model.price_per_night), model.currency)}</dd></div>
            <div className={styles.total}><dt>Total</dt><dd>{formatMoney(Number(model.total_price), model.currency)}</dd></div>
          </dl>
          {actionError && <div className={styles.error} role="alert">{actionError}</div>}
          <div className={styles.actions}>
            {model.status === "pending_payment" && !paymentSession && <button type="button" onClick={() => void resumePayment()}>Continue payment</button>}
            {(model.status === "confirmed" || model.status === "pending_payment") && model.check_in > dateInputValue(new Date()) && <button className={styles.danger} type="button" disabled={cancellation.isPending} onClick={() => { setActionError(null); setConfirmation("cancel-booking"); }}>{cancellation.isPending ? "Cancelling…" : "Cancel booking"}</button>}
          </div>
          {paymentSession?.client_secret && (
            <div className={styles.paymentForm}>
              <div><span>Amount due</span><strong>{formatMinorMoney(paymentSession.amount_minor, paymentSession.currency)}</strong></div>
              {stripePromise ? (
                <Elements stripe={stripePromise} options={{ clientSecret: paymentSession.client_secret, appearance: { theme: "stripe", variables: { colorPrimary: "#c84f38", colorText: "#29332f", borderRadius: "10px" } } }}><StripePaymentForm bookingID={id} /></Elements>
              ) : <div className={styles.error}>Set VITE_STRIPE_PUBLISHABLE_KEY to render Stripe payment.</div>}
            </div>
          )}
        </section>

        <aside>
          <section className={styles.payment}>
            <p>Payment</p>
            {payment.isPending ? <span>Checking payment…</span> : payment.isError ? <span>No payment session yet.</span> : (
              <><strong>{payment.data.status.replace("_", " ")}</strong><span>{formatMinorMoney(payment.data.amount_minor, payment.data.currency)}</span>{payment.data.paid_at && <small>Paid {dateTime(payment.data.paid_at)}</small>}</>
            )}
          </section>
          <section className={styles.timeline}>
            <p>Booking timeline</p>
            {history.isPending ? <span>Loading history…</span> : history.isError ? <span>History unavailable.</span> : (
              <ol>{history.data.map((event) => <li key={event.id}><span>{bookingStatusLabel(event.to_status)}</span><time>{dateTime(event.created_at)}</time>{event.reason && <small>{event.reason}</small>}</li>)}</ol>
            )}
          </section>
        </aside>
      </div>

      {model.status === "completed" && (
        <section className={styles.reviewSection} aria-labelledby="your-review-heading">
          <div className={styles.reviewIntro}>
            <p>Your review</p>
            <h2 id="your-review-heading">How was your stay?</h2>
            <span>Your experience helps the next traveller choose with confidence.</span>
          </div>
          <div className={styles.reviewPanel}>
            {ownReview.isPending ? (
              <p role="status">Checking for your review…</p>
            ) : ownReview.isError && !(ownReview.error instanceof ApiError && ownReview.error.status === 404) ? (
              <div className={styles.error} role="alert">We couldn't load your review. <button type="button" onClick={() => void ownReview.refetch()}>Try again</button></div>
            ) : ownReview.data?.deleted_at ? (
              <div className={styles.removedReview}><strong>Review removed</strong><p>A stay can only be reviewed once, so a deleted review cannot be replaced.</p></div>
            ) : ownReview.data && editingReview ? (
              <>
                <div className={styles.editWarning}>You can edit a review only once. Saving these changes will use that edit.</div>
                <ReviewForm key={ownReview.data.updated_at} initialRating={ownReview.data.rating} initialComment={ownReview.data.comment} submitLabel="Save final edit" pending={reviewUpdate.isPending} onSubmit={(input) => reviewUpdate.mutate(input)} onCancel={() => setEditingReview(false)} />
              </>
            ) : ownReview.data ? (
              <div className={styles.savedReview}>
                <div className={styles.savedReviewHeading}><span aria-label={`${ownReview.data.rating} out of 5 stars`}>{"★".repeat(ownReview.data.rating)}<i>{"★".repeat(5 - ownReview.data.rating)}</i></span><time>{dateTime(ownReview.data.created_at)}</time></div>
                <p>{ownReview.data.comment || "No written comment."}</p>
                {ownReview.data.edited_at && <small>Edited · This review has used its one allowed edit.</small>}
                <div className={styles.reviewActions}>
                  {!ownReview.data.edited_at && <button type="button" onClick={() => { setReviewError(null); setEditingReview(true); }}>Edit once</button>}
                  <button className={styles.deleteReview} type="button" disabled={reviewDeletion.isPending} onClick={() => { setReviewError(null); setConfirmation("delete-review"); }}>{reviewDeletion.isPending ? "Deleting…" : "Delete review"}</button>
                </div>
              </div>
            ) : (
              <ReviewForm submitLabel="Publish review" pending={reviewCreation.isPending} onSubmit={(input) => reviewCreation.mutate(input)} />
            )}
            {reviewError && <div className={styles.error} role="alert">{reviewError}</div>}
          </div>
        </section>
      )}

      <ConfirmationDialog
        open={confirmation === "cancel-booking"}
        eyebrow="Cancel reservation"
        title="Cancel this booking?"
        description="This action cannot be undone. Reserved inventory will be restored and an eligible payment refund may be queued."
        confirmLabel="Cancel booking"
        cancelLabel="Keep booking"
        pending={cancellation.isPending}
        destructive
        onConfirm={() => cancellation.mutate()}
        onCancel={() => setConfirmation(null)}
      />
      <ConfirmationDialog
        open={confirmation === "delete-review"}
        eyebrow="Remove guest note"
        title="Delete this review?"
        description="A stay can only be reviewed once. You will not be able to publish another review for this booking."
        confirmLabel="Delete review"
        cancelLabel="Keep review"
        pending={reviewDeletion.isPending}
        destructive
        onConfirm={() => reviewDeletion.mutate()}
        onCancel={() => setConfirmation(null)}
      />
    </main>
  );
}
