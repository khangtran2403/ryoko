import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import type { HotelDetails } from "../types/hotels";

export type DocumentMetadataValue = {
  title: string;
  description: string;
  robots: "index,follow" | "noindex,follow" | "noindex,nofollow";
  canonicalPath?: string;
  structuredData?: Record<string, unknown>;
};

const defaultDescription = "Thoughtful hotel stays, discovered simply.";

function ensureMeta(name: string): HTMLMetaElement {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (!element) {
    element = document.createElement("meta");
    element.name = name;
    document.head.append(element);
  }
  return element;
}

function ensureCanonical(): HTMLLinkElement {
  let element = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!element) {
    element = document.createElement("link");
    element.rel = "canonical";
    document.head.append(element);
  }
  return element;
}

function structuredDataElement(): HTMLScriptElement {
  let element = document.head.querySelector<HTMLScriptElement>('script[data-ryoko-structured-data="true"]');
  if (!element) {
    element = document.createElement("script");
    element.type = "application/ld+json";
    element.dataset.ryokoStructuredData = "true";
    document.head.append(element);
  }
  return element;
}

export function applyDocumentMetadata(metadata: DocumentMetadataValue): () => void {
  const description = ensureMeta("description");
  const robots = ensureMeta("robots");
  const previous = {
    title: document.title,
    description: description.content,
    robots: robots.content,
    canonical: document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href,
    structuredData: document.head.querySelector<HTMLScriptElement>('script[data-ryoko-structured-data="true"]')?.textContent,
  };

  document.title = metadata.title;
  description.content = metadata.description;
  robots.content = metadata.robots;

  const existingCanonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (metadata.canonicalPath) {
    ensureCanonical().href = new URL(metadata.canonicalPath, window.location.origin).href;
  } else {
    existingCanonical?.remove();
  }

  const existingStructuredData = document.head.querySelector<HTMLScriptElement>('script[data-ryoko-structured-data="true"]');
  if (metadata.structuredData) {
    structuredDataElement().textContent = JSON.stringify(metadata.structuredData);
  } else {
    existingStructuredData?.remove();
  }

  return () => {
    document.title = previous.title;
    description.content = previous.description;
    robots.content = previous.robots;

    const canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (previous.canonical) ensureCanonical().href = previous.canonical;
    else canonical?.remove();

    const structuredData = document.head.querySelector<HTMLScriptElement>('script[data-ryoko-structured-data="true"]');
    if (previous.structuredData) structuredDataElement().textContent = previous.structuredData;
    else structuredData?.remove();
  };
}

export function useDocumentMetadata(metadata: DocumentMetadataValue) {
  useEffect(
    () => applyDocumentMetadata(metadata),
    [metadata.title, metadata.description, metadata.robots, metadata.canonicalPath, metadata.structuredData],
  );
}

export function metadataForLocation(pathname: string, search: string): DocumentMetadataValue {
  const noIndex = { robots: "noindex,nofollow" as const };

  if (pathname === "/") {
    return {
      title: "Thoughtful hotel stays | Ryoko",
      description: defaultDescription,
      robots: "index,follow",
      canonicalPath: "/",
    };
  }
  if (pathname === "/search") {
    const city = new URLSearchParams(search).get("city")?.trim();
    return {
      title: city ? `Hotel stays in ${city} | Ryoko` : "Search hotel stays | Ryoko",
      description: city
        ? `Find thoughtful hotel stays with live availability in ${city}.`
        : "Search thoughtful hotel stays with clear prices and live availability.",
      robots: "noindex,follow",
      canonicalPath: "/search",
    };
  }
  if (/^\/hotels\/\d+$/.test(pathname)) {
    return {
      title: "Hotel details | Ryoko",
      description: "Explore rooms, amenities, guest reviews, and live availability for this Ryoko stay.",
      robots: "index,follow",
      canonicalPath: pathname,
    };
  }
  if (pathname === "/login") return { title: "Sign in | Ryoko", description: "Sign in to manage your Ryoko journeys.", ...noIndex };
  if (pathname === "/register") return { title: "Join Ryoko", description: "Create your Ryoko traveler account.", ...noIndex };
  if (pathname === "/forgot-password") return { title: "Reset password | Ryoko", description: "Recover access to your Ryoko account.", ...noIndex };
  if (pathname === "/account") return { title: "My journey | Ryoko", description: "View your upcoming and past Ryoko stays.", ...noIndex };
  if (pathname === "/checkout") return { title: "Complete your booking | Ryoko", description: "Review and complete your Ryoko hotel booking.", ...noIndex };
  if (/^\/bookings\/\d+$/.test(pathname)) return { title: "Booking details | Ryoko", description: "View and manage your Ryoko booking.", ...noIndex };
  if (pathname.startsWith("/admin")) return { title: "Ryoko operations", description: "Ryoko administrative operations.", ...noIndex };
  if (pathname.startsWith("/payments") || pathname.startsWith("/auth/")) return { title: "Secure journey | Ryoko", description: "Continue your secure Ryoko journey.", ...noIndex };

  return { title: "Page not found | Ryoko", description: "This Ryoko page could not be found.", ...noIndex };
}

export function metadataForHotel(hotel: HotelDetails): DocumentMetadataValue {
  const canonicalPath = `/hotels/${hotel.id}`;
  const aggregateRating = hotel.review_summary.review_count > 0 && hotel.review_summary.average_rating !== null
    ? {
        "@type": "AggregateRating",
        ratingValue: Number(hotel.review_summary.average_rating),
        reviewCount: hotel.review_summary.review_count,
      }
    : undefined;

  return {
    title: `${hotel.name} in ${hotel.city} | Ryoko`,
    description: hotel.description || `Explore rooms, amenities, and live availability at ${hotel.name} in ${hotel.city}.`,
    robots: "index,follow",
    canonicalPath,
    structuredData: {
      "@context": "https://schema.org",
      "@type": "Hotel",
      name: hotel.name,
      description: hotel.description || undefined,
      url: new URL(canonicalPath, window.location.origin).href,
      image: hotel.images.map((image) => new URL(image.image_url, window.location.origin).href),
      address: {
        "@type": "PostalAddress",
        streetAddress: hotel.address,
        addressLocality: hotel.city,
      },
      amenityFeature: hotel.amenities.map((amenity) => ({
        "@type": "LocationFeatureSpecification",
        name: amenity.name,
        value: true,
      })),
      aggregateRating,
    },
  };
}

export function DocumentMetadata() {
  const location = useLocation();
  const metadata = metadataForLocation(location.pathname, location.search);
  const navigationKey = location.pathname.startsWith("/hotels/")
    ? location.pathname
    : `${location.pathname}${location.search}`;

  useEffect(() => applyDocumentMetadata(metadata), [navigationKey]);
  return null;
}
