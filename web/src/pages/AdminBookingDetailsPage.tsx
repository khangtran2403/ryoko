import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { useToast } from "../components/ToastProvider";
import { cancelAdminBooking, getAdminBooking, getAdminBookingHistory, listAdminPaymentsForBooking } from "../lib/admin";
import { ApiError } from "../lib/api";
import { formatMinorMoney, formatMoney } from "../lib/format";
import styles from "./AdminBookingDetailsPage.module.css";

function dateTime(value: string): string { return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)); }

export function AdminBookingDetailsPage() {
  const id = Number(useParams().bookingID);
  const validID = Number.isSafeInteger(id) && id > 0;
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [showCancellation, setShowCancellation] = useState(false);
  const [reason, setReason] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const booking = useQuery({ queryKey: ["admin", "booking", id], queryFn: () => getAdminBooking(id), enabled: validID });
  const history = useQuery({ queryKey: ["admin", "booking", id, "history"], queryFn: () => getAdminBookingHistory(id), enabled: validID });
  const payments = useQuery({ queryKey: ["admin", "booking", id, "payments"], queryFn: () => listAdminPaymentsForBooking(id), enabled: validID });
  const cancellation = useMutation({
    mutationFn: () => cancelAdminBooking(id, reason.trim()),
    onSuccess: async (updated) => {
      queryClient.setQueryData(["admin", "booking", id], (current: typeof booking.data) => current ? { ...current, status: updated.status, updated_at: updated.updated_at } : current);
      setShowCancellation(false); setReason(""); setActionError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "bookings"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "booking", id, "history"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "booking", id, "payments"] }),
      ]);
      notify({ title: "Booking cancelled", message: "Inventory and payment operations have been updated.", tone: "success" });
    },
    onError: (cause) => setActionError(cause instanceof ApiError && cause.status === 409 ? "This booking can no longer be cancelled. Refresh to see its current status." : cause instanceof ApiError ? cause.message : "We couldn't cancel this booking."),
  });

  function submitCancellation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setActionError(null);
    if (!reason.trim()) { setActionError("A cancellation reason is required for the audit history."); return; }
    cancellation.mutate();
  }

  if (!validID) return <main className={styles.state}><h1>Invalid booking number.</h1><Link to="/admin">Return to bookings</Link></main>;
  if (booking.isPending) return <main className={styles.state} role="status">Opening booking operations…</main>;
  if (booking.isError) return <main className={styles.state}><h1>Booking unavailable.</h1><Link to="/admin">Return to bookings</Link></main>;
  const model = booking.data;
  const payment = payments.data?.payments[0];

  return <main className={styles.page}>
    <Link className={styles.back} to="/admin">← All bookings</Link>
    <header className={styles.heading}><div><p>Booking #{model.booking_id}</p><h1>{model.hotel_name}</h1><span>{model.room_type_name}</span></div><span className={`${styles.status} ${styles[model.status]}`}>{model.status.replace("_", " ")}</span></header>
    <div className={styles.grid}>
      <section className={styles.card}><h2>Stay and guest</h2><dl>
        <div><dt>Guest</dt><dd>{model.customer_name}<small>{model.customer_email}</small></dd></div><div><dt>Check in</dt><dd>{model.check_in}</dd></div><div><dt>Check out</dt><dd>{model.check_out}</dd></div><div><dt>Stay</dt><dd>{model.number_of_nights} nights · {model.rooms_count} rooms</dd></div><div><dt>Guests</dt><dd>{model.guest_count}</dd></div><div><dt>Nightly rate</dt><dd>{formatMoney(Number(model.price_per_night), model.currency)}</dd></div><div className={styles.total}><dt>Total</dt><dd>{formatMoney(Number(model.total_price), model.currency)}</dd></div>
      </dl>
      {model.status === "confirmed" && !showCancellation && <button className={styles.danger} type="button" onClick={() => setShowCancellation(true)}>Cancel as administrator</button>}
      {showCancellation && <form className={styles.cancelForm} onSubmit={submitCancellation}><label><span>Cancellation reason</span><textarea rows={4} required value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Explain why this booking is being cancelled" /></label><p>This action restores inventory and may queue a payment refund.</p><div><button type="submit" disabled={cancellation.isPending}>{cancellation.isPending ? "Cancelling…" : "Confirm cancellation"}</button><button type="button" disabled={cancellation.isPending} onClick={() => { setShowCancellation(false); setActionError(null); }}>Keep booking</button></div></form>}
      {actionError && <div className={styles.error} role="alert">{actionError}</div>}
      </section>
      <aside>
        <section className={styles.card}><h2>Payment and refund</h2>{payments.isPending ? <p>Checking payment…</p> : payments.isError ? <p>Payment details unavailable.</p> : !payment ? <p>No payment record.</p> : <div className={styles.payment}><div><span className={`${styles.paymentStatus} ${styles[payment.status]}`}>{payment.status.replace("_", " ")}</span><strong>{formatMinorMoney(payment.amount_minor, payment.currency)}</strong></div><dl><div><dt>Provider</dt><dd>{payment.provider}</dd></div><div><dt>Paid</dt><dd>{payment.paid_at ? dateTime(payment.paid_at) : "Not paid"}</dd></div><div><dt>Refunded</dt><dd>{payment.refunded_at ? dateTime(payment.refunded_at) : "Not refunded"}</dd></div><div><dt>Refund attempts</dt><dd>{payment.refund_attempts}</dd></div></dl>{payment.failure_message && <div className={styles.error}>{payment.failure_message}</div>}</div>}</section>
        <section className={styles.card}><h2>Status history</h2>{history.isPending ? <p>Loading history…</p> : history.isError ? <p>History unavailable.</p> : <ol className={styles.timeline}>{history.data.map((event) => <li key={event.id}><strong>{event.to_status.replace("_", " ")}</strong><time>{dateTime(event.created_at)}</time>{event.reason && <span>{event.reason}</span>}</li>)}</ol>}</section>
      </aside>
    </div>
  </main>;
}
