import { useEffect, useRef, useState, type FocusEvent } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { DocumentMetadata } from "./DocumentMetadata";
import styles from "./AppShell.module.css";

export function AppShell() {
  const { status, user, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileDialogRef = useRef<HTMLDialogElement>(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const dialog = mobileDialogRef.current;
    if (!dialog) return;

    if (!mobileMenuOpen) {
      if (dialog.open) dialog.close();
      return;
    }

    if (!dialog.open) dialog.showModal();
  }, [mobileMenuOpen]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      navigate("/", { replace: true });
      await logout();
    } finally {
      setLoggingOut(false);
    }
  }

  function openMobileMenu() {
    setMobileMenuOpen(true);
  }

  function closeMobileMenu() {
    setMobileMenuOpen(false);
  }

  function handleMobileDialogClose() {
    setMobileMenuOpen(false);
  }

  async function handleMobileLogout() {
    closeMobileMenu();
    await handleLogout();
  }

  function focusMainLandmark(event: FocusEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return;
    const main = event.currentTarget.querySelector("main");
    if (!main) return;
    main.tabIndex = -1;
    main.focus();
  }

  return (
    <div className={styles.app}>
      <DocumentMetadata />
      <a className={styles.skipLink} href="#main-content">
        Skip to main content
      </a>
      <header className={styles.header}>
        <Link className={styles.brand} to="/" aria-label="旅 Ryoko home">
          <span className={styles.brandMark} aria-hidden="true">旅</span>
          <span>RYOKO</span>
        </Link>

        <nav className={styles.nav} aria-label="Primary navigation">
          <NavLink to="/search">Discover</NavLink>
          {status === "authenticated" && (
            <NavLink to="/account">My journey</NavLink>
          )}
          {status === "authenticated" && user?.role === "admin" && (
            <NavLink to="/admin">Admin</NavLink>
          )}
        </nav>

        <div className={styles.actions}>
          {status === "authenticated" ? (
            <>
              <span className={styles.greeting}>
                Hello, {user?.full_name.split(" ")[0]}
              </span>
              <button
                className={styles.textButton}
                type="button"
                disabled={loggingOut}
                onClick={() => void handleLogout()}
              >
                {loggingOut ? "Leaving…" : "Sign out"}
              </button>
            </>
          ) : status === "anonymous" ? (
            <>
              <Link className={styles.textLink} to="/login">
                Sign in
              </Link>
              <Link className={styles.primaryLink} to="/register">
                Join Ryoko
              </Link>
            </>
          ) : (
            <span className={styles.sessionPlaceholder} aria-hidden="true" />
          )}
        </div>

        <button
          className={styles.menuButton}
          type="button"
          aria-haspopup="dialog"
          aria-controls="mobile-navigation"
          aria-expanded={mobileMenuOpen}
          disabled={status === "loading"}
          onClick={openMobileMenu}
        >
          <span>Menu</span>
          <span className={styles.menuIcon} aria-hidden="true"><i /><i /></span>
        </button>
      </header>

      <dialog
        ref={mobileDialogRef}
        id="mobile-navigation"
        className={styles.mobileDialog}
        aria-label="Mobile menu"
        onClose={handleMobileDialogClose}
      >
        <div className={styles.mobilePanel}>
          <header className={styles.mobilePanelHeader}>
            <div>
              <span>RYOKO</span>
              <strong>Where would you like to go?</strong>
            </div>
            <button type="button" aria-label="Close menu" onClick={() => closeMobileMenu()}>
              <span aria-hidden="true">×</span>
            </button>
          </header>

          <nav className={styles.mobileNav} aria-label="Mobile navigation">
            <NavLink to="/search" onClick={closeMobileMenu}>Discover</NavLink>
            {status === "authenticated" && (
              <NavLink to="/account" onClick={closeMobileMenu}>My journey</NavLink>
            )}
            {status === "authenticated" && user?.role === "admin" && (
              <NavLink to="/admin" onClick={closeMobileMenu}>Admin</NavLink>
            )}
          </nav>

          <div className={styles.mobileAccount}>
            {status === "authenticated" ? (
              <>
                <p>Signed in as</p>
                <strong>{user?.full_name}</strong>
                <span>{user?.email}</span>
                <button
                  type="button"
                  disabled={loggingOut}
                  onClick={() => void handleMobileLogout()}
                >
                  {loggingOut ? "Leaving…" : "Sign out"}
                </button>
              </>
            ) : (
              <div className={styles.mobileAuthLinks}>
                <Link to="/login" onClick={closeMobileMenu}>Sign in</Link>
                <Link to="/register" onClick={closeMobileMenu}>Join Ryoko</Link>
              </div>
            )}
          </div>
        </div>
      </dialog>

      <div
        id="main-content"
        className={styles.mainContent}
        tabIndex={-1}
        onFocus={focusMainLandmark}
      >
        <Outlet />
      </div>

      <footer className={styles.footer}>
        <div>
          <span className={styles.footerBrand}>RYOKO</span>
          <p>Thoughtful stays, discovered simply.</p>
        </div>
        <p>Built for slower mornings and better journeys.</p>
      </footer>
    </div>
  );
}
