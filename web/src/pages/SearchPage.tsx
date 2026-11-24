import { useEffect, useRef, type MouseEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { HotelSearchForm } from "../components/HotelSearchForm";
import { ProgressiveImage } from "../components/ProgressiveImage";
import { ApiError } from "../lib/api";
import { formatCalendarDate, formatMoney } from "../lib/format";
import { hotelSearchParams, searchHotels } from "../lib/hotels";
import { parseSearchCriteria } from "../lib/searchCriteria";
import type { HotelSearchCriteria } from "../types/hotels";
import styles from "./SearchPage.module.css";

function searchHref(criteria: HotelSearchCriteria, page: number) {
  return `?${hotelSearchParams({ ...criteria, page })}`;
}

function isPlainNavigation(event: MouseEvent<HTMLAnchorElement>) {
  return event.button === 0 && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey;
}

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const criteria = parseSearchCriteria(params);
  const resultsHeadingRef = useRef<HTMLHeadingElement>(null);
  const pendingResultFocus = useRef(false);
  const search = useQuery({
    queryKey: ["hotels", "search", criteria],
    queryFn: () => searchHotels(criteria!),
    enabled: criteria !== null,
    staleTime: 2 * 60_000,
    gcTime: 10 * 60_000,
  });

  useEffect(() => {
    if (!pendingResultFocus.current || search.isFetching || !resultsHeadingRef.current) return;

    const focusTimer = window.setTimeout(() => {
      resultsHeadingRef.current?.focus();
      pendingResultFocus.current = false;
    }, 100);
    return () => window.clearTimeout(focusTimer);
  }, [search.data, search.error, search.isFetching]);

  if (!criteria) {
    return (
      <main className={styles.page}>
        <section className={styles.invalid}>
          <p className={styles.eyebrow}>Start somewhere</p>
          <h1>Tell us where and when you would like to stay.</h1>
          <HotelSearchForm compact />
        </section>
      </main>
    );
  }

  const detailParams = hotelSearchParams(criteria);
  const errorMessage = search.error instanceof ApiError
    ? search.error.message
    : "We couldn't complete this search. Please try again.";
  const staySummary = (
    <>
      <time dateTime={criteria.checkIn}>{formatCalendarDate(criteria.checkIn)}</time>
      <span aria-hidden="true"> — </span>
      <span className={styles.visuallyHidden}> through </span>
      <time dateTime={criteria.checkOut}>{formatCalendarDate(criteria.checkOut)}</time>
      <span> · {criteria.guestCount} {criteria.guestCount === 1 ? "guest" : "guests"}</span>
      <span> · {criteria.roomsCount} {criteria.roomsCount === 1 ? "room" : "rooms"}</span>
    </>
  );

  function requestResultFocus() {
    pendingResultFocus.current = true;
  }

  function handlePaginationClick(event: MouseEvent<HTMLAnchorElement>) {
    if (isPlainNavigation(event)) requestResultFocus();
  }

  function adjustSearch() {
    document.getElementById("hotel-search-city")?.focus();
  }

  const hotelCount = search.data?.hotels.length ?? 0;
  const resultSummary = hotelCount === 1
    ? "1 stay on this page"
    : `${hotelCount} stays on this page`;

  return (
    <main className={styles.page}>
      <section className={styles.searchBar}>
        <HotelSearchForm compact initial={criteria} />
      </section>

      <header className={styles.heading}>
        <div>
          <p className={styles.eyebrow}>Available stays</p>
          <h1>{criteria.city}</h1>
          <p>{staySummary}</p>
        </div>
        <div className={styles.sort}>
          <label htmlFor="hotel-sort">Sort by</label>
          <select
            id="hotel-sort"
            value={criteria.sort}
            onChange={(event) => {
              requestResultFocus();
              setParams(hotelSearchParams({
                ...criteria,
                page: 1,
                sort: event.target.value as typeof criteria.sort,
              }));
            }}
          >
            <option value="price_asc">Lowest price</option>
            <option value="price_desc">Highest price</option>
          </select>
        </div>
      </header>

      <section className={styles.results} aria-busy={search.isFetching}>
        {search.isPending ? (
          <div className={styles.loading}>
            <div className={styles.loadingCopy}>
              <progress aria-label="Searching available hotels" />
              <p>Finding rooms with space for you…</p>
            </div>
            <div className={styles.skeletonGrid} aria-hidden="true">
              {Array.from({ length: 3 }, (_, index) => (
                <div className={styles.skeletonCard} key={index}>
                  <span />
                  <span />
                  <span />
                </div>
              ))}
            </div>
          </div>
        ) : search.isError ? (
          <div className={styles.status} role="alert">
            <h2 ref={resultsHeadingRef} tabIndex={-1}>The search hit a quiet patch.</h2>
            <p>{errorMessage}</p>
            <button
              type="button"
              onClick={() => {
                requestResultFocus();
                void search.refetch();
              }}
            >
              Try again
            </button>
          </div>
        ) : search.data.hotels.length === 0 ? (
          <div className={styles.status}>
            <h2 ref={resultsHeadingRef} tabIndex={-1}>No stays are available for these dates.</h2>
            <p>Try another date range, fewer rooms, or a nearby city.</p>
            <button type="button" onClick={adjustSearch}>Adjust your search</button>
          </div>
        ) : (
          <>
            <h2 ref={resultsHeadingRef} className={styles.resultsHeading} tabIndex={-1}>
              {resultSummary}
            </h2>
            <p className={styles.visuallyHidden} role="status" aria-atomic="true">
              {resultSummary} for {criteria.city}, page {search.data.pagination.page}.
            </p>
            <ul className={styles.grid} aria-label="Hotel search results" role="list">
              {search.data.hotels.map((hotel, index) => (
                <li className={styles.card} key={hotel.id}>
                  <article>
                    <Link to={`/hotels/${hotel.id}?${detailParams}`}>
                      <div className={`${styles.image} ${!hotel.primary_image_url ? styles.placeholder : ""}`}>
                        {hotel.primary_image_url ? (
                          <ProgressiveImage
                            src={hotel.primary_image_url}
                            alt=""
                            width={800}
                            height={600}
                            fallback={String(index + 1).padStart(2, "0")}
                          />
                        ) : (
                          <span>{String(index + 1).padStart(2, "0")}</span>
                        )}
                      </div>
                      <div className={styles.cardBody}>
                        <div>
                          <p>{hotel.city}</p>
                          <h3>{hotel.name}</h3>
                          <span>{hotel.address}</span>
                        </div>
                        <div className={styles.price}>
                          <span>from</span>
                          <strong>{formatMoney(hotel.starting_price, hotel.currency)}</strong>
                          <span>per night · {hotel.available_room_type_count} room types</span>
                        </div>
                      </div>
                    </Link>
                  </article>
                </li>
              ))}
            </ul>

            <nav className={styles.pagination} aria-label="Search result pages">
              {criteria.page > 1 ? (
                <Link to={searchHref(criteria, criteria.page - 1)} onClick={handlePaginationClick} rel="prev">
                  ← Previous
                </Link>
              ) : (
                <span aria-disabled="true">← Previous</span>
              )}
              <span aria-current="page">Page {search.data.pagination.page}</span>
              {search.data.pagination.has_more ? (
                <Link to={searchHref(criteria, criteria.page + 1)} onClick={handlePaginationClick} rel="next">
                  Next →
                </Link>
              ) : (
                <span aria-disabled="true">Next →</span>
              )}
            </nav>
          </>
        )}
      </section>
    </main>
  );
}
