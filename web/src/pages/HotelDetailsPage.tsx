import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, type MouseEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ApiError } from "../lib/api";
import { metadataForHotel, metadataForLocation, useDocumentMetadata } from "../components/DocumentMetadata";
import { HotelGallery } from "../components/HotelGallery";
import { HotelAvailabilityForm } from "../components/HotelAvailabilityForm";
import { RoomSelectionCard } from "../components/RoomSelectionCard";
import { checkoutURL } from "../lib/checkout";
import { formatCalendarDate, stayLength } from "../lib/format";
import { getAvailableRoomTypes, getHotelDetails, hotelSearchParams } from "../lib/hotels";
import { listHotelReviews } from "../lib/reviews";
import { parseSearchCriteria } from "../lib/searchCriteria";
import styles from "./HotelDetailsPage.module.css";

function reviewPageHref(params: URLSearchParams, page: number) {
  const next = new URLSearchParams(params);
  if (page === 1) next.delete("review_page");
  else next.set("review_page", String(page));
  return `?${next}`;
}

function isPlainNavigation(event: MouseEvent<HTMLAnchorElement>) {
  return event.button === 0 && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey;
}

export function HotelDetailsPage() {
  const { hotelID } = useParams();
  const [params, setParams] = useSearchParams();
  const id = Number(hotelID);
  const criteria = parseSearchCriteria(params);
  const validID = Number.isSafeInteger(id) && id > 0;
  const rawReviewPage = Number(params.get("review_page") ?? "1");
  const reviewPage = Number.isSafeInteger(rawReviewPage) && rawReviewPage > 0 ? rawReviewPage : 1;
  const reviewPageHeadingRef = useRef<HTMLHeadingElement>(null);
  const roomsHeadingRef = useRef<HTMLHeadingElement>(null);
  const pendingReviewFocus = useRef(false);
  const pendingRoomFocus = useRef(false);

  const details = useQuery({
    queryKey: ["hotel", id],
    queryFn: () => getHotelDetails(id),
    enabled: validID,
    staleTime: 5 * 60_000,
    gcTime: 15 * 60_000,
  });
  const availability = useQuery({
    queryKey: ["hotel", id, "availability", criteria],
    queryFn: () => getAvailableRoomTypes(id, criteria!),
    enabled: validID && criteria !== null,
  });
  const reviews = useQuery({
    queryKey: ["hotel", id, "reviews", reviewPage],
    queryFn: () => listHotelReviews(id, reviewPage),
    enabled: validID,
  });
  const documentMetadata = useMemo(() => {
    if (!validID) return metadataForLocation("/not-found", "");
    if (details.data) return metadataForHotel(details.data);
    if (details.isError) {
      return {
        title: "Hotel unavailable | Ryoko",
        description: "This hotel could not be opened right now.",
        robots: "noindex,nofollow" as const,
      };
    }
    return metadataForLocation(`/hotels/${id}`, "");
  }, [details.data, details.isError, id, validID]);
  useDocumentMetadata(documentMetadata);

  useEffect(() => {
    if (!pendingReviewFocus.current || reviews.isFetching || !reviewPageHeadingRef.current) return;

    const focusTimer = window.setTimeout(() => {
      reviewPageHeadingRef.current?.focus();
      pendingReviewFocus.current = false;
    }, 100);
    return () => window.clearTimeout(focusTimer);
  }, [reviews.data, reviews.error, reviews.isFetching]);

  useEffect(() => {
    if (!pendingRoomFocus.current || availability.isFetching || !roomsHeadingRef.current) return;

    const focusTimer = window.setTimeout(() => {
      roomsHeadingRef.current?.focus();
      pendingRoomFocus.current = false;
    }, 100);
    return () => window.clearTimeout(focusTimer);
  }, [availability.data, availability.error, availability.isFetching]);

  if (!validID) {
    return <main className={styles.message}><h1>That hotel address is not valid.</h1><Link to="/">Return to search</Link></main>;
  }
  if (details.isPending) {
    return (
      <main className={styles.message}>
        <progress aria-label="Loading hotel details" />
        <p>Opening the doors…</p>
      </main>
    );
  }
  if (details.isError) {
    const missing = details.error instanceof ApiError && details.error.status === 404;
    return <main className={styles.message}><h1>{missing ? "We couldn't find this hotel." : "This stay is unavailable right now."}</h1><Link to="/">Return to search</Link></main>;
  }

  const hotel = details.data;
  const roomCurrency = new Map(hotel.room_types.map((room) => [room.id, room.currency]));

  function requestReviewFocus() {
    pendingReviewFocus.current = true;
  }

  function handleReviewPageClick(event: MouseEvent<HTMLAnchorElement>) {
    if (isPlainNavigation(event)) requestReviewFocus();
  }

  return (
    <main className={styles.page}>
      <header className={styles.heading}>
        <div>
          <p>{hotel.city}</p>
          <h1>{hotel.name}</h1>
          <span>{hotel.address}</span>
        </div>
        {hotel.review_summary.review_count > 0 && (
          <div className={styles.rating}>
            <strong>{Number(hotel.review_summary.average_rating).toFixed(1)}</strong>
            <span>{hotel.review_summary.review_count} reviews</span>
          </div>
        )}
      </header>

      <HotelGallery hotelName={hotel.name} images={hotel.images} />

      <section className={styles.overview}>
        <div>
          <p className={styles.eyebrow}>The stay</p>
          <h2>A place to arrive, exhale, and feel at home.</h2>
        </div>
        <div>
          <p>{hotel.description || "A thoughtfully prepared stay in the heart of the destination."}</p>
          {hotel.amenities.length > 0 && (
            <ul className={styles.amenities} aria-label="Amenities" role="list">
              {hotel.amenities.map((amenity) => <li key={amenity.id}>{amenity.name}</li>)}
            </ul>
          )}
        </div>
      </section>

      <HotelAvailabilityForm
        action={`/hotels/${hotel.id}`}
        city={hotel.city}
        initial={criteria}
        onSubmitCriteria={(nextCriteria) => {
          pendingRoomFocus.current = true;
          setParams(hotelSearchParams(nextCriteria));
        }}
      />

      <section className={styles.rooms} aria-labelledby="available-rooms-heading" aria-busy={availability.isFetching}>
        <header>
          <div>
            <p className={styles.eyebrow}>Rooms for your dates</p>
            <h2 ref={roomsHeadingRef} id="available-rooms-heading" tabIndex={-1}>Choose your space.</h2>
          </div>
          {criteria && (
            <p>
              <time dateTime={criteria.checkIn}>{formatCalendarDate(criteria.checkIn)}</time>
              <span aria-hidden="true"> — </span>
              <span className={styles.visuallyHidden}> through </span>
              <time dateTime={criteria.checkOut}>{formatCalendarDate(criteria.checkOut)}</time>
              <span> · {stayLength(criteria.checkIn, criteria.checkOut)} nights</span>
            </p>
          )}
        </header>

        {!criteria ? (
          <div className={styles.roomStatus}>Choose dates, rooms, and guests above to see live availability.</div>
        ) : availability.isPending ? (
          <div className={styles.progressStatus}>
            <progress aria-label="Checking room availability" />
            <p>Checking each room…</p>
          </div>
        ) : availability.isError ? (
          <div className={styles.roomStatus} role="alert">We couldn't check room availability. <button type="button" onClick={() => void availability.refetch()}>Try again</button></div>
        ) : availability.data.length === 0 ? (
          <div className={styles.roomStatus}>No rooms fit this stay. Try different dates or fewer guests.</div>
        ) : (
          <>
            <p className={styles.resultCount}>{availability.data.length} available room {availability.data.length === 1 ? "type" : "types"}</p>
            <ul className={styles.roomList} aria-label="Available room types" role="list">
              {availability.data.map((room) => (
                <RoomSelectionCard
                  key={room.id}
                  room={room}
                  currency={roomCurrency.get(room.id) ?? "VND"}
                  criteria={criteria}
                  checkoutHref={checkoutURL({ hotelID: hotel.id, roomTypeID: room.id, criteria })}
                />
              ))}
            </ul>
          </>
        )}
      </section>

      <section className={styles.reviews} aria-labelledby="guest-reviews-heading">
        <header>
          <div>
            <p className={styles.eyebrow}>Guest notes</p>
            <h2 id="guest-reviews-heading">Stories from recent stays.</h2>
          </div>
          {hotel.review_summary.review_count > 0 && (
            <div className={styles.reviewScore}>
              <strong>{Number(hotel.review_summary.average_rating).toFixed(1)}</strong>
              <span>from {hotel.review_summary.review_count} review{hotel.review_summary.review_count === 1 ? "" : "s"}</span>
            </div>
          )}
        </header>

        {reviews.isPending ? (
          <div className={styles.progressStatus}>
            <progress aria-label="Loading guest reviews" />
            <p>Opening the guest book…</p>
          </div>
        ) : reviews.isError ? (
          <div className={styles.reviewStatus} role="alert">We couldn't load guest reviews. <button type="button" onClick={() => { requestReviewFocus(); void reviews.refetch(); }}>Try again</button></div>
        ) : reviews.data.reviews.length === 0 ? (
          <div className={styles.reviewStatus}>No guest notes yet. The first completed stay can begin the story.</div>
        ) : (
          <>
            <h3 ref={reviewPageHeadingRef} className={styles.reviewPageHeading} tabIndex={-1}>
              Guest notes, page {reviews.data.pagination.page}
            </h3>
            <p className={styles.visuallyHidden} role="status" aria-atomic="true">
              Showing {reviews.data.reviews.length} review{reviews.data.reviews.length === 1 ? "" : "s"}, page {reviews.data.pagination.page}.
            </p>
            <ul className={styles.reviewList} aria-label="Guest reviews" role="list">
              {reviews.data.reviews.map((review) => (
                <li key={review.id}>
                  <article>
                    <div className={styles.reviewMeta}>
                      <span className={styles.reviewStars}>
                        <span aria-hidden="true">{"★".repeat(review.rating)}<i>{"★".repeat(5 - review.rating)}</i></span>
                        <span className={styles.visuallyHidden}>{review.rating} out of 5 stars</span>
                      </span>
                      <time dateTime={review.created_at}>{new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(review.created_at))}</time>
                    </div>
                    <blockquote>{review.comment || "A rated stay without a written note."}</blockquote>
                    <footer><strong>{review.reviewer_name}</strong><span>{review.room_type_name}</span></footer>
                  </article>
                </li>
              ))}
            </ul>
            <nav className={styles.reviewPagination} aria-label="Guest review pages">
              {reviewPage > 1 ? (
                <Link to={reviewPageHref(params, reviewPage - 1)} onClick={handleReviewPageClick} rel="prev">← Newer</Link>
              ) : (
                <span aria-disabled="true">← Newer</span>
              )}
              <span aria-current="page">Page {reviews.data.pagination.page}</span>
              {reviews.data.pagination.has_more ? (
                <Link to={reviewPageHref(params, reviewPage + 1)} onClick={handleReviewPageClick} rel="next">Older →</Link>
              ) : (
                <span aria-disabled="true">Older →</span>
              )}
            </nav>
          </>
        )}
      </section>
    </main>
  );
}
