import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { ApiError } from "../lib/api";
import { takeOAuthReturnTo } from "../lib/oauth";
import styles from "./AuthPage.module.css";

export function OAuthCallbackPage() {
  const { completeOAuth } = useAuth();
  const navigate = useNavigate();
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code")?.trim() ?? "";
    window.history.replaceState(window.history.state, "", window.location.pathname);

    if (!code) {
      takeOAuthReturnTo();
      setError("Google sign-in could not be completed because the login code is missing.");
      return;
    }

    void completeOAuth(code)
      .then(() => navigate(takeOAuthReturnTo(), { replace: true }))
      .catch((cause: unknown) => {
        takeOAuthReturnTo();
        setError(
          cause instanceof ApiError && (cause.status === 400 || cause.status === 401)
            ? "This Google sign-in link is invalid or expired. Please start again."
            : "We couldn't complete Google sign-in. Please try again.",
        );
      });
  }, [completeOAuth, navigate]);

  return (
    <main className={styles.callbackPage}>
      <span className={styles.callbackMark}>旅</span>
      {error ? (
        <>
          <h1>Google sign-in paused.</h1>
          <div className={styles.error} role="alert">{error}</div>
          <Link className={styles.callbackLink} to="/login">Return to sign in</Link>
        </>
      ) : (
        <>
          <h1>Bringing your journey home.</h1>
          <p role="status">Completing secure Google sign-in…</p>
        </>
      )}
    </main>
  );
}
