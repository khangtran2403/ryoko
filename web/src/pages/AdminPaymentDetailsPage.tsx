import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useToast } from "../components/ToastProvider";
import { getAdminPayment, listAdminRefundAttempts, retryAdminRefund } from "../lib/adminPayments";
import { ApiError } from "../lib/api";
import { formatMinorMoney } from "../lib/format";
import styles from "./AdminPaymentDetailsPage.module.css";

function dateTime(value: string | null): string { return value ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "—"; }

export function AdminPaymentDetailsPage() {
  const paymentID = Number(useParams().paymentID);
  const validID = Number.isSafeInteger(paymentID) && paymentID > 0;
  const [attemptPage, setAttemptPage] = useState(1);
  const [confirmRetry, setConfirmRetry] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const payment = useQuery({ queryKey: ["admin", "payment", paymentID], queryFn: () => getAdminPayment(paymentID), enabled: validID });
  const attempts = useQuery({ queryKey: ["admin", "payment", paymentID, "refund-attempts", attemptPage], queryFn: () => listAdminRefundAttempts(paymentID, attemptPage), enabled: validID });
  const retry = useMutation({ mutationFn: () => retryAdminRefund(paymentID), onSuccess: async (updated) => { queryClient.setQueryData(["admin", "payment", paymentID], updated); setConfirmRetry(false); setActionError(null); await Promise.all([queryClient.invalidateQueries({ queryKey: ["admin", "payments"] }), queryClient.invalidateQueries({ queryKey: ["admin", "payment", paymentID, "refund-attempts"] })]); notify({ title: "Refund requeued", message: "The refund worker will retry it asynchronously.", tone: "success" }); }, onError: (cause) => setActionError(cause instanceof ApiError && cause.status === 409 ? "This refund is no longer retryable or is currently being processed. Refresh to see its latest state." : cause instanceof ApiError ? cause.message : "We couldn't requeue this refund.") });

  if (!validID) return <main className={styles.state}><h1>Invalid payment number.</h1><Link to="/admin/payments">Return to payments</Link></main>;
  if (payment.isPending) return <main className={styles.state} role="status">Opening payment operations…</main>;
  if (payment.isError) return <main className={styles.state}><h1>Payment unavailable.</h1><Link to="/admin/payments">Return to payments</Link></main>;
  const model = payment.data;
  const retryable = model.status === "refund_pending" && Boolean(model.failure_code) && !model.refund_locked_at;

  return <main className={styles.page}>
    <Link className={styles.back} to="/admin/payments">← All payments</Link>
    <header className={styles.heading}><div><p>Payment #{model.id}</p><h1>{formatMinorMoney(model.amount_minor, model.currency)}</h1><span>{model.hotel_name} · Booking #{model.booking_id}</span></div><span className={`${styles.status} ${styles[model.status]}`}>{model.status.replace("_", " ")}</span></header>
    {actionError && <div className={styles.error} role="alert">{actionError}</div>}
    <div className={styles.grid}><section className={styles.card}><h2>Payment record</h2><dl><div><dt>Customer</dt><dd>{model.customer_name}<small>{model.customer_email}</small></dd></div><div><dt>Provider</dt><dd>{model.provider}</dd></div><div><dt>Provider payment ID</dt><dd>{model.provider_payment_id || "—"}</dd></div><div><dt>Paid</dt><dd>{dateTime(model.paid_at)}</dd></div><div><dt>Refunded</dt><dd>{dateTime(model.refunded_at)}</dd></div><div><dt>Refund available</dt><dd>{dateTime(model.refund_available_at)}</dd></div><div><dt>Worker lease</dt><dd>{model.refund_locked_at ? `Locked since ${dateTime(model.refund_locked_at)}` : "Not locked"}</dd></div><div><dt>Last updated</dt><dd>{dateTime(model.updated_at)}</dd></div></dl><div className={styles.links}><Link to={`/admin/bookings/${model.booking_id}`}>Open booking</Link></div>{model.failure_message && <div className={styles.failure}><strong>{model.failure_code || "Refund failure"}</strong><span>{model.failure_message}</span></div>}{retryable && !confirmRetry && <button className={styles.retry} type="button" onClick={() => setConfirmRetry(true)}>Retry failed refund</button>}{confirmRetry && <div className={styles.confirm}><strong>Requeue this refund?</strong><span>The refund worker will retry it asynchronously. This does not call the provider immediately.</span><div><button type="button" disabled={retry.isPending} onClick={() => retry.mutate()}>{retry.isPending ? "Requeuing…" : "Confirm retry"}</button><button type="button" disabled={retry.isPending} onClick={() => setConfirmRetry(false)}>Cancel</button></div></div>}</section>
      <aside className={styles.card}><h2>Refund attempts</h2>{attempts.isPending ? <p>Loading refund history…</p> : attempts.isError ? <p>Refund history unavailable.</p> : attempts.data.attempts.length === 0 ? <p>No refund attempts recorded.</p> : <ol className={styles.attempts}>{attempts.data.attempts.map((attempt) => <li key={attempt.id}><div><strong>Attempt {attempt.attempt_number}</strong><span className={`${styles.attemptStatus} ${styles[attempt.status]}`}>{attempt.status}</span></div><time>{dateTime(attempt.completed_at)}</time>{attempt.failure_message && <span>{attempt.failure_code ? `${attempt.failure_code}: ` : ""}{attempt.failure_message}</span>}</li>)}</ol>}{attempts.data && attempts.data.attempts.length > 0 && <nav className={styles.attemptPages} aria-label="Refund attempt pages"><button type="button" disabled={attemptPage === 1} onClick={() => setAttemptPage((page) => page - 1)}>← Previous</button><span>Page {attemptPage}</span><button type="button" disabled={!attempts.data.pagination.has_more} onClick={() => setAttemptPage((page) => page + 1)}>Next →</button></nav>}</aside></div>
  </main>;
}
