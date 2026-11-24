import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { HotelImage } from "../types/hotels";
import { ProgressiveImage } from "./ProgressiveImage";
import styles from "./HotelGallery.module.css";

interface HotelGalleryProps {
  hotelName: string;
  images: HotelImage[];
}

export function HotelGallery({ hotelName, images }: HotelGalleryProps) {
  const orderedImages = useMemo(() => {
    const primary = images.find((image) => image.is_primary);
    return primary ? [primary, ...images.filter((image) => image.id !== primary.id)] : images;
  }, [images]);
  const visibleImages = orderedImages.slice(0, 3);
  const [activeIndex, setActiveIndex] = useState(0);
  const [viewerOpen, setViewerOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleID = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!viewerOpen || !dialog || dialog.open) return;

    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  }, [viewerOpen]);

  function openViewer(index: number) {
    setActiveIndex(index);
    setViewerOpen(true);
  }

  function closeViewer() {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (typeof dialog.close === "function") dialog.close();
    else {
      dialog.removeAttribute("open");
      setViewerOpen(false);
    }
  }

  function showPrevious() {
    setActiveIndex((current) => (current - 1 + orderedImages.length) % orderedImages.length);
  }

  function showNext() {
    setActiveIndex((current) => (current + 1) % orderedImages.length);
  }

  function handleViewerKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      showPrevious();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      showNext();
    }
  }

  if (orderedImages.length === 0) {
    return (
      <section className={styles.gallery} aria-label={`${hotelName} photos`}>
        <div className={styles.imageFallback} role="img" aria-label={`${hotelName} image unavailable`}>旅</div>
      </section>
    );
  }

  const activeImage = orderedImages[activeIndex];
  const photoCount = orderedImages.length;

  return (
    <>
      <section className={styles.gallery} aria-label={`${hotelName} photos`}>
        {visibleImages.map((image, index) => {
          const isPrimary = index === 0;
          const visibleLabel = isPrimary ? (photoCount === 1 ? "View photo" : "View all photos") : null;
          const accessibleLabel = visibleLabel
            ? `${visibleLabel}: photo ${index + 1} of ${photoCount} for ${hotelName}`
            : `View photo ${index + 1} of ${photoCount} for ${hotelName}`;

          return (
            <button
              key={image.id}
              className={`${styles.galleryButton}${isPrimary ? ` ${styles.primaryImage}` : ""}`}
              type="button"
              aria-label={accessibleLabel}
              onClick={() => openViewer(index)}
            >
              <ProgressiveImage
                className={styles.galleryImage}
                src={image.image_url}
                alt=""
                width={isPrimary ? 1600 : 800}
                height={isPrimary ? 1000 : 600}
                fallbackLabel={`${hotelName} photo ${index + 1} unavailable`}
                priority={isPrimary}
              />
              {visibleLabel && <span className={styles.viewLabel}>{visibleLabel}</span>}
            </button>
          );
        })}
      </section>

      {viewerOpen && (
        <dialog
          ref={dialogRef}
          className={styles.dialog}
          aria-labelledby={titleID}
          onClose={() => setViewerOpen(false)}
          onKeyDown={handleViewerKeyDown}
        >
          <div className={styles.viewer}>
            <header className={styles.viewerHeader}>
              <h2 id={titleID}>{hotelName} photos</h2>
              <button type="button" className={styles.closeButton} onClick={closeViewer} autoFocus>
                <span aria-hidden="true">×</span>
                <span>Close</span>
              </button>
            </header>

            <figure className={styles.figure}>
              <ProgressiveImage
                key={activeImage.id}
                className={styles.viewerImage}
                src={activeImage.image_url}
                alt={`${hotelName}, photo ${activeIndex + 1} of ${photoCount}`}
                width={1600}
                height={1000}
                fallbackLabel={`${hotelName} photo ${activeIndex + 1} unavailable`}
                eager
              />
              <figcaption className={styles.caption} aria-live="polite" aria-atomic="true">
                Photo {activeIndex + 1} of {photoCount}
              </figcaption>
            </figure>

            {photoCount > 1 && (
              <div className={styles.viewerControls}>
                <button type="button" onClick={showPrevious} aria-label="Previous photo">
                  <span aria-hidden="true">←</span>
                  <span>Previous</span>
                </button>
                <button type="button" onClick={showNext} aria-label="Next photo">
                  <span>Next</span>
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            )}
          </div>
        </dialog>
      )}
    </>
  );
}
