import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { formatMinorMoney } from "../lib/format";
import { getPaymentStatus } from "../lib/bookings";
import styles from "./PaymentReturnPage.module.css";

export function PaymentReturnPage() {
  const [params] = useSearchParams();
  const bookingID = Number(params.get("booking_id"));
  const validID = Number.isSafeInteger(bookingID) && bookingID > 0;
  const payment = useQuery({
    queryKey: ["booking", bookingID, "payment"],
    queryFn: () => getPaymentStatus(bookingID),
    enabled: validID,
    refetchInterval: (query) => query.state.data?.status === "pending" ? 2_000 : false,
  });

  if (!validID) {
    return <main className={styles.page}><p className={styles.mark}>旅</p><h1>We can't identify this payment.</h1><Link to="/account">Go to my journey</Link></main>;
  }
  if (payment.isPending) {
    return <main className={styles.page} role="status"><p className={styles.mark}>旅</p><h1>Checking your payment…</h1><p>Please keep this page open for a moment.</p></main>;
  }
  if (payment.isError) {
    return <main className={styles.page}><p className={styles.mark}>旅</p><h1>We couldn't verify the payment yet.</h1><button type="button" onClick={() => void payment.refetch()}>Check again</button><Link to="/account">Go to my journey</Link></main>;
  }

  const status = payment.data.status;
  if (status === "succeeded") {
    return <main className={styles.page}><p className={styles.mark}>✓</p><p className={styles.eyebrow}>Payment received</p><h1>Your journey is confirmed.</h1><p>{formatMinorMoney(payment.data.amount_minor, payment.data.currency)} paid successfully.</p><Link className={styles.primary} to="/account">View my journey</Link></main>;
  }
  if (status === "pending") {
    return <main className={styles.page} role="status"><p className={styles.mark}>旅</p><p className={styles.eyebrow}>Payment processing</p><h1>We're waiting for confirmation.</h1><p>This page checks automatically. Your booking remains visible in My journey.</p><button type="button" onClick={() => void payment.refetch()}>Check now</button><Link to="/account">Go to my journey</Link></main>;
  }

  return <main className={styles.page}><p className={styles.mark}>旅</p><p className={styles.eyebrow}>Payment {status.replace("_", " ")}</p><h1>This payment wasn't completed.</h1><p>No additional charge will be made from this attempt.</p><Link className={styles.primary} to="/account">Return to my journey</Link></main>;
}
