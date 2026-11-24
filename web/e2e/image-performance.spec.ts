import { expect, test, type Page, type Route } from "@playwright/test";
import { expectNoSeriousAccessibilityViolations } from "./accessibility";

const tinyPNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2fKAAAAAASUVORK5CYII=",
  "base64",
);

function futureDate(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

async function searchForE2EHotel(page: Page) {
  await page.goto("/");
  await page.getByRole("textbox", { name: "Where", exact: true }).fill("Da Nang");
  await page.getByLabel("Check in").fill(futureDate(80));
  await page.getByLabel("Check out").fill(futureDate(82));
  await page.getByLabel("Rooms").fill("1");
  await page.getByLabel("Guests").fill("2");
  await page.getByRole("button", { name: /Search stays/ }).click();
  await expect(page.getByRole("heading", { name: "E2E Riverside Hotel" })).toBeVisible();
}

async function injectSearchImage(route: Route, imageURL: string) {
  const response = await route.fetch();
  const body = await response.json();
  body.hotels[0].primary_image_url = imageURL;
  await route.fulfill({ response, json: body });
}

test("slow images preserve layout and public data is reused on back navigation", async ({ page }) => {
  let searchRequests = 0;
  await page.route("**/hotels/search?*", async (route) => {
    searchRequests += 1;
    await injectSearchImage(route, "http://127.0.0.1:4173/e2e/slow-hotel.png");
  });
  await page.route("**/hotels/1", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    body.images = [
      { id: 1, hotel_id: 1, image_url: "http://127.0.0.1:4173/e2e/lead-hotel.png", is_primary: true, created_at: new Date().toISOString() },
      { id: 2, hotel_id: 1, image_url: "http://127.0.0.1:4173/e2e/secondary-hotel.png", is_primary: false, created_at: new Date().toISOString() },
    ];
    await route.fulfill({ response, json: body });
  });
  await page.route("**/e2e/slow-hotel.png", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1_200));
    await route.fulfill({ status: 200, contentType: "image/png", body: tinyPNG });
  });
  await page.route("**/e2e/lead-hotel.png", async (route) => {
    await route.fulfill({ status: 200, contentType: "image/png", body: tinyPNG });
  });
  await page.route("**/e2e/secondary-hotel.png", async (route) => {
    await route.fulfill({ status: 200, contentType: "image/png", body: tinyPNG });
  });

  await searchForE2EHotel(page);
  const imageFrame = page.locator("[data-image-state]").first();
  await expect(imageFrame).toHaveAttribute("data-image-state", "loading");
  const hotelHeading = page.getByRole("heading", { name: "E2E Riverside Hotel" });
  const before = await hotelHeading.boundingBox();
  await expect(imageFrame).toHaveAttribute("data-image-state", "loaded", { timeout: 5_000 });
  const after = await hotelHeading.boundingBox();
  expect(Math.abs((after?.y ?? 0) - (before?.y ?? 0))).toBeLessThanOrEqual(1);

  await page.getByRole("link", { name: /E2E Riverside Hotel/ }).click();
  const gallery = page.getByRole("region", { name: "E2E Riverside Hotel photos" });
  const galleryOpener = gallery.getByRole("button", { name: /View all photos: photo 1 of 2/ });
  const leadImage = galleryOpener.locator("img");
  await expect(leadImage).toHaveAttribute("loading", "eager");
  await expect(leadImage).toHaveAttribute("decoding", "async");
  await expect(leadImage).toHaveAttribute("fetchpriority", "high");
  await expect(leadImage).toHaveAttribute("width", "1600");
  await expect(gallery.locator('img[loading="lazy"]')).toHaveCount(1);

  await galleryOpener.click();
  const viewer = page.getByRole("dialog", { name: "E2E Riverside Hotel photos" });
  await expect(viewer).toBeVisible();
  await expect(viewer.getByRole("img", { name: "E2E Riverside Hotel, photo 1 of 2" })).toBeVisible();
  await viewer.getByRole("button", { name: "Next photo" }).click();
  await expect(viewer.getByRole("img", { name: "E2E Riverside Hotel, photo 2 of 2" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(viewer.getByRole("img", { name: "E2E Riverside Hotel, photo 1 of 2" })).toBeVisible();
  await expectNoSeriousAccessibilityViolations(page);
  await page.keyboard.press("Escape");
  await expect(viewer).not.toBeVisible();
  await expect(galleryOpener).toBeFocused();

  await page.goBack();
  await expect(page.getByRole("heading", { name: "E2E Riverside Hotel" })).toBeVisible();
  expect(searchRequests).toBe(1);
});

test("a failed hotel image keeps the result accessible and actionable", async ({ page }) => {
  await page.route("**/hotels/search?*", (route) =>
    injectSearchImage(route, "http://127.0.0.1:4173/e2e/missing-hotel.png"));
  await page.route("**/e2e/missing-hotel.png", (route) => route.abort("failed"));

  await searchForE2EHotel(page);
  await expect(page.locator('[data-image-state="error"]')).toBeVisible();
  await expect(page.getByRole("heading", { name: "E2E Riverside Hotel" })).toBeVisible();
  await expect(page.getByRole("link", { name: /E2E Riverside Hotel/ })).toBeVisible();
  await expectNoSeriousAccessibilityViolations(page);
});
