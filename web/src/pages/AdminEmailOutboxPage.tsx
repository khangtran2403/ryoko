import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ConfirmationDialog } from "../components/ConfirmationDialog";
import { useToast } from "../components/ToastProvider";
import { listAdminEmailOutbox, retryAdminEmail } from "../lib/adminEmailOutbox";
import { ApiError } from "../lib/api";
import type { AdminEmailOutboxFilters, AdminEmailOutboxMessage } from "../types/admin";
import styles from "./AdminEmailOutboxPage.module.css";

function positive(value: string | null): number | undefined {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined;
}

function dateTime(value: string | null): string {
  return value
    ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value))
    : "—";
}

function eventLabel(value: string): string {
  return value.replaceAll("_", " ");
}

export function AdminEmailOutboxPage() {
  const [params, setParams] = useSearchParams();
  const page = positive(params.get("page")) ?? 1;
  const status = params.get("status") ?? "";
  const [draftStatus, setDraftStatus] = useState(status);
  const [retryTarget, setRetryTarget] = useState<AdminEmailOutboxMessage | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const filters: AdminEmailOutboxFilters = {
    page,
    status: (status || undefined) as AdminEmailOutboxFilters["status"],
  };
  const emails = useQuery({
    queryKey: ["admin", "email-outbox", filters],
    queryFn: () => listAdminEmailOutbox(filters),
  });
  const retry = useMutation({
    mutationFn: (emailID: number) => retryAdminEmail(emailID),
    onSuccess: async () => {
      setRetryTarget(null);
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: ["admin", "email-outbox"] });
      notify({ title: "Email requeued", message: "The delivery worker will try again shortly.", tone: "success" });
    },
    onError: (cause) => {
      setRetryTarget(null);
      setActionError(
        cause instanceof ApiError && cause.status === 409
          ? "This message is no longer failed. Refresh to see its latest state."
          : cause instanceof ApiError
            ? cause.message
            : "We couldn't requeue this email.",
      );
    },
  });

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new URLSearchParams();
    if (draftStatus) next.set("status", draftStatus);
    setParams(next);
  }

  function clearFilters() {
    setDraftStatus("");
    setParams({});
  }

  function changePage(nextPage: number) {
    const next = new URLSearchParams(params);
    if (nextPage === 1) next.delete("page");
    else next.set("page", String(nextPage));
    setParams(next);
  }

  return <main className={styles.page}>
    <header className={styles.heading}>
      <div><p>Delivery operations</p><h1>Transactional email outbox.</h1><span>Inspect delivery state and safely requeue messages that exhausted their retries.</span></div>
    </header>
    <section className={styles.legend} aria-label="Email state guide">
      <div><strong>Pending</strong><span>Waiting for the worker</span></div>
      <div><strong>Processing</strong><span>Currently leased</span></div>
      <div><strong>Sent</strong><span>Delivery accepted</span></div>
      <div><strong>Failed</strong><span>Needs attention</span></div>
    </section>
    <form className={styles.filters} onSubmit={applyFilters}>
      <label><span>Status</span><select value={draftStatus} onChange={(event) => setDraftStatus(event.target.value)}><option value="">All statuses</option><option value="pending">Pending</option><option value="processing">Processing</option><option value="sent">Sent</option><option value="failed">Failed</option></select></label>
      <div><button type="submit">Apply filter</button><button type="button" onClick={clearFilters}>Clear</button></div>
    </form>
    {actionError && <div className={styles.error} role="alert">{actionError}</div>}
    {emails.isPending ? <section className={styles.state} role="status">Loading email outbox…</section>
      : emails.isError ? <section className={styles.state} role="alert"><strong>Email outbox unavailable.</strong><span>{emails.error instanceof ApiError ? emails.error.message : "Try again shortly."}</span><button type="button" onClick={() => void emails.refetch()}>Retry</button></section>
      : emails.data.emails.length === 0 ? <section className={styles.state}>No email messages match this filter.</section>
      : <div className={styles.tableWrap} role="region" aria-label="Transactional email outbox" tabIndex={0}><table><caption className={styles.tableCaption}>Transactional email delivery records</caption><thead><tr><th scope="col">Message</th><th scope="col">Recipient</th><th scope="col">Delivery</th><th scope="col">Timeline</th><th scope="col">Error</th><th scope="col">Action</th></tr></thead><tbody>{emails.data.emails.map((email) => <tr key={email.id}><td><strong>#{email.id}</strong><span>{eventLabel(email.event_type)}</span><Link to={`/admin/bookings/${email.booking_id}`}>Booking #{email.booking_id}</Link></td><td>{email.recipient_email}</td><td><span className={`${styles.status} ${styles[email.status]}`}>{email.status}</span><small>{email.attempts} {email.attempts === 1 ? "attempt" : "attempts"}{email.locked_at ? " · worker leased" : ""}</small></td><td><strong>{email.sent_at ? `Sent ${dateTime(email.sent_at)}` : `Available ${dateTime(email.available_at)}`}</strong><span>Updated {dateTime(email.updated_at)}</span></td><td>{email.last_error ? <span className={styles.failure}>{email.last_error}</span> : <span className={styles.muted}>—</span>}</td><td>{email.status === "failed" && <button className={styles.retryButton} type="button" onClick={() => { setActionError(null); setRetryTarget(email); }}>Retry</button>}</td></tr>)}</tbody></table></div>}
    {emails.data && emails.data.emails.length > 0 && <nav className={styles.pagination} aria-label="Email outbox pages"><button type="button" disabled={page === 1} onClick={() => changePage(page - 1)}>← Previous</button><span>Page {page}</span><button type="button" disabled={!emails.data.pagination.has_more} onClick={() => changePage(page + 1)}>Next →</button></nav>}
    <ConfirmationDialog
      open={retryTarget !== null}
      eyebrow="Retry delivery"
      title={retryTarget ? `Requeue email #${retryTarget.id}?` : "Requeue email?"}
      description="The email worker will try again asynchronously. This action does not send the message immediately."
      confirmLabel="Confirm retry"
      pending={retry.isPending}
      onConfirm={() => { if (retryTarget) retry.mutate(retryTarget.id); }}
      onCancel={() => setRetryTarget(null)}
    >
      {retryTarget && <dl className={styles.dialogDetails}><div><dt>Recipient</dt><dd>{retryTarget.recipient_email}</dd></div><div><dt>Event</dt><dd>{eventLabel(retryTarget.event_type)}</dd></div></dl>}
    </ConfirmationDialog>
  </main>;
}
