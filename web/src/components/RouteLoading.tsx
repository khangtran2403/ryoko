import styles from "./RouteLoading.module.css";

export function RouteLoading() {
  return (
    <main className={styles.loading} role="status" aria-live="polite">
      <span className={styles.mark} aria-hidden="true">旅</span>
      <p>Preparing your next view…</p>
    </main>
  );
}
