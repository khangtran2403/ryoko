import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { HotelSearchForm } from "../components/HotelSearchForm";
import styles from "./HomePage.module.css";

const principles = [
  ["01", "Stay with character", "Independent places chosen for a sense of belonging."],
  ["02", "Know before you go", "Clear availability, honest prices, no last-step surprises."],
  ["03", "Travel at your pace", "A calm booking experience that leaves room for anticipation."],
];

export function HomePage() {
  const { status } = useAuth();

  return (
    <main>
      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>A quieter way to book</p>
          <h1>Find a stay that feels like part of the journey.</h1>
          <p className={styles.intro}>
            Ryoko brings thoughtful hotels, clear availability, and effortless booking
            together in one calm place.
          </p>
          <div className={styles.heroActions}>
            <Link className={styles.primaryCta} to={status === "authenticated" ? "/account" : "/register"}>
              {status === "authenticated" ? "Continue your journey" : "Begin your journey"}
              <span aria-hidden="true">↗</span>
            </Link>
            <a className={styles.secondaryCta} href="#approach">
              Our approach
            </a>
          </div>
        </div>

        <div className={styles.heroVisual} aria-label="A tranquil hotel courtyard illustration">
          <div className={styles.sun} />
          <div className={styles.mountainOne} />
          <div className={styles.mountainTwo} />
          <div className={styles.hotel}>
            <span /><span /><span /><span /><span /><span />
          </div>
          <div className={styles.water} />
          <p>Hakone · 35.2° N</p>
        </div>
      </section>

      <HotelSearchForm />

      <section className={styles.approach} id="approach">
        <div className={styles.sectionHeading}>
          <p className={styles.eyebrow}>Why Ryoko</p>
          <h2>Less searching.<br />More looking forward.</h2>
        </div>
        <div className={styles.principles}>
          {principles.map(([number, title, description]) => (
            <article key={number}>
              <span>{number}</span>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
