import { googleOAuthURL, saveOAuthReturnTo } from "../lib/oauth";
import styles from "../pages/AuthPage.module.css";

interface GoogleOAuthButtonProps {
  returnTo?: string;
}

export function GoogleOAuthButton({ returnTo = "/account" }: GoogleOAuthButtonProps) {
  return (
    <a className={styles.googleButton} href={googleOAuthURL()} onClick={() => saveOAuthReturnTo(returnTo)}>
      <svg aria-hidden="true" viewBox="0 0 24 24">
        <path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.5-.2-2.2H12v4.3h5.4a4.6 4.6 0 0 1-2 3v2.8h3.5c2-1.9 3.2-4.6 3.2-7.9Z" />
        <path fill="#34A853" d="M12 22c2.9 0 5.3-1 7-2.6l-3.5-2.8c-1 .7-2.2 1.1-3.5 1.1a6.2 6.2 0 0 1-5.8-4.3H2.6v2.9A10.5 10.5 0 0 0 12 22Z" />
        <path fill="#FBBC05" d="M6.2 13.4A6.3 6.3 0 0 1 6.2 9V6.1H2.6a10.5 10.5 0 0 0 0 10.2l3.6-2.9Z" />
        <path fill="#EA4335" d="M12 4.3c1.6 0 3.1.6 4.3 1.7l3.2-3.2A10.7 10.7 0 0 0 2.6 6.1L6.2 9A6.2 6.2 0 0 1 12 4.3Z" />
      </svg>
      Continue with Google
    </a>
  );
}
