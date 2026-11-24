import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "../auth/AuthContext";
import { ApiError } from "../lib/api";
import styles from "./ProfilePanel.module.css";

const phonePattern = /^\+?[\d\s().-]{7,30}$/;

function memberSince(value: string): string {
  return new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(new Date(value));
}

export function ProfilePanel() {
  const { user, updateProfile } = useAuth();
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(user?.full_name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!user || editing) return;
    setFullName(user.full_name);
    setEmail(user.email);
    setPhone(user.phone ?? "");
  }, [user, editing]);

  if (!user) return null;

  function cancel() {
    setFullName(user!.full_name);
    setEmail(user!.email);
    setPhone(user!.phone ?? "");
    setError(null);
    setEditing(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaved(false);
    const normalizedName = fullName.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedPhone = phone.trim();
    if (!normalizedName) {
      setError("Full name is required.");
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    if (normalizedPhone && !phonePattern.test(normalizedPhone)) {
      setError("Enter a valid phone number using digits and common phone symbols.");
      return;
    }
    setSubmitting(true);
    try {
      await updateProfile({ full_name: normalizedName, email: normalizedEmail, phone: normalizedPhone });
      setEditing(false);
      setSaved(true);
    } catch (cause) {
      setError(
        cause instanceof ApiError && cause.status === 409
          ? "That email address is already used by another account."
          : cause instanceof ApiError ? cause.message : "We couldn't update your profile.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const emailChanged = email.trim().toLowerCase() !== user.email.toLowerCase();

  return (
    <section className={styles.panel} aria-labelledby="profile-heading">
      <header>
        <div><p>Traveler profile</p><h2 id="profile-heading">Your details</h2></div>
        {!editing && <button type="button" onClick={() => { setSaved(false); setEditing(true); }}>Edit profile</button>}
      </header>

      {saved && <div className={styles.success} role="status">Profile updated.</div>}
      {editing ? (
        <form className={styles.form} onSubmit={(event) => void submit(event)}>
          {error && <div className={styles.error} role="alert">{error}</div>}
          <div className={styles.fields}>
            <label><span>Full name</span><input autoComplete="name" required value={fullName} onChange={(event) => setFullName(event.target.value)} /></label>
            <label><span>Email address</span><input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
            <label><span>Phone <small>optional</small></span><input type="tel" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
          </div>
          {emailChanged && <div className={styles.warning}>Your Ryoko email will change. Google sign-in continues using the email managed by your Google account.</div>}
          <div className={styles.actions}>
            <button type="submit" disabled={submitting}>{submitting ? "Saving…" : "Save profile"}</button>
            <button className={styles.secondary} type="button" disabled={submitting} onClick={cancel}>Cancel</button>
          </div>
        </form>
      ) : (
        <dl className={styles.details}>
          <div><dt>Full name</dt><dd>{user.full_name}</dd></div>
          <div><dt>Email</dt><dd>{user.email}</dd></div>
          <div><dt>Phone</dt><dd>{user.phone || "Not provided"}</dd></div>
          <div><dt>Account</dt><dd>{user.role === "admin" ? "Administrator" : "Traveler"} · Since {memberSince(user.created_at)}</dd></div>
        </dl>
      )}
    </section>
  );
}
