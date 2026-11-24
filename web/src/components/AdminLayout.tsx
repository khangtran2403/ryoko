import { NavLink, Outlet } from "react-router-dom";
import styles from "./AdminLayout.module.css";

export function AdminLayout() {
  return (
    <div className={styles.layout}>
      <aside className={styles.sidebar}>
        <div><span>Operations</span><strong>Ryoko admin</strong></div>
        <nav aria-label="Admin navigation">
          <NavLink to="/admin" end>Bookings</NavLink>
          <NavLink to="/admin/hotels">Hotels</NavLink>
          <NavLink to="/admin/payments">Payments</NavLink>
          <NavLink to="/admin/email-outbox">Email outbox</NavLink>
          <span>Inventory <small>via rooms</small></span>
        </nav>
      </aside>
      <div className={styles.content}><Outlet /></div>
    </div>
  );
}
