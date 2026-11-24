import { Link } from "react-router-dom";
import styles from "./NotFoundPage.module.css";

export function NotFoundPage() {
  return (
    <main className={styles.page}>
      <p>404 · Lost path</p>
      <h1>This road doesn't lead to a stay.</h1>
      <Link to="/">Return to Ryoko</Link>
    </main>
  );
}
