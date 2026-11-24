import { isRouteErrorResponse, useRouteError } from "react-router-dom";
import { useDocumentMetadata } from "./DocumentMetadata";
import styles from "./RouteErrorPage.module.css";

const chunkErrorPatterns = [
  /chunkloaderror/i,
  /loading (?:css )?chunk .+ failed/i,
  /failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /importing a module script failed/i,
  /unable to preload css/i,
];

function errorText(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  if (typeof error === "string") return error;
  if (isRouteErrorResponse(error)) return `${error.status} ${error.statusText}`;
  return "";
}

export function isRouteChunkError(error: unknown): boolean {
  const text = errorText(error);
  return chunkErrorPatterns.some((pattern) => pattern.test(text));
}

type RouteErrorViewProps = {
  error: unknown;
  onReload?: () => void;
};

export function RouteErrorView({
  error,
  onReload = () => window.location.reload(),
}: RouteErrorViewProps) {
  const staleChunk = isRouteChunkError(error);
  useDocumentMetadata({
    title: staleChunk ? "Refresh Ryoko" : "Page interrupted | Ryoko",
    description: "Ryoko could not open this page.",
    robots: "noindex,nofollow",
  });

  return (
    <main className={styles.page}>
      <a className={styles.brand} href="/" aria-label="旅 Ryoko home">
        <span aria-hidden="true">旅</span>
        <strong>RYOKO</strong>
      </a>

      <section className={styles.message} aria-labelledby="route-error-title">
        <p>{staleChunk ? "A newer journey is ready" : "A pause along the way"}</p>
        <h1 id="route-error-title">
          {staleChunk ? "Ryoko has been updated." : "We couldn't open this page."}
        </h1>
        <span>
          {staleChunk
            ? "Refresh once to load the latest version. Your account and booking information are safe."
            : "Something unexpected interrupted this view. Refresh the page, or return home and try again."}
        </span>
        <div className={styles.actions}>
          <button type="button" onClick={onReload}>Refresh page</button>
          <a href="/">Return home</a>
        </div>
      </section>
    </main>
  );
}

export function RouteErrorPage() {
  return <RouteErrorView error={useRouteError()} />;
}
