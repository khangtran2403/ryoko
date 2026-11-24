import { describe, expect, it } from "vitest";
import { applyDocumentMetadata, metadataForLocation } from "./DocumentMetadata";

describe("metadataForLocation", () => {
  it("keeps public hotel discovery indexable but excludes parameterized searches", () => {
    expect(metadataForLocation("/", "").robots).toBe("index,follow");
    expect(metadataForLocation("/hotels/12", "?check_in=2030-01-01").canonicalPath).toBe("/hotels/12");
    expect(metadataForLocation("/search", "?city=Da+Nang")).toMatchObject({
      title: "Hotel stays in Da Nang | Ryoko",
      robots: "noindex,follow",
      canonicalPath: "/search",
    });
  });

  it("keeps private and operational routes out of indexes", () => {
    expect(metadataForLocation("/account", "").robots).toBe("noindex,nofollow");
    expect(metadataForLocation("/checkout", "").robots).toBe("noindex,nofollow");
    expect(metadataForLocation("/admin/payments", "").robots).toBe("noindex,nofollow");
  });
});

it("applies and completely restores document metadata", () => {
  const originalTitle = document.title;
  const restore = applyDocumentMetadata({
    title: "Riverside Hotel in Da Nang | Ryoko",
    description: "Beside the water.",
    robots: "index,follow",
    canonicalPath: "/hotels/3",
    structuredData: { "@context": "https://schema.org", "@type": "Hotel", name: "Riverside Hotel" },
  });

  expect(document.title).toBe("Riverside Hotel in Da Nang | Ryoko");
  expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute("content", "index,follow");
  expect(document.head.querySelector('link[rel="canonical"]')).toHaveAttribute("href", "http://localhost:3000/hotels/3");
  expect(document.head.querySelector('script[type="application/ld+json"]')?.textContent).toContain('"@type":"Hotel"');

  restore();
  expect(document.title).toBe(originalTitle);
  expect(document.head.querySelector('link[rel="canonical"]')).not.toBeInTheDocument();
  expect(document.head.querySelector('script[data-ryoko-structured-data="true"]')).not.toBeInTheDocument();
});
