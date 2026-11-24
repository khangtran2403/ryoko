import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ApiError } from "../lib/api";
import { useFieldValidation, type FieldValidationRules } from "../lib/formValidation";
import { confirmPasswordReset, requestPasswordReset, verifyPasswordReset } from "../lib/passwordReset";
import type { PasswordResetVerification } from "../types/auth";
import styles from "./AuthPage.module.css";

type Step = "email" | "code" | "password";
type EmailField = "email";
type CodeField = "otp";
type PasswordField = "password" | "confirmation";
const resendSeconds = 60;

const emailValidationRules = {
  email: {
    requiredMessage: "Enter your email address.",
    validate: (value: string, control: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) => {
      if (!value) return null;
      return control.validity.typeMismatch ? "Enter an email address like name@example.com." : null;
    },
  },
} satisfies FieldValidationRules<EmailField>;

const codeValidationRules = {
  otp: {
    requiredMessage: "Enter the verification code from your email.",
    validate: (value: string) => !value || /^[0-9]{6}$/.test(value)
      ? null
      : "Enter the complete six-digit code from your email.",
  },
} satisfies FieldValidationRules<CodeField>;

function messageFor(cause: unknown, fallback: string): string {
  if (cause instanceof ApiError && cause.status === 429) {
    return "Too many attempts. Please wait a little before trying again.";
  }
  return cause instanceof ApiError ? cause.message : fallback;
}

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [otp, setOTP] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [verification, setVerification] = useState<PasswordResetVerification | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const emailValidation = useFieldValidation(emailValidationRules);
  const codeValidation = useFieldValidation(codeValidationRules);
  const passwordValidationRules = useMemo(() => ({
    password: {
      requiredMessage: "Enter your new password.",
      validate: (value: string) => !value || value.length >= 15
        ? null
        : "Use at least 15 characters for your new password.",
    },
    confirmation: {
      requiredMessage: "Confirm your new password.",
      validate: (value: string) => !value || value === password ? null : "Enter the same password in both fields.",
    },
  }) satisfies FieldValidationRules<PasswordField>, [password]);
  const passwordValidation = useFieldValidation(passwordValidationRules);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  async function sendCode(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    setError(null);
    if (event && !emailValidation.validateForm(event.currentTarget)) return;
    setSubmitting(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      await requestPasswordReset(normalizedEmail);
      setEmail(normalizedEmail);
      setOTP("");
      emailValidation.resetValidation();
      codeValidation.resetValidation();
      setCooldown(resendSeconds);
      setStep("code");
    } catch (cause) {
      setError(messageFor(cause, "We couldn't request a verification code."));
    } finally {
      setSubmitting(false);
    }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!codeValidation.validateForm(event.currentTarget)) return;
    setSubmitting(true);
    try {
      const result = await verifyPasswordReset(email, otp);
      setVerification(result);
      setPassword("");
      setConfirmation("");
      codeValidation.resetValidation();
      passwordValidation.resetValidation();
      setStep("password");
    } catch (cause) {
      setError(messageFor(cause, "We couldn't verify that code."));
    } finally {
      setSubmitting(false);
    }
  }

  async function setNewPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!verification || new Date(verification.expires_at).getTime() <= Date.now()) {
      setVerification(null);
      setOTP("");
      codeValidation.resetValidation();
      passwordValidation.resetValidation();
      setStep("code");
      setError("Your verified reset session expired. Request and enter a new code.");
      return;
    }
    if (!passwordValidation.validateForm(event.currentTarget)) return;
    setSubmitting(true);
    try {
      await confirmPasswordReset(verification.reset_token, password);
      navigate("/login", { replace: true, state: { passwordResetEmail: email } });
    } catch (cause) {
      setError(messageFor(cause, "We couldn't reset your password."));
    } finally {
      setSubmitting(false);
    }
  }

  function useDifferentEmail() {
    setError(null);
    setOTP("");
    codeValidation.resetValidation();
    setStep("email");
  }

  return (
    <main className={styles.page}>
      <aside className={styles.aside}>
        <p className={styles.asideLabel}>Find your way back</p>
        <blockquote>“Every journey has a way home.”</blockquote>
        <cite>Secure account recovery with Ryoko</cite>
      </aside>
      <section className={styles.panel}>
        <div className={styles.card}>
          <ol className={styles.steps} aria-label="Password reset progress">
            <li aria-current={step === "email" ? "step" : undefined}><span aria-hidden="true">1</span>Email</li>
            <li aria-current={step === "code" ? "step" : undefined}><span aria-hidden="true">2</span>Verify</li>
            <li aria-current={step === "password" ? "step" : undefined}><span aria-hidden="true">3</span>Password</li>
          </ol>

          {step === "email" && (
            <>
              <h1>Reset your password.</h1>
              <p className={styles.lead}>Enter your account email and we'll send a six-digit verification code.</p>
              {error && <div className={styles.error} role="alert">{error}</div>}
              <form className={styles.form} onSubmit={(event) => void sendCode(event)} {...emailValidation.formProps}>
                <div className={styles.field}>
                  <label htmlFor="reset-email">Email address <small className={styles.required} aria-hidden="true">required</small></label>
                  <input id="reset-email" type="email" autoComplete="username" spellCheck={false} required autoFocus value={email} onChange={(event) => setEmail(event.target.value)} {...emailValidation.fieldProps("email", "reset-email-error")} />
                  {emailValidation.errors.email && <span id="reset-email-error" className={styles.fieldError} aria-live="polite"><i aria-hidden="true">!</i>{emailValidation.errors.email}</span>}
                </div>
                <button className={styles.submit} type="submit" disabled={submitting}>{submitting ? "Sending…" : "Send verification code"}</button>
              </form>
            </>
          )}

          {step === "code" && (
            <>
              <h1>Check your email.</h1>
              <p className={styles.lead}>Enter the code sent to <strong>{email}</strong>. For privacy, the same message appears even when an account does not exist.</p>
              {error && <div className={styles.error} role="alert">{error}</div>}
              <form className={styles.form} onSubmit={(event) => void verifyCode(event)} {...codeValidation.formProps}>
                <div className={styles.field}>
                  <label htmlFor="reset-code">Six-digit code <small className={styles.required} aria-hidden="true">required</small></label>
                  <span id="reset-code-hint" className={styles.fieldHint}>Enter the complete code from your email in this single field.</span>
                  <input className={styles.codeInput} id="reset-code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus value={otp} onChange={(event) => setOTP(event.target.value)} {...codeValidation.fieldProps("otp", "reset-code-error", "reset-code-hint")} />
                  {codeValidation.errors.otp && <span id="reset-code-error" className={styles.fieldError} aria-live="polite"><i aria-hidden="true">!</i>{codeValidation.errors.otp}</span>}
                </div>
                <button className={styles.submit} type="submit" disabled={submitting}>{submitting ? "Verifying…" : "Verify code"}</button>
              </form>
              <div className={styles.recoveryActions}>
                <button type="button" disabled={submitting || cooldown > 0} onClick={() => void sendCode()}>{cooldown > 0 ? `Send again in ${cooldown}s` : "Send another code"}</button>
                <button type="button" onClick={useDifferentEmail}>Use a different email</button>
              </div>
            </>
          )}

          {step === "password" && (
            <>
              <h1>Choose a new password.</h1>
              <p className={styles.lead}>A longer, memorable passphrase works well.</p>
              {error && <div className={styles.error} role="alert">{error}</div>}
              <form className={styles.form} onSubmit={(event) => void setNewPassword(event)} {...passwordValidation.formProps}>
                <div className={styles.field}>
                  <label htmlFor="new-password">New password <small className={styles.required} aria-hidden="true">required</small></label>
                  <span id="new-password-hint" className={styles.fieldHint}>Use at least 15 characters. Pasting from a password manager is supported.</span>
                  <input id="new-password" type="password" autoComplete="new-password" minLength={15} required autoFocus value={password} onChange={(event) => setPassword(event.target.value)} {...passwordValidation.fieldProps("password", "new-password-error", "new-password-hint")} />
                  {passwordValidation.errors.password && <span id="new-password-error" className={styles.fieldError} aria-live="polite"><i aria-hidden="true">!</i>{passwordValidation.errors.password}</span>}
                </div>
                <div className={styles.field}>
                  <label htmlFor="confirm-password">Confirm new password <small className={styles.required} aria-hidden="true">required</small></label>
                  <input id="confirm-password" type="password" autoComplete="new-password" minLength={15} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} {...passwordValidation.fieldProps("confirmation", "confirm-password-error")} />
                  {passwordValidation.errors.confirmation && <span id="confirm-password-error" className={styles.fieldError} aria-live="polite"><i aria-hidden="true">!</i>{passwordValidation.errors.confirmation}</span>}
                </div>
                <button className={styles.submit} type="submit" disabled={submitting}>{submitting ? "Updating…" : "Set new password"}</button>
              </form>
            </>
          )}

          <p className={styles.switch}>Remembered it? <Link to="/login">Return to sign in</Link></p>
        </div>
      </section>
    </main>
  );
}
