import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { GoogleOAuthButton } from "../components/GoogleOAuthButton";
import { ApiError } from "../lib/api";
import { useFieldValidation, type FieldValidationRules } from "../lib/formValidation";
import styles from "./AuthPage.module.css";

interface LoginLocationState {
  from?: { pathname?: string; search?: string; hash?: string };
  registeredEmail?: string;
  passwordResetEmail?: string;
}

type LoginField = "email" | "password";

const loginValidationRules = {
  email: {
    requiredMessage: "Enter your email address.",
    validate: (value: string, control: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) => {
      if (!value) return null;
      return control.validity.typeMismatch ? "Enter an email address like name@example.com." : null;
    },
  },
  password: { requiredMessage: "Enter your password." },
} satisfies FieldValidationRules<LoginField>;

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state ?? {}) as LoginLocationState;
  const [email, setEmail] = useState(state.registeredEmail ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<ApiError | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const validation = useFieldValidation(loginValidationRules);
  const returnTo = state.from
    ? `${state.from.pathname || ""}${state.from.search || ""}${state.from.hash || ""}`
    : "/account";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!validation.validateForm(event.currentTarget)) return;
    setSubmitting(true);
    try {
      await login({ email: email.trim().toLowerCase(), password });
      const destination = state.from
        ? `${state.from.pathname || ""}${state.from.search || ""}${state.from.hash || ""}`
        : "/account";
      navigate(destination || "/account", { replace: true });
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause
          : new ApiError(0, "We couldn't sign you in. Please try again."),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className={styles.page}>
      <aside className={styles.aside}>
        <p className={styles.asideLabel}>Return to Ryoko</p>
        <blockquote>“The journey is the destination.”</blockquote>
        <cite>— an old traveler's reminder</cite>
      </aside>
      <section className={styles.panel}>
        <div className={styles.card}>
          <h1>Welcome back.</h1>
          <p className={styles.lead}>Your saved stays and upcoming journeys are waiting.</p>
          {state.registeredEmail && <p className={styles.success} role="status">Your account is ready. Sign in to continue.</p>}
          {state.passwordResetEmail && <p className={styles.success} role="status">Password updated. Sign in with your new password.</p>}
          {error && <div className={styles.error} role="alert">{error.message}</div>}
          <GoogleOAuthButton returnTo={returnTo || "/account"} />
          <div className={styles.divider}><span>or use your email</span></div>
          <form className={styles.form} onSubmit={(event) => void handleSubmit(event)} {...validation.formProps}>
            <div className={styles.field}>
              <label htmlFor="login-email">Email address <small className={styles.required} aria-hidden="true">required</small></label>
              <input id="login-email" type="email" autoComplete="username" spellCheck={false} required value={email} onChange={(event) => setEmail(event.target.value)} {...validation.fieldProps("email", "login-email-error")} />
              {validation.errors.email && <span id="login-email-error" className={styles.fieldError} aria-live="polite"><i aria-hidden="true">!</i>{validation.errors.email}</span>}
            </div>
            <div className={styles.field}>
              <div className={styles.fieldHeader}><label htmlFor="login-password">Password <small className={styles.required} aria-hidden="true">required</small></label><Link to="/forgot-password">Forgot password?</Link></div>
              <input id="login-password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} {...validation.fieldProps("password", "login-password-error")} />
              {validation.errors.password && <span id="login-password-error" className={styles.fieldError} aria-live="polite"><i aria-hidden="true">!</i>{validation.errors.password}</span>}
            </div>
            <button className={styles.submit} type="submit" disabled={submitting}>{submitting ? "Signing in…" : "Sign in"}</button>
          </form>
          <p className={styles.switch}>New to Ryoko? <Link to="/register" state={{ from: state.from }}>Create an account</Link></p>
        </div>
      </section>
    </main>
  );
}
