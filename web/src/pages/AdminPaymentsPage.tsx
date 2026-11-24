import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { getAdminPaymentSummary, listAdminPayments } from "../lib/adminPayments";
import { ApiError } from "../lib/api";
import { formatMinorMoney } from "../lib/format";
import type { AdminPaymentFilters } from "../types/admin";
import styles from "./AdminPaymentsPage.module.css";

function positive(value: string | null): number | undefined { const parsed = Number(value); return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined; }
function dateTime(value: string | null): string { return value ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "None"; }

export function AdminPaymentsPage() {
  const [params, setParams] = useSearchParams();
  const page = positive(params.get("page")) ?? 1;
  const status = params.get("status") ?? "";
  const provider = params.get("provider") ?? "";
  const bookingID = params.get("booking_id") ?? "";
  const [draftStatus, setDraftStatus] = useState(status);
  const [draftProvider, setDraftProvider] = useState(provider);
  const [draftBookingID, setDraftBookingID] = useState(bookingID);
  const filters: AdminPaymentFilters = { page, status: (status || undefined) as AdminPaymentFilters["status"], provider: provider || undefined, bookingID: positive(bookingID) };
  const summary = useQuery({ queryKey: ["admin", "payments", "summary"], queryFn: getAdminPaymentSummary });
  const payments = useQuery({ queryKey: ["admin", "payments", filters], queryFn: () => listAdminPayments(filters) });

  function applyFilters(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const next = new URLSearchParams(); if (draftStatus) next.set("status", draftStatus); if (draftProvider.trim()) next.set("provider", draftProvider.trim()); if (positive(draftBookingID)) next.set("booking_id", draftBookingID); setParams(next); }
  function clearFilters() { setDraftStatus(""); setDraftProvider(""); setDraftBookingID(""); setParams({}); }
  function changePage(nextPage: number) { const next = new URLSearchParams(params); if (nextPage === 1) next.delete("page"); else next.set("page", String(nextPage)); setParams(next); }

  return <main className={styles.page}>
    <header className={styles.heading}><div><p>Payment operations</p><h1>Money movement, clearly separated.</h1><span>Paid and refunded totals are never combined across currencies.</span></div></header>
    {summary.isPending ? <section className={styles.summaryState} role="status">Loading payment summary…</section> : summary.isError ? <section className={styles.summaryState} role="alert">Payment summary unavailable.</section> : <>
      <section className={styles.counts} aria-label="Payment status counts">{Object.entries(summary.data.payment_counts).map(([key, value]) => <div key={key}><span>{key.replace("_", " ")}</span><strong>{value}</strong></div>)}</section>
      <div className={styles.operations}><section><p>Refund queue</p><dl><div><dt>Ready</dt><dd>{summary.data.refund_queue.ready}</dd></div><div><dt>Delayed</dt><dd>{summary.data.refund_queue.delayed}</dd></div><div><dt>Leased</dt><dd>{summary.data.refund_queue.leased}</dd></div><div><dt>Failed</dt><dd>{summary.data.refund_queue.failed}</dd></div></dl><span>Oldest pending: {dateTime(summary.data.refund_queue.oldest_pending_at)}</span></section><section><p>Currency totals</p><div className={styles.currencies}>{summary.data.currency_totals.map((total) => <article key={total.currency}><strong>{total.currency}</strong><dl><div><dt>Paid</dt><dd>{formatMinorMoney(total.paid_amount_minor, total.currency)}</dd></div><div><dt>Refunded</dt><dd>{formatMinorMoney(total.refunded_amount_minor, total.currency)}</dd></div></dl><span>{total.paid_count} paid · {total.refunded_count} refunded</span></article>)}</div></section></div>
    </>}
    <form className={styles.filters} onSubmit={applyFilters}><label><span>Status</span><select value={draftStatus} onChange={(event) => setDraftStatus(event.target.value)}><option value="">All statuses</option><option value="pending">Pending</option><option value="succeeded">Succeeded</option><option value="expired">Expired</option><option value="refund_pending">Refund pending</option><option value="refunded">Refunded</option></select></label><label><span>Provider</span><input value={draftProvider} onChange={(event) => setDraftProvider(event.target.value)} placeholder="stripe" /></label><label><span>Booking ID</span><input type="number" min="1" value={draftBookingID} onChange={(event) => setDraftBookingID(event.target.value)} placeholder="Any booking" /></label><div><button type="submit">Apply filters</button><button type="button" onClick={clearFilters}>Clear</button></div></form>
    {payments.isPending ? <section className={styles.state} role="status">Loading payments…</section> : payments.isError ? <section className={styles.state} role="alert"><strong>Payments unavailable.</strong><span>{payments.error instanceof ApiError ? payments.error.message : "Try again shortly."}</span><button type="button" onClick={() => void payments.refetch()}>Retry</button></section> : payments.data.payments.length === 0 ? <section className={styles.state}>No payments match these filters.</section> : <div className={styles.tableWrap} role="region" aria-label="Payment operations" tabIndex={0}><table><caption className={styles.tableCaption}>Payments matching the current filters</caption><thead><tr><th scope="col">Payment</th><th scope="col">Customer</th><th scope="col">Hotel</th><th scope="col">Amount</th><th scope="col">Provider</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead><tbody>{payments.data.payments.map((payment) => <tr key={payment.id}><td><strong>#{payment.id}</strong><span>Booking #{payment.booking_id}</span></td><td><strong>{payment.customer_name}</strong><span>{payment.customer_email}</span></td><td>{payment.hotel_name}</td><td><strong>{formatMinorMoney(payment.amount_minor, payment.currency)}</strong><span>{payment.currency}</span></td><td>{payment.provider}</td><td><span className={`${styles.status} ${styles[payment.status]}`}>{payment.status.replace("_", " ")}</span>{payment.failure_code && <small>{payment.failure_code}</small>}</td><td><Link to={`/admin/payments/${payment.id}`}>Open →</Link></td></tr>)}</tbody></table></div>}
    {payments.data && payments.data.payments.length > 0 && <nav className={styles.pagination} aria-label="Admin payment pages"><button type="button" disabled={page === 1} onClick={() => changePage(page - 1)}>← Previous</button><span>Page {page}</span><button type="button" disabled={!payments.data.pagination.has_more} onClick={() => changePage(page + 1)}>Next →</button></nav>}
  </main>;
}
