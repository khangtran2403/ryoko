import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { GoogleOAuthButton } from "../components/GoogleOAuthButton";
import { ApiError } from "../lib/api";
import { useFieldValidation, type FieldValidationRules } from "../lib/formValidation";
import styles from "./AuthPage.module.css";

type RegisterField = "full_name" | "email" | "password";

const registerValidationRules = {
  full_name: {
    requiredMessage: "Enter your full name.",
    validate: (value: string) => value.trim() ? null : "Enter your full name.",
  },
  email: {
    requiredMessage: "Enter your email address.",
    validate: (value: string, control: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) => {
      if (!value) return null;
      return control.validity.typeMismatch ? "Enter an email address like name@example.com." : null;
    },
  },
  password: {
    requiredMessage: "Create a password.",
    validate: (value: string) => !value || value.length >= 15
      ? null
      : "Use at least 15 characters for your password.",
  },
} satisfies FieldValidationRules<RegisterField>;

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state ?? {}) as { from?: { pathname?: string; search?: string; hash?: string } };
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<ApiError | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const validation = useFieldValidation(registerValidationRules);
  const returnTo = state.from
    ? `${state.from.pathname || ""}${state.from.search || ""}${state.from.hash || ""}`
    : "/account";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!validation.validateForm(event.currentTarget)) return;
    const normalizedEmail = email.trim().toLowerCase();
    setSubmitting(true);
    try {
      await register({
        full_name: fullName.trim(),
        email: normalizedEmail,
        phone: phone.trim(),
        password,
      });
      navigate("/login", { replace: true, state: { registeredEmail: normalizedEmail, from: state.from } });
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause
          : new ApiError(0, "We couldn't create your account. Please try again."),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className={styles.page}>
      <aside className={styles.aside}>
        <p className={styles.asideLabel}>Join Ryoko</p>
        <blockquote>Make room for somewhere new.</blockquote>
        <cite>Your next journey starts here.</cite>
      </aside>
      <section className={styles.panel}>
        <div className={styles.card}>
          <h1>Begin here.</h1>
          <p className={styles.lead}>Create your account and keep every stay in one place.</p>
          {error && (
            <div className={styles.error} role="alert">
              <span>{error.message}</span>
              {error.details.length > 1 && (
                <ul>{error.details.map((detail) => <li key={detail}>{detail}</li>)}</ul>
              )}
            </div>
          )}
          <GoogleOAuthButton returnTo={returnTo || "/account"} />
          <div className={styles.divider}><span>or create with email</span></div>
          <form className={styles.form} onSubmit={(event) => void handleSubmit(event)} {...validation.formProps}>
            <div className={styles.field}>
              <label htmlFor="register-name">Full name <small className={styles.required} aria-hidden="true">required</small></label>
              <input id="register-name" autoComplete="name" required value={fullName} onChange={(event) => setFullName(event.target.value)} {...validation.fieldProps("full_name", "register-name-error")} />
              {validation.errors.full_name && <span id="register-name-error" className={styles.fieldError} aria-live="polite"><i aria-hidden="true">!</i>{validation.errors.full_name}</span>}
            </div>
            <div className={styles.field}>
              <label htmlFor="register-email">Email address <small className={styles.required} aria-hidden="true">required</small></label>
              <input id="register-email" type="email" autoComplete="username" spellCheck={false} required value={email} onChange={(event) => setEmail(event.target.value)} {...validation.fieldProps("email", "register-email-error")} />
              {validation.errors.email && <span id="register-email-error" className={styles.fieldError} aria-live="polite"><i aria-hidden="true">!</i>{validation.errors.email}</span>}
            </div>
            <div className={styles.field}>
              <label htmlFor="register-phone">Phone <span className={styles.fieldHint}>— optional</span></label>
              <input id="register-phone" name="phone" type="tel" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} />
            </div>
            <div className={styles.field}>
              <label htmlFor="register-password">Password <small className={styles.required} aria-hidden="true">required</small></label>
              <span id="register-password-hint" className={styles.fieldHint}>Use at least 15 characters. Pasting from a password manager is supported.</span>
              <input id="register-password" type="password" autoComplete="new-password" minLength={15} required value={password} onChange={(event) => setPassword(event.target.value)} {...validation.fieldProps("password", "register-password-error", "register-password-hint")} />
              {validation.errors.password && <span id="register-password-error" className={styles.fieldError} aria-live="polite"><i aria-hidden="true">!</i>{validation.errors.password}</span>}
            </div>
            <button className={styles.submit} type="submit" disabled={submitting}>
              {submitting ? "Creating account…" : "Create account"}
            </button>
          </form>
          <p className={styles.switch}>
            Already a member? <Link to="/login" state={{ from: state.from }}>Sign in</Link>
          </p>
        </div>
      </section>
    </main>
  );
}
