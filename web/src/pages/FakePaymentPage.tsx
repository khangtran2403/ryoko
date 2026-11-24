import { Link, useSearchParams } from "react-router-dom";
import styles from "./PaymentReturnPage.module.css";

export function FakePaymentPage() {
  const [params] = useSearchParams();
  const bookingID = Number(params.get("booking_id"));
  const validID = Number.isSafeInteger(bookingID) && bookingID > 0;

  return (
    <main className={styles.page}>
      <p className={styles.mark}>DEV</p>
      <p className={styles.eyebrow}>Fake payment provider</p>
      <h1>The development payment is ready.</h1>
      <p>Complete the signed fake webhook from your backend test tooling, then check the resulting payment status here.</p>
      {validID ? <Link className={styles.primary} to={`/payments/return?booking_id=${bookingID}`}>Check payment status</Link> : <Link to="/account">Return to my journey</Link>}
    </main>
  );
}
