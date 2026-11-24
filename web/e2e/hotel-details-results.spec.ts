import { expect, test } from "@playwright/test";
import { expectNoSeriousAccessibilityViolations } from "./accessibility";

const detailPath = "/hotels/3?city=Da+Nang&check_in=2030-01-10&check_out=2030-01-13&rooms_count=1&guest_count=2&page=1&page_size=9&sort=price_asc";

test("hotel details expose rooms and review pages as accessible URL state", async ({ page }) => {
  const hotel = {
    id: 3,
    name: "Riverside Hotel",
    address: "12 River Road",
    city: "Da Nang",
    description: "Beside the water.",
    images: [],
    amenities: [{ id: 1, name: "Breakfast", created_at: "2029-01-01T00:00:00Z" }],
    room_types: [{ id: 7, hotel_id: 3, name: "River Suite", description: "Waterfront calm.", price_per_night: 175, capacity: 2, total_rooms: 4, is_active: true, created_at: "2029-01-01T00:00:00Z", currency: "USD" }],
    review_summary: { average_rating: "4.50", review_count: 2 },
  };

  await page.route("**/hotels/3**", async (route) => {
    if (route.request().isNavigationRequest()) {
      await route.continue();
      return;
    }
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/available-room-types")) {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([{ id: 7, hotel_id: 3, name: "River Suite", description: "Waterfront calm.", price_per_night: 175, capacity: 2, total_rooms: 4, created_at: "2029-01-01T00:00:00Z", rooms_available: 3 }]) });
      return;
    }
    if (url.pathname.endsWith("/reviews")) {
      const reviewPage = Number(url.searchParams.get("page") ?? "1");
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          reviews: reviewPage === 1
            ? [{ id: 19, rating: 5, comment: "Lovely from arrival to checkout.", created_at: "2029-01-03T00:00:00Z", updated_at: "2029-01-03T00:00:00Z", reviewer_name: "Lan", room_type_name: "Garden Room" }]
            : [{ id: 18, rating: 4, comment: "Quiet and thoughtful.", created_at: "2029-01-02T00:00:00Z", updated_at: "2029-01-02T00:00:00Z", reviewer_name: "Minh", room_type_name: "River Suite" }],
          pagination: { page: reviewPage, page_size: 5, has_more: reviewPage === 1 },
        }),
      });
      return;
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(hotel) });
  });

  await page.goto(detailPath);
  await expect(page.getByRole("heading", { name: "River Suite" })).toBeVisible();
  await expect(page.getByText("Jan 10, 2030")).toBeVisible();
  await expect(page.getByText("Jan 13, 2030")).toBeVisible();
  await expect(page.getByRole("list", { name: "Available room types" })).toBeVisible();
  await expect(page.getByText("$525.00", { exact: true })).toBeVisible();
  await expect(page.getByText("Nightly rate × 3 nights × 1 room")).toBeVisible();
  await expect(page.getByRole("link", { name: /Reserve this room — River Suite/ })).toBeVisible();
  await expect(page.getByRole("list", { name: "Guest reviews" })).toBeVisible();
  await expect(page.getByText("5 out of 5 stars")).toBeAttached();

  await page.getByLabel("Check in").fill("2030-02-10");
  await page.getByLabel("Check out").fill("2030-02-13");
  await page.getByLabel("Rooms").fill("2");
  await page.getByLabel("Guests").fill("4");
  await page.getByRole("button", { name: /Check availability/ }).click();
  await expect(page).toHaveURL(/check_in=2030-02-10/);
  await expect(page).toHaveURL(/rooms_count=2/);
  await expect(page.getByRole("heading", { name: "Choose your space." })).toBeFocused();
  await expect(page.getByText("$1,050.00", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Older →" }).click();
  await expect(page).toHaveURL(/review_page=2/);
  await expect(page.getByText("Quiet and thoughtful.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Guest notes, page 2" })).toBeFocused();

  await page.goBack();
  await expect(page).not.toHaveURL(/review_page=/);
  await expect(page.getByText("Lovely from arrival to checkout.")).toBeVisible();
  await expectNoSeriousAccessibilityViolations(page);
});
