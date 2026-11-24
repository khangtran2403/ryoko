import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";
import styles from "./routeGuards.module.css";

function SessionLoader() {
  return (
    <main className={styles.loader} aria-live="polite" aria-busy="true">
      <span className={styles.mark}>旅</span>
      <p>Restoring your journey…</p>
    </main>
  );
}

export function ProtectedRoute() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === "loading") return <SessionLoader />;
  if (status === "anonymous") {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return <Outlet />;
}

export function AnonymousOnlyRoute() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === "loading") return <SessionLoader />;
  // The OAuth callback becomes authenticated before it restores the saved
  // destination. Keep it mounted long enough to finish that navigation.
  if (status === "authenticated" && location.pathname === "/auth/callback") {
    return <Outlet />;
  }
  if (status === "authenticated") {
    const state = (location.state ?? {}) as {
      from?: { pathname?: string; search?: string; hash?: string };
    };
    const destination = state.from
      ? `${state.from.pathname || ""}${state.from.search || ""}${state.from.hash || ""}`
      : "/account";
    return <Navigate to={destination || "/account"} replace />;
  }
  return <Outlet />;
}

export function AdminOnlyRoute() {
  const { status, user } = useAuth();
  if (status === "loading") return <SessionLoader />;
  if (status === "anonymous") return <Navigate to="/login" replace />;
  if (user?.role !== "admin") return <Navigate to="/account" replace />;
  return <Outlet />;
}
