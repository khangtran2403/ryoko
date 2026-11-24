import { PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import styles from "../pages/CheckoutPage.module.css";

interface StripePaymentFormProps {
  bookingID: number;
}

export function StripePaymentForm({ bookingID }: StripePaymentFormProps) {
  const stripe = useStripe();
  const elements = useElements();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!stripe || !elements) return;
    setError(null);
    setSubmitting(true);

    const returnURL = `${window.location.origin}/payments/return?booking_id=${bookingID}`;
    const result = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: returnURL },
      redirect: "if_required",
    });

    if (result.error) {
      setError(result.error.message || "Stripe couldn't complete the payment.");
      setSubmitting(false);
      return;
    }
    navigate(`/payments/return?booking_id=${bookingID}`, { replace: true });
  }

  return (
    <form className={styles.stripeForm} onSubmit={(event) => void submit(event)}>
      <PaymentElement />
      {error && <p className={styles.paymentError} role="alert">{error}</p>}
      <button type="submit" disabled={!stripe || !elements || submitting}>
        {submitting ? "Confirming payment…" : "Pay securely"}
      </button>
      <p>Payment details are sent directly to Stripe and never pass through Ryoko.</p>
    </form>
  );
}
